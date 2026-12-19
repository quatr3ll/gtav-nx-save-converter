import {parseKey} from './core/aes.js'
import {LIMIT, hex} from './core/pso.js'
import {convert} from './core/convert.js'
import {slots, metadata, validTitle, makeHeader, makeZip} from './core/output.js'
import {XEX_LIMIT, extractX360KeyFromXex} from './core/xex.js'

const strings = {
  privacy: ['Runs locally in your browser', 'Работает локально в браузере'],
  title: ['GTA V Save Converter', 'Конвертер сейвов GTA V'],
  subtitle: [
    'Migrate PC or legacy Switch Story Mode saves to Xbox 360 TU27 slots for gtav-nx',
    'Перенос сюжетных сейвов с ПК или старого порта Switch в слоты Xbox 360 TU27 для gtav-nx'
  ],
  filesHeading: ['Save file', 'Файл сохранения'],
  dropPc: ['Drop PC or legacy Switch save', 'Перетащите сейв ПК или старого порта'],
  dropX: ['Custom Xbox 360 template (optional)', 'Свой шаблон Xbox 360 (опционально)'],
  browse: ['Choose', 'Выбрать'],
  change: ['Replace', 'Заменить'],
  tplBuiltin: ['TU27 template built in', 'Шаблон TU27 встроен'],
  tplCustom: ['Custom template', 'Свой шаблон'],
  tplLoading: ['Loading TU27 template…', 'Загрузка шаблона TU27…'],
  tplMissing: ['Template required', 'Нужен шаблон'],
  whereSave: ['Where to get your save (Switch DBI MTP or PC)', 'Где взять сейв (Switch через DBI MTP или ПК)'],
  whereSaveSwitch: [
    'Legacy Switch port: connect Switch via USB, open DBI → Run MTP Responder → 7: Saves → Installed games → GTA V (or dump via JKSV / Checkpoint).',
    'Старый порт Switch: подключите Switch по USB, откройте DBI → Run MTP Responder → 7: Saves → Installed games → GTA V (или сделайте дамп в JKSV / Checkpoint).'
  ],
  whereSavePc: [
    'Windows PC: open Documents\\Rockstar Games\\GTA V\\Profiles\\<id>\\.',
    'ПК (Windows): откройте Документы\\Rockstar Games\\GTA V\\Profiles\\<id>\\.'
  ],
  whereSavePick: [
    'Copy a file named SGTA50000–SGTA50015 (SGTA50015 is autosave). Do not pick .bak files or pc_settings.bin.',
    'Возьмите файл SGTA50000–SGTA50015 (SGTA50015 — автосейв). Файлы .bak и pc_settings.bin не подходят.'
  ],
  keys: ['Encryption keys', 'Ключи шифрования'],
  pcKey: ['PC save key', 'Ключ сейвов ПК'],
  xKey: ['Xbox 360 save key', 'Ключ сейвов Xbox 360'],
  dropXex: ['Auto-extract from default.xex', 'Авто-извлечь из default.xex'],
  xexOk: ['Xbox 360 key extracted from default.xex', 'Ключ Xbox 360 извлечён из default.xex'],
  xexVerified: ['Key extracted and verified against template', 'Ключ извлечён и проверен по шаблону'],
  xexFail: ['Could not extract key from default.xex', 'Не удалось извлечь ключ из default.xex'],
  whereKeys: ['How to get both keys', 'Как получить оба ключа'],
  whereKeysX: [
    'Xbox 360 key (easiest): connect Switch via USB, open DBI → Run MTP Responder → 1: SD Card → /switch/gtav-nx/data/game/default.xex and drop it into the box above. The key is extracted locally in milliseconds.',
    'Ключ Xbox 360 (проще всего): подключите Switch по USB, откройте DBI → Run MTP Responder → 1: SD Card → /switch/gtav-nx/data/game/default.xex и перетащите файл в поле выше — ключ извлечётся локально за миллисекунды.'
  ],
  whereKeysPc: [
    'PC save key: paste the standard 64-hex GTA V PC AES-256 save key (the same key used by OpenIV / GTA V Save Editor), or drop an already-decrypted PSIN save to skip this field.',
    'Ключ ПК: вставьте стандартный 64-значный hex-ключ AES-256 для сейвов GTA V PC (тот же, что используется в OpenIV / GTA V Save Editor), либо загрузите уже расшифрованный PSIN-файл — тогда ключ ПК не нужен.'
  ],
  whereKeysWhy: [
    'Keys are not bundled in this repository for legal reasons. Enable "Remember in localStorage" below so you only enter them once.',
    'Ключи не вшиты в репозиторий по юридическим причинам. Включите «Запомнить в localStorage» ниже, чтобы ввести их один раз.'
  ],
  placeholder: ['64 hex characters', '64 hex-символа'],
  xPlaceholder: ['Auto-filled by default.xex or paste 64 hex chars', 'Заполнится из default.xex или вставьте 64 hex-символа'],
  plain: ['Decrypted PSIN · PC key not needed', 'Открытый PSIN · ключ ПК не нужен'],
  remember: ['Remember keys on this device', 'Запомнить ключи на этом устройстве'],
  warning: [
    'Stored in plain text in localStorage for this site after conversion. Use only on a personal device.',
    'Сохраняется в открытом виде в localStorage этого сайта после конвертации. Только для личного устройства.'
  ],
  clear: ['Clear', 'Очистить'],
  cleared: ['Saved keys cleared', 'Сохранённые ключи удалены'],
  unavailable: ['Browser storage is unavailable', 'Хранилище браузера недоступно'],
  slot: ['Target slot on Switch', 'Целевой слот на Switch'],
  advanced: ['Advanced options (title, autosave fix, thumbnail, template)', 'Дополнительно (название, фикс автосейва, миниатюра, шаблон)'],
  labelTitle: ['Save title', 'Название сохранения'],
  name: ['Mission name', 'Название миссии'],
  hint: ['Must end with " - MM/DD/YY HH:MM:SS"', 'В конце обязательно « - ММ/ДД/ГГ ЧЧ:ММ:СС»'],
  cleanup: ['Clean up airborne autosaves', 'Исправить автосейв в воздухе'],
  cleanupText: [
    'Restore saved ground position, reset flight flags, and fix the PC-only contact tag',
    'Вернуть персонажа на землю, сбросить флаги полёта и поправить ПК-тег контакта'
  ],
  thumb: ['Slot thumbnail (optional)', 'Миниатюра слота (необязательно)'],
  add: ['Add PNG', 'Выбрать'],
  remove: ['Remove thumbnail', 'Убрать миниатюру'],
  removeTpl: ['Use built-in TU27 template', 'Вернуть встроенный шаблон TU27'],
  convert: ['Convert save', 'Конвертировать'],
  busy: ['Converting…', 'Конвертация…'],
  zip: ['Download ZIP', 'Скачать ZIP'],
  install: ['How to install on Switch (DBI MTP)', 'Как перенести на Switch (DBI MTP)'],
  installStep1: [
    'Close gtav-nx on Switch, connect USB, and open DBI → Run MTP Responder → 1: SD Card.',
    'Закройте gtav-nx на Switch, подключите USB и откройте DBI → Run MTP Responder → 1: SD Card.'
  ],
  installStep2: [
    'Open /switch/gtav-nx/data/user/<profile>/545408A7/ (profile is usually B13EBABEBABEBABE, created after running gtav-nx once) and back it up first.',
    'Откройте /switch/gtav-nx/data/user/<профиль>/545408A7/ (обычно папка B13EBABEBABEBABE — появляется после первого запуска gtav-nx) и сделайте её бэкап.'
  ],
  installStep3: [
    'Extract the ZIP into 545408A7/ and merge the 00000001 and Headers folders without deleting existing slots.',
    'Распакуйте ZIP прямо в 545408A7/ с объединением папок 00000001 и Headers (не удаляя другие слоты).'
  ],
  installStep4: [
    'Launch gtav-nx → Game → Load Game, load your slot, check the map and character, then quick-save once via the in-game phone.',
    'Запустите gtav-nx → Игра → Загрузить игру, проверьте карту и героя, затем один раз сохранитесь через телефон в игре.'
  ],
  footer: ['Unofficial utility · Story Mode only', 'Неофициальная утилита · только сюжет'],
  auto: ['Autosave', 'Автосейв'],
  manual: ['Manual save', 'Ручной сейв'],
  waiting: ['Waiting for files', 'Ожидание файлов'],
  readyState: ['Ready to convert', 'Готово к конвертации'],
  doneState: ['Converted', 'Сконвертировано'],
  emptyTitle: ['No save loaded', 'Сейв не выбран'],
  storyTag: ['Story Mode', 'Сюжет'],
  fogTag: ['128×128 Xenos', '128×128 Xenos'],
  explored: ['explored', 'открыто'],
  stillNeed: ['Still needed:', 'Осталось указать:'],
  needSave: ['save file', 'файл сейва'],
  needXKey: ['Xbox 360 key (or default.xex)', 'ключ Xbox 360 (или default.xex)'],
  needPcKey: ['PC key', 'ключ ПК'],
  needTpl: ['Xbox 360 template', 'шаблон Xbox 360'],
  wrongFile: ['Pick SGTA50000–SGTA50015, not .bak / .header / pc_settings.bin', 'Нужен файл SGTA50000–SGTA50015, а не .bak / .header / pc_settings.bin'],
  missing: ['Choose a PC save to convert', 'Выберите сейв ПК для конвертации'],
  missingTpl: ['Built-in template unavailable — choose a custom SGTA50015 in Advanced', 'Встроенный шаблон недоступен — выберите SGTA50015 в «Дополнительно»'],
  invalid: ['Title must include a valid date and time (127 UTF-16 units max)', 'Проверьте название, дату и время (до 127 символов UTF-16)'],
  failed: ['Conversion failed', 'Ошибка конвертации'],
  fileError: ['Invalid file format or size (16 MiB max)', 'Неверный формат или размер файла (до 16 МиБ)'],
  badKeys: ['Check key or save format', 'Проверьте ключ и формат файла'],
  fields: ['Fields', 'Поля'],
  arrays: ['Arrays', 'Массивы'],
  maps: ['Maps', 'Карты'],
  structs: ['Structs', 'Структуры'],
  filtered: ['Mods filtered', 'Модов отсеяно'],
  fog: ['Fog tiled', 'Карта переложена'],
  repair: ['Ground restored', 'Позиция на земле'],
  contacts: ['Contacts fixed', 'Контактов исправлено'],
  off: ['Cleanup skipped', 'Очистка выключена'],
  unchanged: ['Ground unchanged', 'Позиция без изменений']
}

