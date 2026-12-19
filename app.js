import {parseKey} from './core/aes.js'
import {LIMIT, hex} from './core/pso.js'
import {convert} from './core/convert.js'
import {slots, metadata, validTitle, makeHeader, makeZip} from './core/output.js'

const strings = {
  privacy:['100% client-side. Your files never leave your browser.', 'Всё локально. Файлы остаются в вашем браузере.'],
  title:['GTA V Save Converter','Конвертер сейвов GTA V'],
  pc:['PC save','Сейв с ПК'], xbox:['Xbox 360 template','Шаблон Xbox 360'],
  dropPc:['Drop your PC save here','Перетащите сейв с ПК'], dropX:['Drop your Xbox 360 save here','Перетащите сейв Xbox 360'],
  browse:['Browse','Выбрать'], change:['Replace','Заменить'],
  where:['Where do I find the template?', 'Где найти шаблон?'],
  whereText:['Start a game in gtav-nx and let it autosave. Close the game and copy this file from your Switch.',
    'Начните игру в gtav-nx и дождитесь автосохранения. Закройте игру и скопируйте файл со Switch.'],
  keys:['Encryption keys','Ключи шифрования'], pcKey:['PC key','Ключ ПК'], xKey:['Xbox 360 key','Ключ Xbox 360'],
  placeholder:['64 hexadecimal characters','64 шестнадцатеричных символа'],
  plain:['Decrypted PSIN · No PC key needed','Открытый PSIN · Ключ ПК не нужен'],
  remember:['Remember keys in localStorage','Запомнить в localStorage'],
  warning:['After conversion, keys will be stored in plain text on this origin. Use only on a private device.',
    'После конвертации ключи сохранятся в открытом виде на этом домене. Используйте только на личном устройстве.'],
  clear:['Clear saved keys','Удалить ключи'], cleared:['Saved keys cleared.','Сохранённые ключи удалены.'],
  unavailable:['Browser storage is unavailable.','Хранилище браузера недоступно.'],
  output:['Output settings','Параметры сохранения'], slot:['Manual save slot','Слот ручного сохранения'],
  labelTitle:['Save title','Название сейва'], name:['Mission name','Название миссии'],
  hint:['End with “ - MM/DD/YY HH:MM:SS”','В конце укажите « - ММ/ДД/ГГ ЧЧ:ММ:СС»'],
  cleanup:['Clean up airborne autosaves','Исправить автосейв в воздухе'],
  cleanupText:['Use the saved ground position, reset flight flags and fix the PC-only contact tag.',
    'Вернуть героя на землю, сбросить флаги полёта и исправить тег контакта из версии для ПК.'],
  thumb:['Thumbnail (optional)','Миниатюра (необязательно)'], add:['Add PNG','Выбрать'], remove:['Remove image','Убрать миниатюру'],
  finish:['Convert & download','Конвертация и загрузка'], convert:['Convert save','Конвертировать'],
  busy:['Converting…','Конвертация…'], zip:['Download ZIP','Скачать ZIP'],
  install:['How to install on Switch','Установка на Switch'],
  backup:['Close gtav-nx. Back up the entire profile and choose a free slot. Extract the ZIP into this folder:',
    'Закройте gtav-nx. Сохраните резервную копию профиля и выберите свободный слот. Распакуйте ZIP в эту папку.'],
  load:['Keep both 00000001 and Headers. Launch GTA V and select Game → Load Game.',
    'Сохраните обе папки, 00000001 и Headers. В GTA V откройте «Игра → Загрузить игру».'],
  footer:['Unofficial tool · Story mode only','Неофициальная утилита · Сюжетный режим'],
  auto:['Autosave','Автосейв'], manual:['Manual save','Ручной сейв'],
  missing:['Choose a PC save and an Xbox 360 template.', 'Выберите сейв ПК и шаблон Xbox 360.'],
  invalid:['Enter a title with a valid date and time (127 UTF-16 units max).','Проверьте название, дату и время. Максимум 127 единиц UTF-16.'],
  failed:['Conversion failed','Ошибка конвертации'], fileError:['Check file type and size (up to 16 MiB).','Проверьте формат и размер файла (до 16 МиБ).'],
  badKeys:['Check the key and save format','Проверьте ключ и формат сейва'],
  fields:['Fields','Поля'], arrays:['Arrays','Массивы'], maps:['Maps','Карты'], structs:['Structures','Структуры'],
  filtered:['Vehicle mods filtered','Исключено модов авто'], fog:['Fog map tiled','Тайлинг карты'],
  repair:['Ground position restored','Восстановлена наземная позиция'], contacts:['Contact tags fixed','Исправлено тегов'],
  off:['Cleanup off','Очистка выключена'], unchanged:['Position unchanged','Позиция без изменений']
}

