# SemPilha Rebrand & Freemium Monetization Implementation Plan

**Goal:** Rebrand and redesign **Brisa Controle** into **SemPilha** across Web (`src/`) and Android 0.10 (`android/`) on `main` (`build/showcase`), adding the 4-tab bottom dock, 10 official visual assets, 7-day ad-free trial + post-trial ad slots + ECDSA P-256 `SemPilha Premium` licensing, verifying all tests/builds, and syncing `android/` and `BrisaControle-APK`.

**Spec:** `docs/superpowers/specs/2026-12-27-sempilha-rebrand-monetizacao-design.md`

## Tasks
- [x] Task 1: Save specs/plan docs, adapt `docs/aso-e-paleta.md`, generate Android mipmaps & web PNG icons, and copy visual assets from `SemPilha_Assets_Completos.zip`.
- [ ] Task 2: Create `scripts/sempilha-license-tool.mjs`, `src/lib/monetization.ts`, and `scripts/monetization-test.mjs` with ECDSA P-256 SPKI verification.
- [ ] Task 3: Create `android/src/Monetization.java`, update `Channel.java`, add unit tests to `Test.java`, and update `test.ps1`.
- [ ] Task 4: Rebrand and redesign Web app (`index.html`, `metadata.json`, `package.json`, `src/index.css`, `src/lib/storage.ts`, `BrisaChrome.tsx`, `BottomDock.tsx`, `AdBannerSlot.tsx`, `PremiumModal.tsx`, `VirtualKeyboard.tsx`, `RemoteView.tsx`, `App.tsx`, modals & IR views).
- [ ] Task 5: Rebrand and redesign Android app (`AndroidManifest.xml`, `res/`, `Look.java`, `Updates.java`, `Main.java`, `Hub.java`, `Panel.java`, `hub.html`, `remote.html`).
- [ ] Task 6: Update `design-test.cjs` & `media-test.cjs`, run all Web/Android tests and APK builds, update READMEs, sync `android/` to root `BrisaControle` and docs to `BrisaControle-APK`.
