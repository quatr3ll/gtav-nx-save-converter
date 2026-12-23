# GTA V Save Converter

Convert a GTA V **PC Story Mode** (Legacy, Enhanced, or older PC-based Nintendo Switch port) save to a raw **Xbox 360 TU27** save and
Xenia header for [gtav-recomp](https://github.com/andrewnakas/gtav-recomp) (Windows, Linux, macOS, iOS, Android) and
[gtav-nx](https://github.com/LoLrD/gtav-nx) (Nintendo Switch).
The page runs in English or Russian, with a target toggle (`?target=recomp` / `?target=switch`) and an in-place **Repair TU27 save** mode. [Инструкция на русском](#инструкция-на-русском)

The converter runs entirely in your browser. It has no backend, analytics,
external libraries, CDN assets or build step. This repository contains no
game binaries or GTA V encryption keys; a minimal decrypted Xbox 360 TU27
schema/starter template (`assets/tu27-template.psin.gz`, 80 KiB) is bundled so
you do not have to start a new game on Switch first. You can extract the
Xbox 360 key automatically in-browser from your own `default.xex` (from
`gtav-nx/data/game/`), and provide your PC key manually (or use a decrypted
`PSIN` save).

## Before you start

- **Back up your `545408A7` profile folder first.** Pick a free manual slot (`SGTA50000`–`SGTA50014`).
- **Getting your old save:**
  - *Windows PC:* `Documents\Rockstar Games\GTA V\Profiles\<profile>\` (or `GTAV Enhanced\Profiles\<profile>\` for GTA V Enhanced).
  - *Legacy Switch port:* dump your GTA V save with **JKSV** or **Checkpoint** (or DBI MTP → `7: Saves`).
  - Copy `SGTA50000`–`SGTA50015` (`SGTA50015` is autosave). Ignore `.bak` files and `pc_settings.bin`. Decrypted `PSIN` files are also supported.
- **Getting the Xbox 360 key (no hex hunting):** drag `data/game/default.xex` from your `gtav-recomp` folder (macOS: `~/Library/Application Support/GTAV Recomp/data/game/default.xex`; Switch `gtav-nx`: `/switch/gtav-nx/data/game/default.xex`) directly into the page. The key is extracted locally in-browser in milliseconds.
- **Built-in TU27 template:** a clean TU27 template is bundled automatically, so you do not need to copy `SGTA50015` first. A custom template override is available under **Advanced options**.

## Convert and install

1. Drop your PC / legacy Switch save (`SGTA500xx` or decrypted `PSIN`). Check
   the detected mission, progress and date.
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
5. With the game closed, extract the ZIP directly into your `545408A7/` profile folder (profile is usually `B13EBABEBABEBABE`, created after running the game once). Keep both directories:
   - *gtav-recomp (Windows / Linux):* `<gtav-recomp>/data/user/<profile>/545408A7/`
   - *gtav-recomp (macOS):* `~/Library/Application Support/GTAV Recomp/data/user/<profile>/545408A7/`
   - *gtav-recomp (Android):* `Android/data/com.gtavrecomp.app/files/data/user/<profile>/545408A7/`
   - *gtav-recomp (iOS):* `Files → On My iPhone → GTA V → data/user/<profile>/545408A7/`
   - *gtav-nx (Nintendo Switch):* `/switch/gtav-nx/data/user/<profile>/545408A7/`

   For the first slot the result looks like this:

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

1. **Заберите исходный сейв:** на ПК он лежит в `Документы\Rockstar Games\GTA V\Profiles\<id>\` (или `GTAV Enhanced\Profiles\<id>\` для GTA V Enhanced); на старом порте Switch — через **DBI → Run MTP Responder → `7: Saves` → GTA V** (или JKSV / Checkpoint). Возьмите `SGTA50000`–`SGTA50015` (не `.bak` и не `pc_settings.bin`).
2. **Подготовьте ключи:**
   - **Ключ Xbox 360:** перетащите `data/game/default.xex` из папки `gtav-recomp` (macOS: `~/Library/Application Support/GTAV Recomp/data/game/default.xex`; Switch `gtav-nx`: `/switch/gtav-nx/data/game/default.xex`) прямо на страницу — ключ извлечётся локально в браузере.
   - **Ключ ПК:** вставьте стандартный 64-значный hex-ключ AES-256 для сейвов GTA V PC (либо используйте открытый `PSIN` — тогда ключ ПК не нужен). При желании отметьте «Запомнить ключи на этом устройстве».
3. **Сконвертируйте:** перетащите сейв, выберите цель (`gtav-recomp` или `gtav-nx`), свободный слот (`SGTA50000`–`SGTA50014`) и нажмите **Конвертировать** → **Скачать ZIP**. Шаблон TU27 уже встроен.
4. **Скопируйте в папку сейвов:** закройте игру, откройте `data/user/<профиль>/545408A7/` (обычно `B13EBABEBABEBABE`, появляется после первого запуска), сделайте бэкап и распакуйте ZIP внутрь с **объединением** папок `00000001` и `Headers`:
   - *gtav-recomp (Windows / Linux):* `<gtav-recomp>/data/user/<профиль>/545408A7/`
   - *gtav-recomp (macOS):* `~/Library/Application Support/GTAV Recomp/data/user/<профиль>/545408A7/`
   - *gtav-recomp (Android):* `Android/data/com.gtavrecomp.app/files/data/user/<профиль>/545408A7/`
   - *gtav-recomp (iOS):* `Файлы → GTA V → data/user/<профиль>/545408A7/`
   - *gtav-nx (Switch):* `/switch/gtav-nx/data/user/<профиль>/545408A7/`
5. Запустите игру → **Игра → Загрузить игру**, проверьте карту и героя, затем один раз пересохранитесь через телефон в игре.

## License

[MIT](LICENSE). Unofficial project. No affiliation with Rockstar Games,
Take-Two Interactive, Microsoft, Nintendo, gtav-recomp or gtav-nx developers.