const $ = id => document.getElementById(id)
const files = {}, versions = {}
const storageKey = 'gtav-nx.save.keys.v1'
let lang = navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
let result, busy = false, info, storageMessage, error
const t = key => strings[key][lang === 'ru' ? 1 : 0]
const downloadIds = ['zip','save','header']

function render() {
  document.documentElement.lang = lang
  document.title = t('title')+' · gtav-nx'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  for (const el of document.querySelectorAll('.lang button')) el.setAttribute('aria-pressed',el.lang === lang)
  for (const [id,file] of Object.entries(files)) {
    const zone = $(id).parentElement
    zone.querySelector('strong').textContent = file.name
    zone.querySelector('small').textContent = Math.ceil(file.bytes.length/1024)+' KiB'
    zone.querySelector('.browse').textContent = t('change')
  }
  $('remove').hidden = !files.thumb
  $('meta').textContent = !info ? '' : info.plain ? t('plain') :
    [info.manual.replace(/ - .{17}$/,'').replace(/\s*\([\d.,]+%\)$/,''),
      [t(info.auto ? 'auto':'manual'),info.progress,info.date].filter(Boolean).join('  ·  ')].join('\n')
  $('pcKey').disabled = !!info?.plain
  $('pcKey').placeholder = t(info?.plain ? 'plain':'placeholder')
  $('xKey').placeholder = t('placeholder')
  $('title').placeholder = t('name')+' - MM/DD/YY HH:MM:SS'
  $('storage').textContent = storageMessage ? t(storageMessage) : $('remember').checked ? t('warning') : ''
  $('message').textContent = error ? t(error.key)+(error.detail ? ' · '+error.detail : '') : ''
  $('result').hidden = !result
  $('convert').hidden = !!result
  $('convert').disabled = busy
  if (busy) $('convert').querySelector('span').textContent = t('busy')
  if (!result) return
  const s = result
  $('log').textContent = [
    ['structs','fields'].map(k => t(k)+' '+s[k]).join('  ·  '),
    ['arrays','maps'].map(k => t(k)+' '+s[k]).join('  ·  '),
    t('filtered')+' '+s.filtered, '✓ '+t('fog')+' 128×128',
    s.repaired == null ? t('off') : [t(s.repaired ? 'repair':'unchanged'),['Michael','Franklin','Trevor'][s.active]].filter(Boolean).join(' · '),
    s.contacts == null ? '' : t('contacts')+' '+s.contacts,
    'CHKS  0x'+hex(s.hash).toUpperCase()
  ].filter(Boolean).join('\n')
}

function reset() {
  error = null
  result = null
  for (const id of downloadIds) {
    if ($(id).hasAttribute('href')) URL.revokeObjectURL($(id).getAttribute('href'))
    $(id).removeAttribute('href')
  }
}

function storage(action) {
  try {
    if (action === 'clear') localStorage.removeItem(storageKey)
    if (action === 'save') {
      localStorage.setItem(storageKey, JSON.stringify({pc:$('pcKey').value.trim(),x:$('xKey').value.trim()}))
    }
    if (action === 'load') {
      const saved = JSON.parse(localStorage.getItem(storageKey))
      if (!saved) return
      $('pcKey').value = saved.pc
      $('xKey').value = saved.x
      $('remember').checked = true
    }
    storageMessage = action === 'clear' ? 'cleared' : null
  } catch {
    storageMessage = 'unavailable'
  }
}