const heroes = [
  ['Michael', 'Майкл'],
  ['Franklin', 'Франклин'],
  ['Trevor', 'Тревор']
]

const $ = id => document.getElementById(id)
const files = {}, versions = {}
const storageKey = 'gtav-nx.save.keys.v1'
let lang = navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
let result, resultFog, builtinTemplate = null, builtinFailed = false, busy = false, info, storageMessage, xexStatus, error
const t = key => strings[key][lang === 'ru' ? 1 : 0]
const downloadIds = ['zip', 'save', 'header']
const isHexKey = v => /^[a-f\d]{64}$/i.test(v.trim())

function activeTemplate() {
  return files.xbox?.bytes || builtinTemplate
}

function missingParts() {
  const list = []
  if (!files.pc) list.push(t('needSave'))
  if (builtinFailed && !files.xbox) list.push(t('needTpl'))
  if (!isHexKey($('xKey').value)) list.push(t('needXKey'))
  if (!info?.plain && !isHexKey($('pcKey').value)) list.push(t('needPcKey'))
  return list
}

async function loadBuiltinTemplate() {
  try {
    const res = await fetch('./assets/tu27-template.psin.gz')
    if (!res.ok) throw Error('HTTP ' + res.status)
    const raw = new Uint8Array(await res.arrayBuffer())
    if (raw[0] === 0x50 && raw[1] === 0x53 && raw[2] === 0x49 && raw[3] === 0x4e) {
      builtinTemplate = raw
    } else if (raw[0] === 0x1f && raw[1] === 0x8b && typeof DecompressionStream === 'function') {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
      builtinTemplate = new Uint8Array(await new Response(stream).arrayBuffer())
    } else {
      throw Error('Unsupported template encoding')
    }
  } catch {
    builtinFailed = true
    $('advanced').open = true
  }
  render()
}

