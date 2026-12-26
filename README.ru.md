# GTA V Save Converter

[English](README.md) · **Русский**

Откройте конвертер для [gtav-recomp](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=recomp)
или [gtav-nx на Switch](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=switch).

![Конвертер с миссией The Big Score, прогрессом 74,2% и слотом SGTA50000](docs/converter-ru.png)

Если папки профиля ещё нет, запустите игру один раз. **Закройте игру и сделайте копию всей [папки `545408A7`](#папки-профилей).**
Вместо `<profile>` подставьте имя своего профиля, обычно `B13EBABEBABEBABE`.

В обоих режимах нужен ключ Xbox 360. Перетащите в поле извлечения свой `data/game/default.xex` из папки игры.
На Switch путь к файлу — `/switch/gtav-nx/data/game/default.xex`. Файлы обрабатываются в браузере.
По умолчанию ключи остаются в памяти. Если включить запоминание, ключи сохранятся открытым текстом в localStorage
и будут доступны скриптам других страниц на том же домене.

## Перенос с ПК или старого порта Switch

| Версия | Где найти сейв |
| --- | --- |
| PC Legacy | `Documents\Rockstar Games\GTA V\Profiles\<profile>\` |
| PC Enhanced | `Documents\Rockstar Games\GTAV Enhanced\Profiles\<profile>\` |
| Старый порт Switch | Экспорт через JKSV, Checkpoint или DBI → Run MTP Responder → `7: Saves` → GTA V |

1. Подойдут ручные сохранения
   `SGTA50000`–`SGTA50014` и автосейв `SGTA50015`. Пропустите `.bak` и `pc_settings.bin`.
2. Перетащите сейв на страницу. Для зашифрованного файла введите ещё и ключ ПК из 64 шестнадцатеричных символов.
   Для открытого `PSIN` достаточно ключа Xbox 360. Шаблон TU27 уже встроен.
3. Выберите свободный ручной слот. Сохраните дату и время в конце названия, иначе игра может скрыть слот.
   Если герой был в воздухе, оставьте включённым «Исправить автосейв в воздухе».
4. Нажмите **Конвертировать → Скачать ZIP**. Распакуйте архив прямо в `545408A7/`, объединив папки
   `00000001` и `Headers` с существующими. Если система предлагает перезаписать сейв, выберите другой слот.

## Починка сейва TU27

Если вы уже играете в gtav-recomp или gtav-nx, откройте **Починка сейва TU27**.
Режим исправляет игровую почту и контакты. При необходимости можно вернуть героя на землю.

1. Перетащите файл текущего слота, например `545408A7/00000001/SGTA50000/SGTA50000`.
2. Укажите ключ Xbox 360 и нажмите **Починить сейв**.
3. Скачайте результат и замените только файл сейва, сохранив его имя. Оставьте `.header` и миниатюру без изменений.

После переноса или починки откройте **Игра → Загрузить игру**, проверьте героя, карту и прогресс миссий.
Сохранитесь в другой слот и убедитесь, что он загружается, прежде чем убирать резервную копию.

## Папки профилей

| Платформа | Папка профиля |
| --- | --- |
| gtav-recomp (Windows / Linux) | `<gtav-recomp>/data/user/<profile>/545408A7/` |
| gtav-recomp (macOS) | `~/Library/Application Support/GTAV Recomp/data/user/<profile>/545408A7/` |
| gtav-recomp (Android) | `Android/data/com.gtavrecomp.app/files/data/user/<profile>/545408A7/` |
| gtav-recomp (iOS) | `Файлы → На iPhone → GTA V → data/user/<profile>/545408A7/` |
| gtav-nx (Nintendo Switch) | `/switch/gtav-nx/data/user/<profile>/545408A7/` |

[Совместимость и формат файлов](README.md#compatibility-and-format) · [Локальный запуск и тесты](README.md#run-locally-and-test)