function timestamp() {
  const now = new Date()
  const two = n => String(n).padStart(2,'0')
  return [now.getMonth()+1,now.getDate(),now.getFullYear()%100].map(two).join('/')+' '+
    [now.getHours(),now.getMinutes(),now.getSeconds()].map(two).join(':')
}

async function load(id,file) {
  const version = versions[id] = (versions[id] || 0)+1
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
    if (!file.size || file.size > LIMIT) throw Error()
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (versions[id] !== version) return
    if (id === 'pc') {
      info = metadata(bytes,file.name)
      $('title').value = info.manual || 'GTA V - '+timestamp()
      $('title').setAttribute('aria-invalid',!validTitle($('title').value))
    }
    if (id === 'xbox' && bytes.length%16) throw Error()
    if (id === 'thumb' && ![137,80,78,71,13,10,26,10].every((b,i) => bytes[i] === b)) throw Error()
    files[id] = {bytes,name:file.name}
    zone.classList.add('ready')
    error = null
  } catch {
    if (versions[id] !== version) return
    error = {key:'fileError',detail:file.name}
  }
  render()
}

function download(id,name,bytes,type='application/octet-stream') {
  const link = $(id)
  link.href = URL.createObjectURL(new Blob([bytes],{type}))
  link.download = name
  if (id !== 'zip') link.textContent = name
}

function run() {
  if (!files.pc || !files.xbox) return error = {key:'missing'}
  for (const id of ['pcKey','xKey']) {
    const field = $(id)
    if (!field.disabled && !/^[a-f\d]{64}$/i.test(field.value.trim())) {
      field.setAttribute('aria-invalid','true')
      field.focus()
      return error = {key:id,detail:t('placeholder')}
    }
  }
  const title = $('title').value, slot = $('slot').value
  if (!validTitle(title)) {
    $('title').setAttribute('aria-invalid','true')
    $('title').focus()
    return error = {key:'invalid'}
  }
  const {save,stats} = convert({
    pcSave:files.pc.bytes, template:files.xbox.bytes, cleanup:$('cleanup').checked,
    pcKey:info.plain ? null : parseKey($('pcKey').value.trim()), xKey:parseKey($('xKey').value.trim())
  })
  const header = makeHeader(slot,title)
  const zip = makeZip(slot,save,header,files.thumb?.bytes)
  download('save',slot,save)
  download('header',slot+'.header',header)
  download('zip',slot+'.zip',zip,'application/zip')
  if ($('remember').checked) storage('save')
  result = stats
  $('install').open = true
}

for (const button of document.querySelectorAll('.lang button')) button.onclick = () => {
  lang = button.lang
  render()
}
for (const slot of slots) $('slot').add(new Option(slot,slot))
for (const id of ['pc','xbox','thumb']) {
  const input = $(id), zone = input.parentElement
  zone.dataset.default = zone.querySelector('small').textContent
  input.onchange = () => {
    if (input.files[0]) load(id,input.files[0])
    input.value = ''
  }
  zone.ondragover = e => { e.preventDefault(); zone.classList.add('over') }
  zone.ondragleave = () => zone.classList.remove('over')
  zone.ondrop = e => {
    e.preventDefault()
    zone.classList.remove('over')
    if (e.dataTransfer.files[0]) load(id,e.dataTransfer.files[0])
  }
}
for (const event of ['dragover','drop']) window.addEventListener(event,e => e.preventDefault())
$('remove').onclick = () => load('thumb',null)
for (const id of ['pcKey','xKey','slot','title','cleanup']) {
  $(id).oninput = () => {
    reset()
    $(id).removeAttribute('aria-invalid')
    if (id === 'title') $(id).setAttribute('aria-invalid',!validTitle($(id).value))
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
  $('remember').checked = false
  $('pcKey').value = $('xKey').value = ''
  storage('clear')
  render()
}
$('convert').onclick = async () => {
  reset()
  busy = true
  render()
  await new Promise(resolve => setTimeout(resolve,35))
  try { run() }
  catch (e) {
    reset()
    error = {key:e.message.includes('key') ? 'badKeys':'failed',detail:e.message}
  } finally {
    busy = false
    render()
  }
}
storage('load')
render()
