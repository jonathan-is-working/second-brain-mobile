<div align="center">

# 🧠 Second Brain Android

**Write your daily journal. Keep your tasks, ideas, and schedule in sync.**
_An offline-first Markdown journal connected to your own Second Brain server._

[![CI](https://img.shields.io/github/actions/workflow/status/jonathan-is-working/second-brain-mobile/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/jonathan-is-working/second-brain-mobile/actions/workflows/ci.yml)
[![Android](https://img.shields.io/badge/Android-7%2B-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://developer.android.com/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![License](https://img.shields.io/badge/License-MIT%20%2F%20Apache--2.0-blue?style=for-the-badge)](#-license)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=for-the-badge)](CONTRIBUTING.md)

<p align="center">
  <a href="#-preview">Preview</a> •
  <a href="#-features">Features</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#%EF%B8%8F-commands">Commands</a> •
  <a href="#-contributing">Contributing</a> •
  <a href="#-license">License</a>
</p>

</div>

---

## 🖼️ Preview

<div align="center">
  <img src="assets/screenshots/daily-light.png" width="240" alt="Daily journal editor in light theme" />
  <img src="assets/screenshots/graph-light.png" width="240" alt="Knowledge graph in light theme" />
  <img src="assets/screenshots/activity-dark.png" width="240" alt="Activity grid in dark theme" />
</div>

<p align="center"><sub>Phone-sized UI previews with sample data (light & dark themes).</sub></p>

---

## ✨ Features

- **Offline daily journal** — Instant local autosave with a syntax toolbar for tasks, dates, priorities, and links.
- **Git synchronization** — Share the same journal across phone and desktop via a private GitHub repo with three-way merge.
- **Self-hosted ingestion** — Triggers processing on your [Second Brain](https://github.com/jonathan-is-working/second-brain) server, queuing automatically when offline.
- **Graph, tasks & schedule** — Browse knowledge links, summaries, tasks, activity stats, and Google Calendar on mobile.
- **Material You & security** — Dynamic light/dark theming with access tokens encrypted in Android Keystore.

---

## 🚀 Quick Start

**Prerequisites:** Node.js ≥ 24 for web development, plus JDK 21 and Android SDK 36 to build the APK.

```sh
git clone https://github.com/jonathan-is-working/second-brain-mobile.git
cd second-brain-mobile
npm ci
npm run dev
```

Use the browser for UI development; the Android app uses native plugins for local storage and system integrations.

### Connect the journal

1. On the machine hosting Second Brain, initialize a private repo with `sb sync init <repo-url>`.
2. Create a fine-grained GitHub token scoped to that repo with **Contents → Read and write**.
3. In the app, enter `owner/repo` and the token, then tap **Connect**.

### Connect the server

1. On your always-on host, configure your `sb` vault and analysis provider.
2. Start `sb serve` with a random `SB_API_TOKEN` of at least 24 characters.
3. Expose the service over HTTPS on your private network.
4. In **Settings → Second Brain Server**, enter the URL and token.

Write your daily note and tap **Finish & analyze** — the server reads the pushed Git revision, processes the journal, and refreshes the app views. See the [server sync guide](https://github.com/jonathan-is-working/second-brain/blob/main/docs/SYNC.md) for setup details.

### Install on Android

- `scripts/android-debug.sh` builds, installs, and launches the debug APK on a connected device or emulator via ADB.
- `scripts/android-release.sh` builds a signed release APK using your local signing configuration (signing keys stay outside the repo; see [CONTRIBUTING.md](CONTRIBUTING.md)).

---

## ⌨️ Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run Oxlint checks |
| `npm test` | Run local unit tests |
| `npm run build` | Type-check and build the web bundle |
| `npm run preview` | Preview the production web build |
| `npx cap sync android` | Copy the web bundle and sync Capacitor Android plugins |
| `scripts/android-debug.sh` | Build and install the debug APK |
| `scripts/android-release.sh` | Build a signed release APK |

---

## 🤝 Contributing

Issues and pull requests are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks, conventions, and bug-reporting guidelines.

---

## 📜 License

Dual-licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at your option.

| Bundled Asset | License |
| :--- | :--- |
| Google Sans Flex | [SIL Open Font License 1.1](public/licenses/google-sans-flex-OFL.txt) |
| Material Symbols Rounded | [Apache-2.0](public/licenses/material-symbols-Apache-2.0.txt) |

Notices are bundled in both the web build and the Android APK.