function drawFog(fogBytes) {
  const canvas = $('fogCanvas')
  if (!canvas || !canvas.getContext) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width, h = canvas.height
  ctx.fillStyle = '#141416'
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = 'rgba(237, 237, 237, 0.06)'
  ctx.lineWidth = 1
  for (let i = 32; i < 128; i += 32) {
    ctx.beginPath()
    ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, h)
    ctx.moveTo(0, i + 0.5); ctx.lineTo(w, i + 0.5)
    ctx.stroke()
  }

  if (!fogBytes || fogBytes.length !== 16384) {
    ctx.fillStyle = 'rgba(237, 237, 237, 0.055)'
    ctx.beginPath()
    ctx.moveTo(64, 8)
    ctx.lineTo(84, 14); ctx.lineTo(96, 28); ctx.lineTo(106, 48)
    ctx.lineTo(104, 72); ctx.lineTo(94, 96); ctx.lineTo(84, 118)
    ctx.lineTo(66, 122); ctx.lineTo(48, 114); ctx.lineTo(38, 94)
    ctx.lineTo(26, 72); ctx.lineTo(24, 48); ctx.lineTo(36, 26)
    ctx.lineTo(48, 14)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = 'rgba(212, 162, 89, 0.42)'
    ctx.beginPath()
    ctx.moveTo(64.5, 56); ctx.lineTo(64.5, 73)
    ctx.moveTo(56, 64.5); ctx.lineTo(73, 64.5)
    ctx.stroke()
    return
  }

  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  for (let i = 0; i < 16384; i++) {
    const v = fogBytes[i]
    if (!v) continue
    const a = v / 255
    const o = i * 4
    px[o]     = Math.round(20 + (212 - 20) * a)
    px[o + 1] = Math.round(20 + (162 - 20) * a)
    px[o + 2] = Math.round(22 + (89 - 22) * a)
    px[o + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
}

function renderPreview(missing) {
  const slot = $('slot').value || 'SGTA50000'
  $('previewSlot').textContent = slot

  const rawTitle = $('title').value.trim()
  const cleanName = rawTitle
    ? rawTitle.replace(/ - .{17}$/, '').replace(/\s*\([\d.,]+%\)$/, '')
    : (info?.plain ? 'PSIN' : t('emptyTitle'))
  $('previewTitle').textContent = cleanName || t('emptyTitle')

  const progress = info?.progress || (rawTitle.match(/\(([\d.,]+%)\)/)?.[1]) || '—'
  const date = rawTitle.match(/ - (\d{2}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})$/)?.[1] || info?.date || '—'
  $('previewProgress').textContent = progress
  $('previewDate').textContent = date

  const dot = $('slotDot')
  dot.classList.remove('ready', 'done')
  if (result) {
    dot.classList.add('done')
    $('previewState').textContent = t('doneState')
  } else if (!missing.length) {
    dot.classList.add('ready')
    $('previewState').textContent = t('readyState')
  } else {
    $('previewState').textContent = t('waiting')
  }

  const heroIdx = result?.active
  $('previewHero').textContent = heroIdx != null && heroes[heroIdx]
    ? heroes[heroIdx][lang === 'ru' ? 1 : 0]
    : (info ? t(info.auto ? 'auto' : 'manual') : t('storyTag'))

  if (resultFog) {
    let lit = 0
    for (let i = 0; i < resultFog.length; i++) if (resultFog[i] > 16) lit++
    const pct = ((lit * 100) / resultFog.length).toFixed(1)
    $('previewFogLabel').textContent = pct + '% ' + t('explored')
  } else {
    $('previewFogLabel').textContent = t('fogTag')
  }
  drawFog(resultFog)
}

