import test from 'node:test'
import assert from 'node:assert/strict'
import {ascii, view, align, checksum, Pso, ROOT, PED} from '../core/pso.js'
import {rebuild} from '../core/builder.js'
import {restorePedArraySchema} from '../core/compat.js'

const FIELD = 0x23f350b7, ELEMENT = 0xc4af069d
// Synthetic schema with the same pointer-free field layout, but arbitrary
// test values, not a copy of a player's save.
const members = [
  [0x5603bf56,10,0], [0x3cba3fe6,8,16],
  [0x24fe06f6,6,24], [0xa411571c,6,28],
  [0xef3665c9,2,32], [0xa027f0b6,2,33],
  [0xbe14289f,2,34], [0x967d74d0,2,35],
  [0x7d25b381,7,36], [0x612189ea,2,40],
  [0x1a8709d0,6,44]
]

function chunk(tag, len) {
  const b = new Uint8Array(len)
  b.set(ascii(tag))
  view(b).setUint32(4,len)
  return b
}

function fixture(pc, {count = pc ? 1 : 0, signature=0x7ddee237, altered=false, includeElement=pc, blockHash=ELEMENT} = {}) {
  const word = pc ? 8 : 4
  const blocks = [
    [ROOT,new Uint8Array(word)],
    [PED,new Uint8Array(word*2)]
  ]
  view(blocks[0][1]).setUint32(0,2)
  if (pc) {
    const data = Uint8Array.from({length:48}, (_, i) => i+1)
    blocks.push([blockHash,data])
    if (count) view(blocks[1][1]).setUint32(0,3)
    view(blocks[1][1]).setUint16(word,count)
    view(blocks[1][1]).setUint16(word+2,count)
  }
  const psin = chunk('PSIN',16+blocks.reduce((n,[,b])=>n+align(b.length),0))
  const pmap = chunk('PMAP',16+16*blocks.length), map = view(pmap)
  map.setUint32(8,1)
  map.setUint16(12,blocks.length)
  let pos = 16
  blocks.forEach(([hash,b],i) => {
    const j = 16+16*i
    map.setUint32(j,hash)
    map.setUint32(j+4,pos)
    map.setUint32(j+12,b.length)
    psin.set(b,pos)
    pos += align(b.length)
  })
  const types = [
    [ROOT,word,[[11,12,0,4,PED]]],
    [PED,word*2,[[0x100,12,0,0,ELEMENT],[FIELD,13,0,0,0]]]
  ]
  if (includeElement) {
    const fields = members.map(([h,t,o])=>[h,t,o,0,0])
    if (altered) fields[0][1]=9 // same width, wrong class
    types.push([ELEMENT,48,fields])
  }
  const schema = chunk('PSCH',12+8*types.length+types.reduce((n,[,,m])=>n+12+12*m.length,0))
  const s = view(schema)
  s.setUint32(8,types.length)
  pos = 12+8*types.length
  types.forEach(([h,size,fields],i) => {
    s.setUint32(12+8*i,h)
    s.setUint32(16+8*i,pos)
    s.setUint16(pos+2,fields.length)
    s.setUint32(pos+4,size)
    pos += 12
    fields.forEach(([hash,type,offset,sub,ref])=>{
      s.setUint32(pos,hash)
      s.setUint8(pos+4,type)
      s.setUint8(pos+5,sub)
      s.setUint16(pos+6,offset)
      s.setUint32(pos+8,ref)
      pos += 12
    })
  })
  const sig = chunk('PSIG',8+4*types.length)
  view(sig).setUint32(8,123)
  view(sig).setUint32(12,456)
  if(includeElement) view(sig).setUint32(16,signature)
  const chks = chunk('CHKS',20)
  chks.set(ascii('xppp'),16)
  const chunks=[psin,pmap,schema,sig,chks]
  const len=chunks.reduce((n,c)=>n+c.length,0)
  const bytes=new Uint8Array(align(len))
  pos=0
  for(const c of chunks){bytes.set(c,pos);pos+=c.length}
  checksum(bytes,len-20,true)
  return new Pso(bytes,pc)
}

