import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {decryptECB, parseKey} from '../core/aes.js'
import {Pso, SV, PED, SCRIPT, ascii, checksum} from '../core/pso.js'
import {convert, tile, sanitize} from '../core/convert.js'
import {makeHeader} from '../core/output.js'
import {extractX360KeyFromXex} from '../core/xex.js'

const {GTAV_TEST_DIR: dir, GTAV_PC_KEY, GTAV_X360_KEY} = process.env
const skip = !(dir && GTAV_PC_KEY && GTAV_X360_KEY) && 'Local fixtures and both environment keys required'
const read = name => readFileSync(join(dir, 'editor', name))

// Run only the operator's local reference. No temp files or bytecode in the fixture tree.
function reference(slot) {
  const result = spawnSync('python3', ['-B', '-c', `
import contextlib, io, os, sys
from pc_to_x360 import PsoFile, X360Builder, aes_ecb_decrypt, Path
def load(path, pc):
    key = bytes.fromhex(os.environ['GTAV_PC_KEY' if pc else 'GTAV_X360_KEY'])
    data = (Path('editor') / path).read_bytes()
    return PsoFile(aes_ecb_decrypt(data[264:] if pc else data, key), pc)
with contextlib.redirect_stdout(io.StringIO()):
    out = X360Builder(load(sys.argv[1], True), load('xbox/SGTA50015', False)).build()
sys.stdout.buffer.write(out)
`, slot], {cwd: dir})
  assert.equal(result.status, 0, 'Python reference failed')
  return new Pso(result.stdout)
}

function verifyBlocks(file) {
  for (const {hash, at, size} of file.blocks.values()) {
    const type = file.types.get(hash)
    if (!type) continue
    assert.equal(size % type.size, 0)
    for (let base = at; base < at+size; base += type.size) visit(type, base)
  }
  function visit(type, base) {
    for (const m of type.fields.values()) {
      const at = base + m.offset
      assert.ok(m.offset + file.size(m) <= type.size)
      if (m.type === 12 && !m.sub) visit(file.type(m.ref), at)
      if (m.type === 12 && m.sub) {
        const p = file.pointer(at)
        if (p) assert.ok(p.available >= file.type(p.hash).size)
      }
      if (m.type === 13 && !m.sub && file.d.getUint16(at+4)) {
        file.array(at, file.size(m.members[m.ref & 65535]))
      }
      if (m.type === 16) {
        const width = file.size(m.members[m.ref >>> 16]) + file.size(m.members[m.ref & 65535])
        file.array(at+4, (width+3) & ~3)
      }
    }
  }
}

for (const slot of ['SGTA50000','SGTA50015']) {
  test('TU27 conversion '+slot, {skip}, () => {
    const auto = slot.endsWith('15')
    const pcKey = parseKey(GTAV_PC_KEY), xKey = parseKey(GTAV_X360_KEY)
    const pcSave = read(slot), template = read('xbox/SGTA50015')
    const pc = new Pso(decryptECB(pcSave.subarray(264), pcKey), true)
    const xbox = new Pso(decryptECB(template, xKey))
    const {save, stats} = convert({pcSave, template, pcKey, xKey})
    const out = new Pso(decryptECB(save, xKey))
    assert.equal(stats.hash, out.hash)
    assert.equal(stats.repaired, auto)
    assert.equal(stats.active, auto ? 0 : 1)
    assert.equal(stats.contacts, 1)
    assert.ok(stats.filtered > 0)
    verifyBlocks(out)
    for (const tag of ['PSCH','PSIG']) assert.ok(Buffer.from(out.chunks.get(tag)).equals(xbox.chunks.get(tag)))
    assert.equal(out.d.getFloat32(out.field(SCRIPT,0x2f9ee305).at), Math.fround(1.6))
    assert.ok(Buffer.from(tile(out.fog(), true)).equals(pc.fog()))
    if (auto) {
      const native = new Pso(decryptECB(read('xbox_resaved_SGTA50003'), xKey))
      assert.ok(Buffer.from(native.fog()).equals(out.fog()), 'All 16384 native fog bytes')
      const header = read('xbox_resaved_SGTA50003.header')
      const title = new TextDecoder('utf-16be').decode(header.subarray(8,264)).split('\0')[0]
      assert.ok(header.equals(makeHeader('SGTA50003',title)), 'Native Xenia header')
      const raw = convert({pcSave: pc.bytes, template, xKey, cleanup:false})
      const before = new Pso(decryptECB(raw.save, xKey))
      assert.notEqual(before.d.getUint8(before.field(PED,0x179fa3f6).at), 0)
      for (const [idx, model] of [0x0d7114c9,0x9b22dbaf,0x9b810fa2].entries()) {
        const alt = new Pso(before.bytes.slice())
        alt.d.setUint32(alt.field(PED,0x55f7497a).at, model)
        assert.equal(sanitize(alt).active, idx)
        const coords = alt.field(SCRIPT,0x622852c8,0x821daf29)
        const fields = [...alt.type(coords.m.ref).fields.values()]
        for (let j=0; j<3; j++) {
          assert.equal(alt.u32(coords.at+fields[3*idx+j].offset), alt.u32(alt.field(SV,0x3bfbbda9).at+4*j))
        }
      }
    }
    const expected = reference(slot)
    // The prototype leaves one PC-only contact intact. Normalize just that token.
    const contact = expected.field(SCRIPT,0x5da687e4)
    const region = expected.bytes.subarray(contact.at, contact.at+contact.size)
    const i = region.indexOf('CELL_MP_A14PIC')
    assert.ok(i >= 0)
    region.set(ascii('CELL_MP_329\0\0\0'), i)
    checksum(expected.bytes, expected.end, true)
    assert.equal(out.bytes.length, expected.bytes.length)
    const diff = out.bytes.findIndex((b,i) => expected.bytes[i] !== b)
    assert.equal(diff, -1, 'Python difference at 0x'+diff.toString(16))
  })
}

test('Real default.xex X360 key extraction', {skip}, () => {
  const xex = readFileSync(join(dir, 'switch/gtav-nx/data/game/default.xex'))
  const template = read('xbox/SGTA50015')
  const {key, hex, verified} = extractX360KeyFromXex(xex, template)
  assert.equal(verified, true)
  assert.equal(hex, GTAV_X360_KEY.toLowerCase())
  assert.ok(Buffer.from(key).equals(parseKey(GTAV_X360_KEY)))
})
