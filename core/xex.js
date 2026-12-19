import {decryptECB, decryptCBC} from './aes.js'
import {ascii} from './pso.js'

export const XEX_LIMIT = 64 * 1024 * 1024

// Standard public Xbox 360 retail XEX2 master key (as used by Xenia / XexTool).
const RETAIL_XEX2_KEY = Uint8Array.of(
  0x20,0xb1,0x85,0xa5,0x9d,0x28,0xfd,0xc3,0x40,0x58,0x3f,0xbb,0x08,0x96,0xbf,0x91
)

// GTA V Xbox 360 TU27 save AES-256 key locations:
// raw decrypted stream offset (before zero-fill expansion) and virtual PE offset.
const TU27_STREAM_OFF = 0x17becb0
const TU27_VIRT_OFF = 0x17c6cb0
// 16-byte rdata pointer table immediately preceding the TU27 key.
const TU27_PREFIX = Uint8Array.of(
  0x83,0x7c,0x70,0xa8,0x83,0x7c,0x70,0xb0,0x83,0x7c,0x6c,0x74,0x83,0x7c,0x6c,0x5c
)
const PSIN = ascii('PSIN')
const ZERO_IV = new Uint8Array(16)

function eq(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

function toHex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function isEncryptedTemplate(template) {
  return !!(template && template.length >= 16 && !eq(template.subarray(0, 4), PSIN))
}

function verifiesTemplate(key, template) {
  if (!isEncryptedTemplate(template)) return true
  return eq(decryptECB(template.subarray(0, 16), key).subarray(0, 4), PSIN)
}

function readWindow(xex, peOff, encType, fileKey, rawOff, length) {
  const start = peOff + rawOff
  if (rawOff < 0 || rawOff % 16 || length % 16 || start + length > xex.length) return null
  const slice = xex.subarray(start, start + length)
  if (encType === 0) return slice.slice()
  const iv = rawOff === 0 ? ZERO_IV : xex.subarray(start - 16, start)
  return decryptCBC(slice, fileKey, iv)
}

function virtualToStream(blocks, virtOff, length) {
  let v = 0, s = 0
  for (const [dataSize, zeroSize] of blocks) {
    if (virtOff >= v && virtOff + length <= v + dataSize) return s + (virtOff - v)
    s += dataSize
    v += dataSize + zeroSize
  }
  return -1
}

export function extractX360KeyFromXex(bytes, template = null) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 0x200) throw Error('Invalid XEX2 file')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  // Support an already-decrypted PE image ("MZ") as well as retail XEX2.
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    for (const off of [TU27_STREAM_OFF, TU27_VIRT_OFF]) {
      if (off - 16 < 0 || off + 32 > bytes.length) continue
      const prefix = bytes.subarray(off - 16, off)
      const key = bytes.subarray(off, off + 32)
      if ((eq(prefix, TU27_PREFIX) || isEncryptedTemplate(template)) && verifiesTemplate(key, template)) {
        return {key: key.slice(), hex: toHex(key), verified: isEncryptedTemplate(template)}
      }
    }
    throw Error('Could not locate TU27 key in decrypted image')
  }

  if (bytes[0] !== 0x58 || bytes[1] !== 0x45 || bytes[2] !== 0x58 || bytes[3] !== 0x32) {
    throw Error('Not an XEX2 file')
  }
  const peOff = view.getUint32(8)
  const secOff = view.getUint32(16)
  const hdrCount = view.getUint32(20)
  if (peOff >= bytes.length || secOff + 0x160 > bytes.length || 24 + hdrCount * 8 > bytes.length) {
    throw Error('Truncated XEX2 header')
  }

  let encType = 1, compType = 1
  const blocks = []
  for (let i = 0; i < hdrCount; i++) {
    const id = view.getUint32(24 + i * 8)
    const val = view.getUint32(28 + i * 8)
    if (id === 0x000003ff) {
      if (val + 8 > bytes.length) throw Error('Truncated XEX2 format header')
      const size = view.getUint32(val)
      encType = view.getUint16(val + 4)
      compType = view.getUint16(val + 6)
      if (compType === 1 && val + size <= bytes.length) {
        for (let off = val + 8; off + 8 <= val + size; off += 8) {
          blocks.push([view.getUint32(off), view.getUint32(off + 4)])
        }
      }
    }
  }
  if (encType !== 0 && encType !== 1) throw Error('Unsupported XEX2 encryption')
  if (compType !== 0 && compType !== 1) throw Error('Unsupported XEX2 compression')

  const fileKey = encType === 1
    ? decryptECB(bytes.subarray(secOff + 0x150, secOff + 0x160), RETAIL_XEX2_KEY)
    : null

  const peHead = readWindow(bytes, peOff, encType, fileKey, 0, 16)
  if (!peHead || peHead[0] !== 0x4d || peHead[1] !== 0x5a) {
    if (fileKey) fileKey.fill(0)
    throw Error('Failed to decrypt XEX2 header')
  }

  const candidates = new Set([TU27_STREAM_OFF])
  if (compType === 1 && blocks.length) {
    const mapped = virtualToStream(blocks, TU27_VIRT_OFF, 32)
    if (mapped >= 16) candidates.add(mapped)
  } else if (compType === 0) {
    candidates.add(TU27_VIRT_OFF)
  }

  for (const rawOff of candidates) {
    const win = readWindow(bytes, peOff, encType, fileKey, rawOff - 16, 48)
    if (!win) continue
    const prefix = win.subarray(0, 16)
    const key = win.subarray(16, 48)
    if (eq(prefix, TU27_PREFIX) && verifiesTemplate(key, template)) {
      if (fileKey) fileKey.fill(0)
      return {key: key.slice(), hex: toHex(key), verified: isEncryptedTemplate(template)}
    }
  }

  if (fileKey) fileKey.fill(0)
  throw Error('TU27 save key not found in this default.xex')
}