test('Vector4 and nonempty ped array absent from TU27 starter schema', () => {
  const pc=fixture(true), x=fixture(false)
  const originalSchema=x.chunks.get('PSCH').slice()
  assert.equal(pc.size(pc.type(ELEMENT).fields.get(0x5603bf56)),16)
  assert.equal(x.types.has(ELEMENT),false)
  const out=new Pso(rebuild(pc,x).bytes)
  assert.equal(out.type(ELEMENT).size,48)
  assert.equal(view(out.chunks.get('PSIG')).getUint32(16),0x7ddee237)
  assert.deepEqual(out.chunks.get('PSIG').subarray(8,16),x.chunks.get('PSIG').subarray(8))
  assert.deepEqual(x.chunks.get('PSCH'),originalSchema)
  const from=pc.array(pc.field(PED,FIELD).at,48)
  const to=out.array(out.field(PED,FIELD).at,48)
  assert.equal(to.count,1)
  for(const m of pc.type(ELEMENT).fields.values()){
    const n=pc.size(m)
    const a=from.ptr.at+m.offset,b=to.ptr.at+m.offset
    assert.deepEqual(out.bytes.subarray(b,b+n),pc.bytes.subarray(a,a+n))
  }
})

test('Empty ped array retains unmodified target schema', () => {
  const pc=fixture(true,{count:0}), x=fixture(false)
  assert.equal(restorePedArraySchema(pc,x),x)
  const out=new Pso(rebuild(pc,x).bytes)
  assert.equal(out.types.has(ELEMENT),false)
  assert.deepEqual(out.chunks.get('PSCH'),x.chunks.get('PSCH'))
  assert.deepEqual(out.chunks.get('PSIG'),x.chunks.get('PSIG'))
})

test('Unexpected ped element layout or signature is rejected, not silently copied', () => {
  const x=fixture(false)
  assert.throws(()=>rebuild(fixture(true,{altered:true}),x),/Unrecognized ped array element layout/)
  assert.throws(()=>rebuild(fixture(true,{signature:0x12345678}),x),/Unrecognized ped array schema signature/)
})

test('An existing TU27 element definition and signature are not replaced', () => {
  const pc=fixture(true), x=fixture(false,{includeElement:true})
  assert.equal(restorePedArraySchema(pc,x),x)
  const out=new Pso(rebuild(pc,x).bytes)
  assert.deepEqual(out.chunks.get('PSCH'),x.chunks.get('PSCH'))
  assert.deepEqual(out.chunks.get('PSIG'),x.chunks.get('PSIG'))
  assert.equal(out.array(out.field(PED,FIELD).at,48).count,1)
})

test('A source array pointing at an unrelated PMAP block is rejected', () => {
  assert.throws(()=>rebuild(fixture(true,{blockHash:0x12345678}),fixture(false)), /Invalid ped array block/)
})

test('Duplicate PSCH entry hashes and bad schema header bytes are rejected', () => {
  const pc = fixture(true), x = fixture(false)
  const psch = pc.chunks.get('PSCH')
  const pschAt = pc.bytes.byteOffset ? psch.byteOffset - pc.bytes.byteOffset : psch.byteOffset
  const dup = pc.bytes.slice()
  const d = view(dup)
  // Set second PSCH hash equal to first (ROOT).
  d.setUint32(pschAt + 12 + 8, ROOT)
  checksum(dup, pc.end, true)
  assert.throws(() => new Pso(dup, true), /Duplicate PSCH entry/)

  const badHdr = pc.bytes.slice()
  const bd = view(badHdr)
  const elemOffset = bd.getUint32(pschAt + 16 + 16)
  bd.setUint32(pschAt + elemOffset + 8, 1)
  checksum(badHdr, pc.end, true)
  assert.throws(() => rebuild(new Pso(badHdr, true), x), /Invalid ped array schema header/)
})
