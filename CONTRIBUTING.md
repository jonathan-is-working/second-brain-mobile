# Contributing

Use Node.js 24 or newer. Android builds also need Java 21, the Android SDK 36 and platform tools.

## Local checks

```sh
npm ci
npm run lint
npm test
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

Run the checks from a fresh checkout when changing dependencies, build configuration or native code. CI checks the web app and builds the debug APK.

The GitHub interoperability test is optional. It requires a disposable empty repository because it creates and merges commits.

```sh
E2E_REPO=owner/disposable-repo E2E_TOKEN="$(gh auth token)" npx vitest run scripts/e2e
```

The E2E harness needs the Second Brain `sb` executable on `PATH` and Git SSH access to the disposable repository. Keep tokens out of logs and committed files.

## Code guidelines

- Preserve offline editing and save the Markdown locally before synchronization.
- Keep merge rules compatible with the Rust journal sync. Concurrent edits retain both versions and request review.
- Keep synchronization and editor writes under the shared service lock.
- Send journal analysis to the server with the confirmed Git revision and blob. Retrying an uncertain submission must preserve its request ID.
- Keep tokens in Android Keystore through the SecretStore plugin. Keep signing keys, local SDK paths, vault data and build outputs outside Git.
- Use the existing Material 3 color, typography and shape tokens. Match native keyboard, safe-area, dark-mode and reduced-motion behavior.
- Keep control labels concrete and accessible. Check touched screens at narrow phone widths and with long text.
- Preserve the MIT and Apache-2.0 license texts and bundled resource notices.

## Signed builds

Create `~/.secondbrain/keystore.properties` with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`, pointing at your own signing keystore. Then run `scripts/android-release.sh`. Keep that file and the keystore private.

## Reporting problems

Include the app version, Android version, affected screen, reproduction steps and expected behavior. Screenshots should use demonstration data. Share no journal text, access token or signing configuration.

Use GitHub's private security reporting for a vulnerability when available. Describe the affected component and reproduction steps without posting credentials publicly.

## Commits and license

Use scoped Conventional Commits such as `fix(sync): preserve offline edits` or `docs(readme): clarify server setup`. Keep commits focused and run the relevant checks before submitting.

By contributing, you agree that your contributions are licensed under the project's terms (MIT OR Apache-2.0).