function render() {
  document.documentElement.lang = lang
  document.title = t('title') + ' · gtav-nx'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  for (const el of document.querySelectorAll('.lang button')) el.setAttribute('aria-pressed', el.lang === lang)
  for (const [id, file] of Object.entries(files)) {
    const zone = $(id).parentElement
    zone.querySelector('strong').textContent = file.name
    zone.querySelector('small').textContent = Math.ceil(file.bytes.length / 1024) + ' KiB'
    zone.querySelector('.browse').textContent = t('change')
  }
  $('remove').hidden = !files.thumb
  $('removeTpl').hidden = !files.xbox || !builtinTemplate
  $('tplBadge').textContent = files.xbox
    ? t('tplCustom')
    : builtinTemplate
      ? t('tplBuiltin')
      : builtinFailed
        ? t('tplMissing')
        : t('tplLoading')
  $('meta').textContent = !info ? '' : info.plain ? t('plain') :
    [
      info.manual.replace(/ - .{17}$/, '').replace(/\s*\([\d.,]+%\)$/, ''),
      [t(info.auto ? 'auto' : 'manual'), info.progress, info.date].filter(Boolean).join(' · ')
    ].filter(Boolean).join(' — ')
  $('pcKey').disabled = !!info?.plain
  $('pcKey').placeholder = t(info?.plain ? 'plain' : 'placeholder')
  $('xKey').placeholder = t('xPlaceholder')
  $('title').placeholder = t('name') + ' - MM/DD/YY HH:MM:SS'
  $('hint').classList.toggle('invalid', $('title').getAttribute('aria-invalid') === 'true')
  $('storage').textContent = storageMessage ? t(storageMessage) : $('remember').checked ? t('warning') : ''
  $('xexStatus').textContent = xexStatus ? t(xexStatus.key) + (xexStatus.detail ? ' · ' + xexStatus.detail : '') : ''
  $('xexStatus').classList.toggle('error', !!xexStatus?.isError)
  $('message').textContent = error ? t(error.key) + (error.detail ? ' · ' + error.detail : '') : ''

  const missing = missingParts()
  $('readiness').textContent = (!result && !error && missing.length) ? t('stillNeed') + ' ' + missing.join(', ') : ''
  $('result').hidden = !result
  $('convert').hidden = !!result
  $('convert').disabled = busy
  $('convert').classList.toggle('pending', !busy && missing.length > 0)
  if (busy) $('convert').querySelector('span').textContent = t('busy')

  renderPreview(missing)

  if (!result) return
  const s = result
  const hero = s.active != null && heroes[s.active] ? heroes[s.active][lang === 'ru' ? 1 : 0] : ''
  $('log').textContent = [
    [t('structs') + ' ' + s.structs, t('fields') + ' ' + s.fields, t('arrays') + ' ' + s.arrays, t('maps') + ' ' + s.maps].join(' · '),
    [t('filtered') + ' ' + s.filtered, t('fog') + ' 128×128'].join(' · '),
    s.repaired == null ? t('off') : [t(s.repaired ? 'repair' : 'unchanged'), hero].filter(Boolean).join(' · '),
    s.contacts == null ? '' : t('contacts') + ' ' + s.contacts,
    'CHKS 0x' + hex(s.hash).toUpperCase()
  ].filter(Boolean).join('\n')
}

