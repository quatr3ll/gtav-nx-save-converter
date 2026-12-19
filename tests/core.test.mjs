import test from 'node:test'
import assert from 'node:assert/strict'
import {createCipheriv, randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {encryptECB, decryptECB, encryptCBC, decryptCBC, parseKey} from '../core/aes.js'
import {Pso, joaatSigned, ascii, checksum} from '../core/pso.js'
import {tile, tiledOffset} from '../core/convert.js'
import {metadata, makeHeader, validTitle, makeZip, crc32} from '../core/output.js'
import {extractX360KeyFromXex} from '../core/xex.js'

for (const [bits,mode] of [[128,'ecb'],[256,'ecb'],[128,'cbc']]) {
  test('AES '+bits+' '+mode+' vs node:crypto', () => {
    const data = randomBytes(16*6), key = randomBytes(bits/8)
    const iv = mode === 'cbc' ? randomBytes(16) : null
    const cipher = createCipheriv('aes-'+bits+'-'+mode, key, iv).setAutoPadding(false)
    const expected = Buffer.concat([cipher.update(data),cipher.final()])
    const enc = (iv ? encryptCBC : encryptECB)(data,key,iv)
    assert.ok(expected.equals(enc))
    assert.ok(data.equals((iv ? decryptCBC : decryptECB)(enc,key,iv)))
  })
}
test('Reject incomplete blocks, invalid key and malformed PSO', () => {
  assert.throws(() => parseKey('z'.repeat(64)))
  assert.throws(() => decryptECB(randomBytes(15),randomBytes(32)))
  assert.throws(() => new Pso(ascii('PSIN\0\0\0\0')))
  assert.throws(() => new Pso(ascii('PSIN\xff\xff\xff\xff')))
})
test('Signed-byte joaat and CHKS corruption', () => {
  assert.equal(joaatSigned([0,1,127,128,255]), 0xe29060d0)
  const bytes = new Uint8Array(64)
  const hash = checksum(bytes,40,true)
  bytes[62]++
  assert.equal(checksum(bytes,40),hash)
  bytes[39]++
  assert.throws(() => checksum(bytes,40))
})
test('XG 128×128 is a permutation and reversible', () => {
  const indices = Array.from({length:16384}, (_,i) => tiledOffset(i%128,i>>7))
  assert.equal(new Set(indices).size,16384)
  assert.equal(Math.max(...indices),16383)
  const data = randomBytes(16384)
  assert.ok(data.equals(tile(tile(data),true)))
})
const slot = 'SGTA50003', title = 'Тест (45.6%) - 02/29/24 21:59:00'
test('PC metadata and Xenia big-endian UTF-16', () => {
  for (const prefix of ['(Автосохранение) ', '(Autosave) ']) {
    const data = Buffer.alloc(280)
    data.write(prefix+title,4,'utf16le')
    const meta = metadata(data)
    assert.equal(meta.manual,title)
    assert.equal(meta.auto,true)
    assert.equal(meta.progress,'45.6%')
    assert.equal(meta.date,'02/29/24 21:59:00')
  }
  const h = Buffer.from(makeHeader(slot,title))
  assert.equal(h.length,328)
  assert.equal(h.readBigUInt64BE(),0x100000001n)
  assert.equal(h.subarray(8,264).swap16().toString('utf16le').replace(/\0+$/,''),title)
  assert.equal(h.subarray(264,306).toString(),slot.padEnd(42,'\0'))
  assert.equal(h.subarray(306).toString('hex'),'00001b0000000000000000000000545408a77b000000')
  for (const bad of ['Test',title.replace('24','25'),title.replace('21:','24:'),'a'.repeat(100)+title]) {
    assert.equal(validTitle(bad),false)
  }
  assert.throws(() => makeHeader('SGTA50015',title))
})
test('Stored ZIP directory, payloads, names and CRC32', () => {
  assert.equal(crc32(ascii('123456789')),0xcbf43926)
  const save = randomBytes(512), header = makeHeader(slot,title)
  const png = Uint8Array.of(137,80,78,71,13,10,26,10)
  const zip = Buffer.from(makeZip(slot,save,header,png))
  const end = zip.length-22
  assert.equal(zip.readUInt32LE(end),0x06054b50)
  assert.equal(zip.readUInt16LE(end+10),3)
  let i = zip.readUInt32LE(end+16)
  for (const [path, data] of [
    ['00000001/'+slot+'/'+slot,save], ['Headers/00000001/'+slot+'.header',header],
    ['00000001/'+slot+'/__thumbnail.png',png]
  ]) {
    assert.equal(zip.readUInt32LE(i),0x02014b50)
    const start = zip.readUInt32LE(i+42)
    assert.equal(zip.readUInt32LE(start),0x04034b50)
    assert.equal(zip.readUInt16LE(start+8),0)
    assert.equal(zip.readUInt32LE(i+16),crc32(data))
    assert.equal(zip.readUInt32LE(i+24),data.length)
    assert.equal(zip.toString('ascii',i+46,i+46+path.length),path)
    assert.equal(zip.toString('ascii',start+30,start+30+path.length),path)
    const pos = start+30+path.length
    assert.ok(zip.subarray(pos,pos+data.length).equals(data))
    i += 46+path.length
  }
  assert.equal(i,end)
})

test('XEX2 key extractor rejects invalid files and extracts from decrypted PE', () => {
  assert.throws(() => extractX360KeyFromXex(new Uint8Array(64)))
  assert.throws(() => extractX360KeyFromXex(new Uint8Array(1024)))
  // Synthetic decrypted MZ image with TU27 prefix + random key at 0x17becb0
  const fakeKey = randomBytes(32)
  const fakeTemplate = encryptECB(Buffer.concat([ascii('PSIN'), randomBytes(12)]), fakeKey)
  const img = new Uint8Array(0x17becb0 + 48)
  img[0] = 0x4d; img[1] = 0x5a
  img.set(Uint8Array.of(0x83,0x7c,0x70,0xa8,0x83,0x7c,0x70,0xb0,0x83,0x7c,0x6c,0x74,0x83,0x7c,0x6c,0x5c), 0x17becb0 - 16)
  img.set(fakeKey, 0x17becb0)
  const extracted = extractX360KeyFromXex(img, fakeTemplate)
  assert.equal(extracted.hex, Buffer.from(fakeKey).toString('hex'))
  assert.equal(extracted.verified, true)
})

test('Built-in TU27 gzip template decompresses to a valid X360 PSO', () => {
  const gz = readFileSync(new URL('../assets/tu27-template.psin.gz', import.meta.url))
  const raw = new Uint8Array(gunzipSync(gz))
  const pso = new Pso(raw)
  assert.equal(pso.types.size, 414)
  assert.equal(pso.fog().length, 16384)
})
