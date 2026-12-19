# Known Limitations — CineAI Studio v0.4.0

- **Offline Sandbox Build:** Package installs, TypeScript compilation (`tsc`), FFmpeg binary encoding, browser E2E testing, and Android/Windows/iOS native builds could not be executed in the offline development sandbox.
- **No Live AI Calls Included:** Provider adapters require valid user-supplied API keys (or a configured backend proxy) and internet access. No provider is marked connected by default.
- **Consumer-Only Services:** Services without a verified public API (e.g., Suno) are intentionally registered as `manual_import` rather than mocked as connected.
- **No Fake APKs or Executables:** The `.github/workflows/android-apk.yml` file is a CI template; initializing Capacitor (`android/` folder) and configuring signing secrets are required to compile a real APK.
- **4K Local Rendering:** Phones have limited memory/thermals for 4K software encoding; 4K export is intended for desktop or optional cloud FFmpeg workers.
- **Partial Implementation:** Story/Script editor UI, Audio Studio UI, interactive Timeline canvas UI, live HTTP provider adapters, and OAuth publishing connectors are not yet wired into `apps/client/`.
