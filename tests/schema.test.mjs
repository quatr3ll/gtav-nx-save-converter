// Tiny synthetic PSO with a pointer, a dynamic array and an inline string.
// The field order, offsets and block IDs differ between the two platforms.
import test from 'node:test'
import assert from 'node:assert/strict'
import {ascii, checksum, Pso, ROOT, SV, view} from '../core/pso.js'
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