function reset() {
  error = null
  result = null
  resultFog = null
  for (const id of downloadIds) {
    if ($(id).hasAttribute('href')) URL.revokeObjectURL($(id).getAttribute('href'))
    $(id).removeAttribute('href')
  }
}

function storage(action) {
  try {
    if (action === 'clear') localStorage.removeItem(storageKey)
    if (action === 'save') {
      localStorage.setItem(storageKey, JSON.stringify({pc: $('pcKey').value.trim(), x: $('xKey').value.trim()}))
    }
    if (action === 'load') {
      const saved = JSON.parse(localStorage.getItem(storageKey))
      if (!saved) return
      $('pcKey').value = saved.pc || ''
      $('xKey').value = saved.x || ''
      $('remember').checked = true
    }
    storageMessage = action === 'clear' ? 'cleared' : null
  } catch {
    storageMessage = 'unavailable'
  }
}

function timestamp() {
  const now = new Date()
  const two = n => String(n).padStart(2, '0')
  return [now.getMonth() + 1, now.getDate(), now.getFullYear() % 100].map(two).join('/') + ' ' +
    [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join(':')
}

async function load(id, file) {
  const version = versions[id] = (versions[id] || 0) + 1
  reset()
  delete files[id]
  const zone = $(id).parentElement
  zone.classList.remove('ready')
  zone.querySelector('small').textContent = zone.dataset.default
  if (id === 'pc') {
    info = null
    $('title').value = ''
    $('title').removeAttribute('aria-invalid')
  }
  render()
  if (!file) return
  try {
    if (id === 'pc' && /\.(bak|header|zip|png|bin|xex)$/i.test(file.name)) {
      error = {key: 'wrongFile', detail: file.name}
      render()
      return
    }
    if (!file.size || file.size > LIMIT) throw Error()
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (versions[id] !== version) return
    if (id === 'pc') {
      info = metadata(bytes, file.name)
      $('title').value = info.manual || 'GTA V - ' + timestamp()
      $('title').setAttribute('aria-invalid', !validTitle($('title').value))
    }
    if (id === 'xbox' && bytes.length % 16) throw Error()
    if (id === 'thumb' && ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)) throw Error()
    files[id] = {bytes, name: file.name}
    zone.classList.add('ready')
    error = null
  } catch {
    if (versions[id] !== version) return
    error = {key: 'fileError', detail: file.name}
  }
  render()
}

