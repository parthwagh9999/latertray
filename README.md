# LaterTray — One-Click Offline Read-Later Queue

> Stash any article into a clean, taggable local queue filtered by reading time—with Surprise-Me roulette and right-click link stashing.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![LaterTray Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Intention Reading Tray | 2. Estimated Read Time Queue |
| :---: | :---: |
| ![1. Intention Reading Tray](docs/01-overview.png)<br>_Prompt for why you are saving a page plus tag pills._ | ![2. Estimated Read Time Queue](docs/02-action.png)<br>_Displays saved items with read-time minutes and tags._ |

| 3. Favorites & Smart Filters | 4. Random Pick, Export & Reset |
| :---: | :---: |
| ![3. Favorites & Smart Filters](docs/03-controls.png)<br>_Filter by starred favorites, quick 5m reads, or archive._ | ![4. Random Pick, Export & Reset](docs/04-result.png)<br>_Roll a surprise pick, export MD/JSON, or reset filters._ |

## Overview
Save articles in one click into a time-filtered local reading queue so tabs stop piling up. Built using `Toolbar Action Popup, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- 1-click Save & Optional Auto-Close with automatic read-time estimate & offline article excerpt snapshot reader
- Real comma-separated Tags with clickable tag chip filters + time-available filters (`<5m`, `5-12m`, `12m+`) + search
- Inline item editing (title, tags, reading minutes, note) & Reset Filters button
- 'Surprise Me' roulette button to pick a time-matched unread gem
- Right-click any link or page -> Stash in LaterTray (with re-stash/un-archive & badge confirmation)
- Favorites, Archive, JSON/Bookmark HTML import, Markdown/JSON export, Clear Archive & Clear All controls

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Reset`
- `Clear Archive`
- `Clear All`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `tabs, activeTab, scripting, storage, contextMenus`

- **`tabs`**: Reads/manages open browser tabs, URLs, or titles only when performing user-initiated tab actions.
- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.
- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`contextMenus`**: Adds right-click browser context menu actions for quick workflows.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/latertray.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `latertray` folder.

## Project Structure
```text
latertray/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
