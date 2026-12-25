# Setup and commands

Install the app first: see the [README](../README.md#quick-start).

## What the app does

- Each day is a Markdown note that autosaves on the phone, with buttons for tasks, dates, durations and priority.
- Your private GitHub repository carries the notes both ways, and concurrent edits keep both versions for review.
- **Terminer et analyser** asks your Second Brain server to process the note; the request waits in a queue while you are offline.
- The app shows the knowledge graph, summaries, tasks, activity stats and agenda, with Google Calendar when your server has it enabled.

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

## Release builds and browser development

`scripts/android-release.sh` builds a signed release APK with your own signing configuration. Keys stay outside the repository; see [CONTRIBUTING.md](../CONTRIBUTING.md).

To work on the interface in a browser, run `npm run dev`. The Android app uses native plugins for storage and system integration, and the browser keeps tokens only for the session.
