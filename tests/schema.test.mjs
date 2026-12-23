// Tiny synthetic PSO with a pointer, a dynamic array and an inline string.
// The field order, offsets and block IDs differ between the two platforms.
import test from 'node:test'
import assert from 'node:assert/strict'
import {ascii, checksum, Pso, ROOT, SV, SCRIPT, PC_ENHANCED_SCRIPT, view} from '../core/pso.js'
import {rebuild} from '../core/builder.js'

function fixture(pc) {
  const sizes = [16, 32, 16]
  const ids = pc ? [ROOT, SV, 2] : [2, SV, ROOT]
  const pointer = pc ? 0 : 8, array = pc ? 8 : 0, text = pc ? 0 : 16
  const bytes = new Uint8Array(264), d = view(bytes)
  function chunk(at, tag, length) {
    bytes.set(ascii(tag), at)
    d.setUint32(at+4, length)
  }
  chunk(0, 'PSIN', 80)
  d.setUint32((pc ? 16 : 64)+pointer, 2)
  d.setUint32(32+array, (3 << 12) | (pc ? 3 : 1))
  d.setUint16(32+array+(pc ? 8 : 4), 3)
  bytes.set(ascii(pc ? 'source' : 'dest'), 32+text)
  bytes.set([7,8,9], (pc ? 64 : 16)+3)
  chunk(80,'PMAP',64)
  d.setUint32(88, pc ? 1 : 3)
  d.setUint16(92, 3)
  ids.forEach((id,i) => {
    d.setUint32(96+i*16, id)
    d.setUint32(100+i*16, [16,32,64][i])
    d.setUint32(108+i*16, sizes[i])
  })
  chunk(144,'PSCH',92)
  d.setUint32(152, 2)
  d.setUint32(156, ROOT)
  d.setUint32(160, 28)
  d.setUint32(164, SV)
  d.setUint32(168, 48)
  function field(at, hash, type, sub, offset, ref) {
    d.setUint32(at, hash)
    bytes.set([type,sub], at+4)
    d.setUint16(at+6, offset)
    d.setUint32(at+8, ref)
  }
  d.setUint16(174, 1)
  d.setUint32(176, 16)
  field(180, 11, 12, 4, pointer, SV)
  d.setUint16(194, 3)
  d.setUint32(196, 32)
  field(200, 256, 2, 0, 0, 0)
  field(pc ? 212 : 224, 12, 13, 0, array, 0)
  field(pc ? 224 : 212, 13, 11, 0, text, (pc ? 8 : 5) << 16)
  chunk(236, 'PSIG', 8)
  chunk(244, 'CHKS', 20)
  bytes.set(ascii('xppp'), 260)
  checksum(bytes, 244, true)
  return new Pso(bytes, pc)
}

test('Rebuild by schema despite reordered pools, different offsets and widths', () => {
  const pc = fixture(true), template = fixture(false)
  const out = new Pso(rebuild(pc, template).bytes)
  assert.equal(out.pointer(out.field(ROOT,11).at).hash, SV)
  const {ptr,count} = out.array(out.field(SV,12).at, 1)
  assert.equal(count,3)
  assert.deepEqual([...out.bytes.subarray(ptr.at,ptr.at+count)],[7,8,9])
  const {at,size} = out.field(SV,13)
  assert.deepEqual(out.bytes.subarray(at,at+size),ascii('sour\0'))
  pc.d.setUint32(pc.field(SV,12).at, (15 << 12) | 3)
  assert.throws(() => rebuild(pc,template), /pointer bounds/)
})

