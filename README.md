<div align="center">

# 🧠 Second Brain Android

**Write your day on your phone. Let your Second Brain sort it out.**

[![CI](https://github.com/jonathan-is-working/second-brain-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/jonathan-is-working/second-brain-mobile/actions/workflows/ci.yml)
[![Android 7+](https://img.shields.io/badge/Android-7%2B-3ddc84)](#quick-start)
[![License: MIT or Apache-2.0](https://img.shields.io/badge/license-MIT%20%2F%20Apache--2.0-blue)](#license)

An offline-first journal for Android, connected to your own [Second Brain](https://github.com/jonathan-is-working/second-brain) server.
The app's interface is in French.

<img src="assets/screenshots/daily-light.png" alt="Daily journal editor, light theme" width="240"> <img src="assets/screenshots/graph-light.png" alt="Knowledge graph, light theme" width="240"> <img src="assets/screenshots/activity-dark.png" alt="Activity grid, dark theme" width="240">

</div>

Screens show sample data.

## Features

- **Jot it down anywhere** - your day is saved on the phone, even offline.
- **Turn notes into knowledge** - tap **Terminer et analyser** and your server does the sorting.
- **Pick up at your desk** - one journal on phone and computer, synced both ways.
- **Carry your whole brain** - tasks, agenda, summaries and a map of your ideas.

## Quick Start

You need Node.js 24 or later. Building the APK also needs JDK 21, Android SDK 36 and `adb`. The app runs on Android 7 or later.

```sh
git clone https://github.com/jonathan-is-working/second-brain-mobile.git
cd second-brain-mobile
npm ci
scripts/android-debug.sh
```

The script builds the debug APK, installs it on the connected device or emulator, and launches it.

To sync and analyze, you also need a private GitHub repository, a token for it, and your own [Second Brain](https://github.com/jonathan-is-working/second-brain) server over HTTPS. That server sends your notes to the AI provider you configure there.

[Connect your journal and server](docs/setup.md) | [Commands and releases](docs/setup.md#commands)

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the local checks, conventions and bug-reporting guidelines.

## License

[MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at your option.

| Bundled asset | License |
| :--- | :--- |
| Google Sans Flex | [SIL Open Font License 1.1](public/licenses/google-sans-flex-OFL.txt) |
| Material Symbols Rounded | [Apache-2.0](public/licenses/material-symbols-Apache-2.0.txt) |

Notices are bundled in both the web build and the Android APK.
