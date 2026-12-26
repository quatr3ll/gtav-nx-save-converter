# GTA V Save Converter

Move your **Story Mode** progress from GTA V PC (Legacy or Enhanced) or the older PC-based Switch port to
[gtav-recomp](https://github.com/andrewnakas/gtav-recomp) or [gtav-nx](https://github.com/LoLrD/gtav-nx).
Already playing on TU27? You can repair your current save without converting the original again.

**[Open for gtav-recomp](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=recomp)** ·
**[Open for Nintendo Switch](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=switch)** ·
[Инструкция на русском](#инструкция-на-русском)

| Your save | What to do | What to install |
| --- | --- | --- |
| PC or older Switch port | [Convert to Xbox 360 TU27](#convert-a-save) | ZIP with save and Xenia header |
| Existing gtav-recomp or gtav-nx slot | [Repair TU27 save](#repair-a-tu27-save) | Just the repaired save file |

The app runs locally in your browser, in English or Russian. Files and keys stay on your device.
No backend, analytics, external libraries or build step. You can also [run it locally](#run-locally-and-test).

> [!IMPORTANT]
> Close the game and back up your entire [profile folder](#profile-folders) before changing any files.
> Keep the backup until you have loaded the result and saved again in a different slot.

## Convert a save

### 1. Find your source file

| Source | Where to look |
| --- | --- |
| PC Legacy | `Documents\Rockstar Games\GTA V\Profiles\<profile>\` |
| PC Enhanced | `Documents\Rockstar Games\GTAV Enhanced\Profiles\<profile>\` |
| Older Switch port | Export with JKSV, Checkpoint or DBI → Run MTP Responder → `7: Saves` → GTA V |

Drop a manual save (`SGTA50000`–`SGTA50014`), the autosave (`SGTA50015`) or a decrypted PC `PSIN` into the converter.
Skip `.bak` files and `pc_settings.bin`. Check the mission, progress and date when available.

### 2. Choose the target and supply the keys

- **Xbox 360 key** (both modes) — drop your own `data/game/default.xex` into the extractor or paste the 64-character hex key.
  On macOS, look in `~/Library/Application Support/GTAV Recomp/data/game/`. On Switch, use `/switch/gtav-nx/data/game/`.
- **PC key** (encrypted PC-format saves only) — paste the 64-character hex key. Skip this for decrypted `PSIN` files.

The repository includes a [TU27 template](assets/tu27-template.psin.gz), so you can skip creating a starter save.
To use your own template, open **Advanced options**. Game binaries and keys are not included.

> [!WARNING]
> Keys stay in memory by default. **Remember keys** stores them in plain text in localStorage after successful conversion.
> Scripts on the same origin, including other Pages projects on the same domain, can read them.
> **Clear saved keys** removes the stored entry and clears both inputs.

### 3. Convert and install

1. Choose a **free manual slot** (`SGTA50000`–`SGTA50014`), even when importing an autosave.
   Keep the title’s ` - MM/DD/YY HH:MM:SS` ending so the slot appears in **Load Game**.
   The title can contain up to 127 UTF-16 code units. For raw PSIN files the suggested title uses your local time.
2. Leave **Clean up airborne autosaves** enabled if the character was in the air. Optionally choose a PNG thumbnail.
3. Click **Convert save**, review the log and download the ZIP. The save and 328-byte header are also available separately.
4. Extract the ZIP **inside** [`545408A7/`](#profile-folders). Merge the two directories with the existing ones.
   If prompted to overwrite a save, go back and choose a free slot.

For the first slot, check that these paths start directly inside `545408A7/`.

```text
00000001/SGTA50000/SGTA50000
00000001/SGTA50000/__thumbnail.png   (optional)
Headers/00000001/SGTA50000.header
```

Open **Game → Load Game**, check the character position, map and mission progress, then save in a second slot.

## Repair a TU27 save

Use **Repair TU27 save** to fix the in-game inbox and contact tags. Ground restoration is optional.
You only need the Xbox 360 key.

1. Back up the slot and drop the file from `545408A7/00000001/<slot>/<slot>` into the repair form.
   For example, use `00000001/SGTA50000/SGTA50000`.
2. Supply the Xbox 360 key, choose whether to restore the character to the ground and click **Repair save**.
3. Download the result and replace only the original save file, keeping its exact name.
   Leave the `.header` and thumbnail untouched. Load the slot in-game and check your progress.

## Profile folders

Run the target game once to create the profile, then close it. Replace `<profile>` with your actual folder name, usually `B13EBABEBABEBABE`.

| Target | Profile folder |
| --- | --- |
| gtav-recomp (Windows / Linux) | `<gtav-recomp>/data/user/<profile>/545408A7/` |
| gtav-recomp (macOS) | `~/Library/Application Support/GTAV Recomp/data/user/<profile>/545408A7/` |
| gtav-recomp (Android) | `Android/data/com.gtavrecomp.app/files/data/user/<profile>/545408A7/` |
| gtav-recomp (iOS) | `Files → On My iPhone → GTA V → data/user/<profile>/545408A7/` |
| gtav-nx (Nintendo Switch) | `/switch/gtav-nx/data/user/<profile>/545408A7/` |

## Compatibility and format

The target is TU27 as used by gtav-nx 0.2.0. The local regression fixtures are
a 53.2% manual save and a 54.8% airborne autosave. Other PC versions, modded
saves, DLC and mission states may have incompatible data. There is no GTA
Online support. Files are limited to 16 MiB each.

- The ES modules decrypt aligned AES-256-ECB data, check chunk bounds and
  verify the signed-byte Jenkins checksum. A key or PSIN error usually means
  a wrong input file or key. A CHKS error indicates inconsistent save data.
- PSCH describes field hashes, offsets and types. The converter matches the two
  schemas, resolves PC script wrappers and rebuilds PMAP references for 32-bit
  pointers, arrays and binary maps. The Xbox template supplies the map of allowed
  vehicle mods, radio and extra content data, platform fields, script version,
  schema and PSIG. Unsupported content can be dropped.
- The 128×128 fog map is rearranged into Xenos GPU tiles. Cleanup checks the
  ped flag, a height difference above 20, invalid last-known positions and
  the script state. It selects Michael, Franklin or Trevor by model hash, uses
  the save's own ground position for the active character and fallback ground
  coordinates for invalid inactive positions. It resets transient properties,
  velocities and flags. It also replaces the known PC-only contact tag within
  the contact structure. Disabling cleanup skips both repairs. This heuristic
  cannot guarantee safe terrain or restore missing game content.
- CHKS uses seed `0x3FAC7125` and flags `xppp`. After computing the hash the
  output is padded to an AES block boundary and encrypted. The header uses a
  UTF-16BE title. ZIP entries use the Store method with CRC32.

## Run locally and test

Serve the repository over HTTP for ES module loading. From the project directory
run the following command and open <http://127.0.0.1:8080/>.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Node.js 26 runs the tests without installing packages.

```sh
node --test
```

The integration tests skip unless **all three** environment variables
`GTAV_TEST_DIR`, `GTAV_PC_KEY` and `GTAV_X360_KEY` are set. Provide the keys
through a private environment, never through source files or CI. The directory
must be a trusted local copy outside this repository. The comparison executes
its Python reference with Python 3 and the `cryptography` package. Expected files
are listed below.

```text
pc_to_x360.py
editor/SGTA50000
editor/SGTA50015
editor/xbox/SGTA50015
editor/xbox_resaved_SGTA50003
editor/xbox_resaved_SGTA50003.header
```

Tests verify both output files against the Python conversion in memory, after
normalizing the contact tag and checksum. The autosave's fog bytes are compared
with the native Switch resave. Both maps must round-trip to their PC sources.

## GitHub Pages

Choose **GitHub Actions** under **Settings → Pages**. The
[static Pages workflow](https://github.com/actions/starter-workflows/blob/main/pages/static.yml)
is adapted in `.github/workflows/pages.yml`. Pull requests run tests. A push
to main or a manual run on main tests and deploys only the listed browser assets.
No repository secrets are needed.

## Инструкция на русском

Откройте конвертер для [gtav-recomp](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=recomp)
или [gtav-nx на Switch](https://quatr3ll.github.io/gtav-recomp-save-converter/?target=switch).
Если папки профиля ещё нет, запустите игру один раз. **Закройте игру и сделайте копию всей [папки `545408A7`](#profile-folders).**
Вместо `<profile>` подставьте имя своего профиля, обычно `B13EBABEBABEBABE`.

В обоих режимах нужен ключ Xbox 360. Перетащите в поле извлечения свой `data/game/default.xex` из папки игры.
На Switch путь к файлу — `/switch/gtav-nx/data/game/default.xex`. Файлы обрабатываются в браузере.
По умолчанию ключи остаются в памяти. Если включить запоминание, ключи сохранятся открытым текстом в localStorage
и будут доступны скриптам других страниц на том же домене.

### Перенос с ПК или старого порта Switch

1. Найдите сейв по [таблице исходных файлов](#1-find-your-source-file). Подойдут ручные сохранения
   `SGTA50000`–`SGTA50014` и автосейв `SGTA50015`. Пропустите `.bak` и `pc_settings.bin`.
2. Перетащите сейв на страницу. Для зашифрованного файла введите ещё и ключ ПК из 64 шестнадцатеричных символов.
   Для открытого `PSIN` достаточно ключа Xbox 360. Шаблон TU27 уже встроен.
3. Выберите свободный ручной слот. Сохраните дату и время в конце названия, иначе игра может скрыть слот.
   Если герой был в воздухе, оставьте включённым «Исправить автосейв в воздухе».
4. Нажмите **Конвертировать → Скачать ZIP**. Распакуйте архив прямо в `545408A7/`, объединив папки
   `00000001` и `Headers` с существующими. Если система предлагает перезаписать сейв, выберите другой слот.

### Починка сейва TU27

Если вы уже играете в gtav-recomp или gtav-nx, откройте **Починка сейва TU27**.
Режим исправляет игровую почту и контакты. При необходимости можно вернуть героя на землю.

1. Перетащите файл текущего слота, например `545408A7/00000001/SGTA50000/SGTA50000`.
2. Укажите ключ Xbox 360 и нажмите **Починить сейв**.
3. Скачайте результат и замените только файл сейва, сохранив его имя. Оставьте `.header` и миниатюру без изменений.

После переноса или починки откройте **Игра → Загрузить игру**, проверьте героя, карту и прогресс миссий.
Сохранитесь в другой слот и убедитесь, что он загружается, прежде чем убирать резервную копию.

## License

[MIT](LICENSE). Unofficial project. No affiliation with Rockstar Games,
Take-Two Interactive, Microsoft, Nintendo, gtav-recomp or gtav-nx developers.