test('Rebuild resolves GTA V Enhanced script block (0xb08f5ce3) into TU27 SCRIPT', () => {
  const mk = (pc) => {
    const w = pc ? 8 : 4
    const blocks = pc
      ? [[ROOT, new Uint8Array(w)], [0x06ed52bb, new Uint8Array(w)], [SCRIPT, new Uint8Array(8)], [PC_ENHANCED_SCRIPT, new Uint8Array(8)]]
      : [[ROOT, new Uint8Array(w)], [0x06ed52bb, new Uint8Array(w)], [SCRIPT, new Uint8Array(8)]]
    view(blocks[0][1]).setUint32(0, 2)
    view(blocks[1][1]).setUint32(0, 3)
    if (pc) view(blocks[3][1]).setUint32(4, 0x12345678)
    else view(blocks[2][1]).setFloat32(0, 1.6)
    const psinLen = 16 + blocks.reduce((n, [,b]) => n + Math.ceil(b.length / 16) * 16, 0)
    const pmapLen = 16 + 16 * blocks.length
    const types = pc ? [
      [ROOT, w, [[0x06ed52bb, 12, 0, 4, 0]]],
      [0x06ed52bb, w, [[0x412ddfe6, 12, 0, 4, 0]]],
      [SCRIPT, 8, [[0x2f9ee305, 7, 0, 0, 0]]],
      [PC_ENHANCED_SCRIPT, 8, [[0x2f9ee305, 7, 0, 0, 0], [0x11223344, 6, 4, 0, 0]]]
    ] : [
      [ROOT, w, [[0x06ed52bb, 12, 0, 4, 0]]],
      [0x06ed52bb, w, [[0x412ddfe6, 12, 0, 4, 0]]],
      [SCRIPT, 8, [[0x2f9ee305, 7, 0, 0, 0], [0x11223344, 6, 4, 0, 0]]]
    ]
    const pschLen = 12 + 8 * types.length + types.reduce((n, [,,f]) => n + 12 + 12 * f.length, 0)
    const psigLen = 8 + 4 * types.length
    const total = psinLen + pmapLen + pschLen + psigLen + 20
    const bytes = new Uint8Array(Math.ceil(total / 16) * 16), d = view(bytes)
    bytes.set(ascii('PSIN'), 0); d.setUint32(4, psinLen)
    bytes.set(ascii('PMAP'), psinLen); d.setUint32(psinLen + 4, pmapLen); d.setUint32(psinLen + 8, 1); d.setUint16(psinLen + 12, blocks.length)
    let pos = 16
    blocks.forEach(([h, b], i) => {
      const j = psinLen + 16 + 16 * i
      d.setUint32(j, h); d.setUint32(j + 4, pos); d.setUint32(j + 12, b.length)
      bytes.set(b, pos); pos += Math.ceil(b.length / 16) * 16
    })
    const pschAt = psinLen + pmapLen
    bytes.set(ascii('PSCH'), pschAt); d.setUint32(pschAt + 4, pschLen); d.setUint32(pschAt + 8, types.length)
    pos = 12 + 8 * types.length
    types.forEach(([h, sz, fields], i) => {
      d.setUint32(pschAt + 12 + 8 * i, h); d.setUint32(pschAt + 16 + 8 * i, pos)
      d.setUint16(pschAt + pos + 2, fields.length); d.setUint32(pschAt + pos + 4, sz); pos += 12
      fields.forEach(([fh, ft, fo, fs, fr]) => {
        d.setUint32(pschAt + pos, fh); bytes[pschAt + pos + 4] = ft; bytes[pschAt + pos + 5] = fs
        d.setUint16(pschAt + pos + 6, fo); d.setUint32(pschAt + pos + 8, fr); pos += 12
      })
    })
    const psigAt = pschAt + pschLen
    bytes.set(ascii('PSIG'), psigAt); d.setUint32(psigAt + 4, psigLen)
    const chksAt = psigAt + psigLen
    bytes.set(ascii('CHKS'), chksAt); d.setUint32(chksAt + 4, 20); bytes.set(ascii('xppp'), chksAt + 16)
    checksum(bytes, chksAt, true)
    return new Pso(bytes, pc)
  }
  const out = new Pso(rebuild(mk(true), mk(false)).bytes)
  assert.equal(out.u32(out.field(SCRIPT, 0x11223344).at), 0x12345678)
  assert.equal(out.d.getFloat32(out.field(SCRIPT, 0x2f9ee305).at), Math.fround(1.6))
})