async function loadXex(file) {
  const version = versions.xex = (versions.xex || 0) + 1
  reset()
  xexStatus = null
  const zone = $('xex').parentElement
  zone.classList.remove('ready')
  render()
  if (!file) return
  try {
    if (!file.size || file.size > XEX_LIMIT) throw Error('Expected default.xex up to 64 MiB')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (versions.xex !== version) return
    const {hex: keyHex, verified} = extractX360KeyFromXex(bytes, files.xbox?.bytes || null)
    $('xKey').value = keyHex
    $('xKey').removeAttribute('aria-invalid')
    zone.classList.add('ready')
    xexStatus = {key: verified ? 'xexVerified' : 'xexOk', isError: false}
  } catch (e) {
    if (versions.xex !== version) return
    xexStatus = {key: 'xexFail', detail: e.message, isError: true}
  }
  render()
}

function download(id, name, bytes, type = 'application/octet-stream') {
  const link = $(id)
  link.href = URL.createObjectURL(new Blob([bytes], {type}))
  link.download = name
  if (id !== 'zip') link.textContent = name
}

function run() {
  if (!files.pc) return error = {key: 'missing'}
  const template = activeTemplate()
  if (!template) {
    $('advanced').open = true
    return error = {key: 'missingTpl'}
  }
  for (const id of ['xKey', 'pcKey']) {
    const field = $(id)
    if (!field.disabled && !isHexKey(field.value)) {
      field.setAttribute('aria-invalid', 'true')
      field.focus()
      return error = {key: id, detail: t('placeholder')}
    }
  }
  const title = $('title').value, slot = $('slot').value
  if (!validTitle(title)) {
    $('advanced').open = true
    $('title').setAttribute('aria-invalid', 'true')
    $('title').focus()
    return error = {key: 'invalid'}
  }
  const {save, stats, fog} = convert({
    pcSave: files.pc.bytes, template, cleanup: $('cleanup').checked,
    pcKey: info.plain ? null : parseKey($('pcKey').value.trim()), xKey: parseKey($('xKey').value.trim())
  })
  const header = makeHeader(slot, title)
  const zip = makeZip(slot, save, header, files.thumb?.bytes)
  download('save', slot, save)
  download('header', slot + '.header', header)
  download('zip', slot + '.zip', zip, 'application/zip')
  if ($('remember').checked) storage('save')
  result = stats
  resultFog = fog
  $('install').open = true
}

for (const button of document.querySelectorAll('.lang button')) button.onclick = () => {
  lang = button.lang
  render()
}
for (const btn of document.querySelectorAll('.eye-btn')) btn.onclick = () => {
  const input = $(btn.dataset.toggle)
  const show = input.type === 'password'
  input.type = show ? 'text' : 'password'
  btn.setAttribute('aria-pressed', show)
}
for (const slot of slots) $('slot').add(new Option(slot, slot))
for (const id of ['pc', 'xbox', 'thumb', 'xex']) {
  const input = $(id), zone = input.parentElement
  zone.dataset.default = zone.querySelector('small').textContent
  const handle = f => id === 'xex' ? loadXex(f) : load(id, f)
  input.onchange = () => {
    if (input.files[0]) handle(input.files[0])
    input.value = ''
  }
  zone.ondragover = e => { e.preventDefault(); zone.classList.add('over') }
  zone.ondragleave = () => zone.classList.remove('over')
  zone.ondrop = e => {
    e.preventDefault()
    zone.classList.remove('over')
    if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0])
  }
}
for (const event of ['dragover', 'drop']) window.addEventListener(event, e => e.preventDefault())
$('remove').onclick = () => load('thumb', null)
$('removeTpl').onclick = () => load('xbox', null)
for (const id of ['pcKey', 'xKey', 'slot', 'title', 'cleanup']) {
  $(id).oninput = () => {
    reset()
    $(id).removeAttribute('aria-invalid')
    if (id === 'title') $(id).setAttribute('aria-invalid', !validTitle($(id).value))
    render()
  }
}
$('remember').onchange = () => {
  storageMessage = null
  if (!$('remember').checked) storage('clear')
  render()
}
$('clear').onclick = () => {
  reset()
  xexStatus = null
  $('xex').parentElement.classList.remove('ready')
  $('remember').checked = false
  $('pcKey').value = $('xKey').value = ''
  storage('clear')
  render()
}
$('convert').onclick = async () => {
  reset()
  busy = true
  render()
  await new Promise(resolve => setTimeout(resolve, 35))
  try { run() }
  catch (e) {
    reset()
    error = {key: e.message.includes('key') ? 'badKeys' : 'failed', detail: e.message}
  } finally {
    busy = false
    render()
  }
}
storage('load')
render()
loadBuiltinTemplate()
