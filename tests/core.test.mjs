import test from 'node:test'
import assert from 'node:assert/strict'
import {createCipheriv, randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {encryptECB, decryptECB, encryptCBC, decryptCBC, parseKey} from '../core/aes.js'
import {Pso, SCRIPT, joaatSigned, ascii, checksum} from '../core/pso.js'
import {tile, tiledOffset, sanitizeEmailInbox, repair, convert} from '../core/convert.js'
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
  for (const prefix of ['(Автосохранение) ', '(Autosave) ', '(Autosalvataggio) ', '(Autozapis) ']) {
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

test('sanitizeEmailInbox drops out-of-range TU27 static thread IDs and preserves ring order', () => {
  const gz = readFileSync(new URL('../assets/tu27-template.psin.gz', import.meta.url))
  const orig = new Uint8Array(gunzipSync(gz))
  const clean = new Pso(orig.slice())
  assert.equal(sanitizeEmailInbox(clean), 0)
  assert.ok(Buffer.from(clean.bytes).equals(orig))

  const pso = new Pso(orig.slice())
  const {d} = pso
  const email = 0xc4fde8f6, inboxes = 0x336afbb9, franklin = 0x33cb8e8e
  const countAt = pso.field(SCRIPT, email, inboxes, franklin, 0x634952da).at
  const arr = [0xb095ed72, 0x7ec809d7, 0xcc37a4b9, 0x9a32c0ac, 0x108cad66, 0xdecac9e3]
    .map(h => pso.field(SCRIPT, email, inboxes, franklin, h).at + 4)

  // Set monotonic dynamic thread ID 42 (>= array length 7) in slot 0, and PC-only EMS_115 message ID 271.
  const dynField = pso.field(SCRIPT, email, 0x7a636668)
  const firstDyn = [...pso.type(dynField.m.ref).fields.values()][0]
  const dynIdField = pso.type(firstDyn.ref).fields.get(0x5f78e65a)
  d.setInt32(dynField.at + firstDyn.offset + dynIdField.offset, 42)
  const ems115Msg0 = pso.field(SCRIPT, email, 0x965bd1c3, 0x2bb37008, 0xbc33da86, 0x0d40abe6).at
  d.setInt32(ems115Msg0, 271)

  // Simulate wrapped ring buffer (count = 20, oldest at slot 4, newest at slot 3)
  // with PC-only static thread 116 at slot 15, valid monotonic dynamic thread 42 at slot 11, and missing dynamic thread 99 at slot 10.
  d.setInt32(countAt, 20)
  for (let i = 0; i < 16; i++) {
    const isBadStatic = i === 15
    const isGoodDyn = i === 11
    const isBadDyn = i === 10
    d.setInt32(arr[0] + i * 4, i)
    d.setInt32(arr[1] + i * 4, isBadStatic ? 116 : (isGoodDyn ? 42 : (isBadDyn ? 99 : i)))
    d.setInt32(arr[2] + i * 4, 0)
    d.setInt32(arr[3] + i * 4, i + 100)
    d.setInt32(arr[4] + i * 4, i === 9 ? 1 : 0)
    d.setInt32(arr[5] + i * 4, (isGoodDyn || isBadDyn) ? 1 : 0)
  }

  assert.equal(sanitizeEmailInbox(pso), 3)
  assert.equal(d.getInt32(ems115Msg0), 251)
  assert.equal(d.getInt32(countAt), 14)
  const expectedOrder = [4,5,6,7,8,9,11,12,13,14,0,1,2,3]
  for (let i = 0; i < 14; i++) {
    const slot = expectedOrder[i]
    assert.equal(d.getInt32(arr[0] + i * 4), slot)
    assert.equal(d.getInt32(arr[1] + i * 4), slot === 11 ? 42 : slot)
    assert.equal(d.getInt32(arr[3] + i * 4), slot + 100)
    assert.equal(d.getInt32(arr[4] + i * 4), slot === 9 ? 1 : 0)
    assert.equal(d.getInt32(arr[5] + i * 4), slot === 11 ? 1 : 0)
  }
  for (let a = 0; a < 6; a++) {
    assert.equal(d.getInt32(arr[a] + 14 * 4), 0)
    assert.equal(d.getInt32(arr[a] + 15 * 4), 0)
  }
  // Idempotent on second call.
  const once = pso.bytes.slice()
  assert.equal(sanitizeEmailInbox(pso), 0)
  assert.ok(Buffer.from(pso.bytes).equals(once))
})

test('repair decrypts/re-encrypts TU27 save, fixes emails/contacts, and preserves clean data', () => {
  const gz = readFileSync(new URL('../assets/tu27-template.psin.gz', import.meta.url))
  const orig = new Uint8Array(gunzipSync(gz))
  const xKey = randomBytes(32)

  // Clean encrypted save: no fixes applied, CHKS valid, idempotent fog preview.
  const encClean = encryptECB(orig, xKey)
  const cleanRes = repair({xSave: encClean, xKey})
  assert.equal(cleanRes.stats.mode, 'repair')
  assert.equal(cleanRes.stats.emailsRemoved, 0)
  assert.equal(cleanRes.stats.contacts, 0)
  assert.equal(cleanRes.stats.repaired, undefined)
  assert.equal(cleanRes.fog.length, 16384)
  const cleanOut = new Pso(decryptECB(cleanRes.save, xKey))
  assert.equal(cleanRes.stats.hash, cleanOut.hash)
  assert.ok(Buffer.from(tile(cleanOut.fog(), true)).equals(cleanRes.fog))

  // Dirty save: inject EMS_115 = 271 and PC-only contact tag, encrypt, repair.
  const dirty = new Pso(orig.slice())
  const ems115Msg0 = dirty.field(SCRIPT, 0xc4fde8f6, 0x965bd1c3, 0x2bb37008, 0xbc33da86, 0x0d40abe6).at
  dirty.d.setInt32(ems115Msg0, 271)
  const contact = dirty.field(SCRIPT, 0x5da687e4)
  dirty.bytes.set(ascii('CELL_MP_A14PIC\0'), contact.at)
  checksum(dirty.bytes, dirty.end, true)

  const res = repair({xSave: encryptECB(dirty.bytes, xKey), xKey})
  assert.equal(res.stats.emailsRemoved, 1)
  assert.equal(res.stats.contacts, 1)
  const fixed = new Pso(decryptECB(res.save, xKey))
  assert.equal(fixed.d.getInt32(ems115Msg0), 251)
  assert.ok(Buffer.from(fixed.bytes.subarray(contact.at, contact.at + 12)).equals(ascii('CELL_MP_329\0')))
  assert.equal(res.stats.hash, fixed.hash)

  // Second pass is a no-op.
  const again = repair({xSave: res.save, xKey})
  assert.equal(again.stats.emailsRemoved, 0)
  assert.equal(again.stats.contacts, 0)
  assert.ok(Buffer.from(again.save).equals(res.save))

  // Unpadded plain PSIN in a Node Buffer: must not mutate input Buffer and must pad before AES.
  const unpadded = Buffer.from(dirty.bytes.subarray(0, dirty.end + 20))
  const snap = Buffer.from(unpadded)
  const unpaddedRes = repair({xSave: unpadded, xKey, fixGround: true})
  assert.ok(unpadded.equals(snap), 'Input Buffer must not be mutated')
  assert.equal(unpaddedRes.stats.contacts, 1, 'Contacts must not be double-cleaned under fixGround')
  assert.equal(unpaddedRes.stats.emailsRemoved, 1)
  assert.equal(unpaddedRes.save.length % 16, 0)
})

test('convert rejects invalid Xbox key and PC saves missing required sections', () => {
  const gz = readFileSync(new URL('../assets/tu27-template.psin.gz', import.meta.url))
  const tpl = new Uint8Array(gunzipSync(gz))
  assert.throws(() => convert({pcSave: tpl, template: tpl, xKey: randomBytes(16)}), /Xbox 360 key/)
  // Minimal valid PC PSO with ROOT only (no SV/PED/SCRIPT sections) must be rejected, not filled from template.
  const b = new Uint8Array(128), d = new DataView(b.buffer)
  b.set(ascii('PSIN'), 0); d.setUint32(4, 32)
  b.set(ascii('PMAP'), 32); d.setUint32(36, 32); d.setUint32(40, 1); d.setUint16(44, 1)
  d.setUint32(48, 0x27445ed6); d.setUint32(52, 16); d.setUint32(60, 8)
  b.set(ascii('PSCH'), 64); d.setUint32(68, 32); d.setUint32(72, 1)
  d.setUint32(76, 0x27445ed6); d.setUint32(80, 20); d.setUint32(88, 8)
  b.set(ascii('CHKS'), 96); d.setUint32(100, 20); b.set(ascii('xppp'), 112)
  checksum(b, 96, true)
  assert.throws(() => convert({pcSave: b, template: tpl, xKey: randomBytes(32)}), /Missing required PC save section/)
})
