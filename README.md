# GTA V Save Converter

Convert a GTA V **PC Story Mode** (or older PC-based Nintendo Switch port) save to a raw **Xbox 360 TU27** save and
Xenia header for [gtav-nx](https://github.com/LoLrD/gtav-nx) on Nintendo Switch.
The page runs in English or Russian. [Инструкция на русском](#инструкция-на-русском)

The converter runs entirely in your browser. It has no backend, analytics,
external libraries, CDN assets or build step. This repository contains no
game files, saves or GTA V encryption keys. You can extract the Xbox 360 key
automatically in-browser from your own `default.xex` (from `gtav-nx/data/game/`),
and provide your PC key manually (or use a decrypted `PSIN` save).

## Before you start

- **Back up the entire Switch profile.** Pick an unused manual slot. Extracting
  the ZIP over an existing slot replaces the save and its header.
- On Windows, look under `Documents\Rockstar Games\GTA V\Profiles\<profile>\`
  for `SGTA500xx`. Some installations use [GTAV](https://support.rockstargames.com/articles/4YCEXeZHZXBkQuzdTJcqLB/rockstar-games-error-code-17)
  as the folder name. You can also use a decrypted PC PSO beginning with `PSIN`.
- On Switch, start Story Mode in gtav-nx, let the game autosave and close it.
  Copy the raw template file from the SD card.

```text
/switch/gtav-nx/data/user/<profile>/545408A7/00000001/SGTA50015/SGTA50015
```

Use the file inside the slot directory. The sibling `__thumbnail.png` is
optional. A separate `.header` file or an entire Xbox container will not work as
a template.

## Convert and install

1. Drop the PC save and template into their respective panels. For a normal PC
   save, check the detected mission, progress and date.
2. For the **Xbox 360 key**, either drop `/switch/gtav-nx/data/game/default.xex`
   into the extractor box (runs locally in-browser in O(1) via AES-128-CBC and
   verifies `PSIN` against your template save) or paste 64 hex characters.
   For the **PC key**, paste 64 hex characters (a decrypted PC PSO starting with
   `PSIN` needs only the Xbox key). By default keys stay in memory. **Remember keys**
   saves them after a successful conversion in plain text in localStorage.
   Other scripts on the same origin can read them, including other Pages sites
   hosted under the same domain. Prefer a private local origin. **Clear saved
   keys** removes this tool's entry and empties both inputs.
3. Choose `SGTA50000` through `SGTA50014`. The PC title is decoded as UTF-16LE.
   English and Russian autosave prefixes are removed. A raw PSIN has no PC title,
   so the page suggests a title using your local time. Keep the date ending
   ` - MM/DD/YY HH:MM:SS` or the slot may be hidden in Load Game. Titles must fit
   127 UTF-16 code units plus a terminator.
4. Leave cleanup enabled for airborne saves. Optionally choose a PNG, including
   a copy of the template thumbnail. Click **Convert save**, review the log
   and download the ZIP. The save and 328-byte header are also available separately.
5. With the game closed, extract the ZIP directly into
   `/switch/gtav-nx/data/user/<profile>/545408A7/`. Keep both directories.
   For the first slot the result looks like this.

```text
00000001/SGTA50000/SGTA50000
00000001/SGTA50000/__thumbnail.png   (optional)
Headers/00000001/SGTA50000.header
```

Launch GTA V, select **Game → Load Game**, check character position, map
and mission progress, then save in a second slot before retiring your backup.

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

1. Сделайте резервную копию профиля Switch. В gtav-nx дождитесь автосохранения
   и закройте игру. Скопируйте файл `00000001/SGTA50015/SGTA50015` из папки
   `/switch/gtav-nx/data/user/<профиль>/545408A7/`.
2. Выберите **RU**, перетащите сейв ПК (или старого порта Switch) и шаблон
   `gtav-nx`. Для ключа Xbox 360 просто перетащите `default.xex` из папки
   `/switch/gtav-nx/data/game/` (ключ извлечётся локально в браузере) либо введите
   вручную; ключ ПК введите вручную (64 hex-символа) или используйте открытый
   `PSIN`. Сохранение ключей в браузере по умолчанию выключено.
3. Выберите свободный слот, проверьте окончание названия
   ` - ММ/ДД/ГГ ЧЧ:ММ:СС`. Для автосейва в воздухе оставьте очистку включённой.
   Нажмите **Конвертировать** и скачайте ZIP.
4. Распакуйте обе папки из архива прямо в `545408A7` своего профиля.
   В GTA V откройте **Игра → Загрузить игру**. Проверьте карту, персонажа
   и ход миссии, затем пересохранитесь в отдельный слот.

## License

[MIT](LICENSE). Unofficial project. No affiliation with Rockstar Games,
Take-Two Interactive, Microsoft, Nintendo or the gtav-nx developers.
