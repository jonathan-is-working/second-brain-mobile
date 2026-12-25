<div align="center">

# 🧠 Second Brain Android

**Write your daily journal. Keep your tasks, ideas, and schedule in sync.**

[![CI](https://github.com/jonathan-is-working/second-brain-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/jonathan-is-working/second-brain-mobile/actions/workflows/ci.yml)
[![Android 7+](https://img.shields.io/badge/Android-7%2B-3ddc84)](#install)
[![License: MIT or Apache-2.0](https://img.shields.io/badge/license-MIT%20%2F%20Apache--2.0-blue)](#license)

An offline-first Markdown journal for Android, connected to your own [Second Brain](https://github.com/jonathan-is-working/second-brain) server.
The app's interface is in French.

<img src="assets/screenshots/daily-light.png" alt="Daily journal editor, light theme" width="240"> <img src="assets/screenshots/graph-light.png" alt="Knowledge graph, light theme" width="240"> <img src="assets/screenshots/activity-dark.png" alt="Activity grid, dark theme" width="240">

</div>

Screens show sample data.

## Features

- **Write first, connect later.** Each day is a Markdown note that autosaves on the phone, with buttons for tasks, dates, durations and priority.
- **One journal on phone and desktop.** Your private GitHub repository carries the notes both ways, and concurrent edits keep both versions for review.
- **Turn a day's note into knowledge.** Tap **Terminer et analyser** and your Second Brain server processes it; the request waits in a queue while you are offline.
- **Your whole brain in your pocket.** Browse the knowledge graph, summaries, tasks, activity stats and agenda, with Google Calendar when your server has it enabled.

## Install

You need Node.js 24 or later. Building the APK also needs JDK 21, Android SDK 36 and `adb`. The app runs on Android 7 or later.

```sh
git clone https://github.com/jonathan-is-working/second-brain-mobile.git
cd second-brain-mobile
npm ci
scripts/android-debug.sh
```

The script builds the debug APK, installs it on the connected device or emulator, and launches it.

`scripts/android-release.sh` builds a signed release APK with your own signing configuration. Keys stay outside the repository; see [CONTRIBUTING.md](CONTRIBUTING.md).

To work on the interface in a browser, run `npm run dev`. The Android app uses native plugins for storage and system integration, and the browser keeps tokens only for the session.

## Connect your journal

1. On the machine that hosts Second Brain, initialize a private repository with `sb sync init <REPO_URL>`.
2. Create a fine-grained GitHub token limited to that repository, with **Contents** set to **Read and write**.
3. In the app, enter `owner/repo` and the token, then tap **Connecter**.

The app encrypts the token with a key held in the Android Keystore.

## Connect your server

1. On your always-on host, configure your `sb` vault and analysis provider.
2. Start `sb serve` with a random `SB_API_TOKEN` of at least 24 characters.
3. Expose the service over HTTPS on your private network.
4. In the app, open **Réglages**, find **Serveur Second Brain**, and enter the URL and token.

Write your daily note and tap **Terminer et analyser**. The server reads the pushed Git revision, processes the journal, and the app views refresh. The [server sync guide](https://github.com/jonathan-is-working/second-brain/blob/main/docs/SYNC.md) covers the setup.

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run Oxlint |
| `npm test` | Run the unit tests |
| `npm run build` | Typecheck and build the web bundle |
| `npm run preview` | Preview the production web build |
| `npx cap sync android` | Copy the web bundle and sync the Capacitor plugins |
| `scripts/android-debug.sh` | Build, install and launch the debug APK |
| `scripts/android-release.sh` | Build a signed release APK |

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the local checks, conventions and bug-reporting guidelines.

## License

[MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at your option.

| Bundled asset | License |
| :--- | :--- |
| Google Sans Flex | [SIL Open Font License 1.1](public/licenses/google-sans-flex-OFL.txt) |
| Material Symbols Rounded | [Apache-2.0](public/licenses/material-symbols-Apache-2.0.txt) |

Notices are bundled in both the web build and the Android APK.
