# `ait/` — AIT Customization Layer

Everything AIT-specific lives here, **clearly separated from the Inji base**.

- Shared `packages/branding` tokens now drive onboarding and the default wallet theme, including returning-user screens. `theme/legacyColors.ts` maps them to Inji's theme roles; `components/AitLogo.tsx` supplies the wallet wordmark. Credential issuer branding stays metadata-driven.
- Development demo: PIN setup → simulated SIS QR scan → review fictional Nisha data → approve with the same wallet PIN → receive, verify, and save the signed student ID. `features/issuance/` reuses Inji's issuance, key signing, verification, and encrypted storage; no issuer password is required.
Inji's folders (`screens/`, `machines/`, `components/`, `shared/`, native) stay
untouched so `git subtree pull` keeps bringing upstream fixes cleanly.

This PR establishes the **structure** and the **configuration mechanism**.
Feature folders are placeholders describing the pattern — features are built in
later PRs (after the Inji base is merged).

```
ait/
├── theme/          # ✅ configurable theme — consumes packages/branding tokens
├── config/         # ✅ runtime config (env + BFF remote)
├── components/     # ▫️ placeholder — reusable AIT UI (token-driven)
├── features/       # ▫️ placeholder — feature-first (screen + machine + types)
├── integrations/   # ▫️ placeholder — AIT issuer/backend clients (repository)
└── security/       # ▫️ placeholder — AIT auth policies (wraps Inji biometrics)
```

- ✅ = implemented now (proves the configurable mechanism)
- ▫️ = structure placeholder (shows where code goes, built later)

See [`../ARCHITECTURE.md`](../ARCHITECTURE.md) for the full model and merge plan.

## Environments (dev / uat / prod)

Each AIT backend environment has an Android flavor, an iOS scheme and an env file:

| Env | Flavor | Package | Env file | Backend |
|---|---|---|---|---|
| dev | `aitDev` | `ai4dpi.ait.ac.th.dev` | `.env.dev` | `trust-dev` / `issuer-dev` |
| uat | `aitUat` | `ai4dpi.ait.ac.th.uat` | `.env.uat` | `trust-uat` / `issuer-uat` |
| prod | `aitProd` | `ai4dpi.ait.ac.th` | `.env.prod` | placeholders until prod is published |

Run against dev (two terminals):

```bash
npm run start:dev     # Metro with APP_ENV=dev (resets the cache)
npm run android:dev   # installs "AIT Wallet Dev"
```

- Env values are baked into the JS bundle, so **always restart Metro with the matching `start:<env>`** when switching; the script resets the cache for you.
- `.env.<env>` wins over your personal `.env`; keys it does not set fall back to `.env`.
- The env files hold **public endpoints only** and are committed. Never put secrets in them.
- The OAuth redirect scheme stays `io.mosip.residentapp.inji` for every flavor (the issuer's Keycloak client is registered against it), so with several flavors installed Android may ask which app should open the login redirect.
- Release builds: `npm run build:android:<env>`. If a release APK shows the wrong backend, clear Metro's cache and rebuild.

### iOS

iOS has no flavors: each environment is an Xcode **scheme** that picks a **build configuration**.

| Env | Scheme | Configurations | Bundle ID | App name |
|---|---|---|---|---|
| dev | `AIT Dev` | `Dev.Debug` / `Dev.Release` | `ai4dpi.ait.ac.th.dev` | AIT Wallet Dev |
| uat | `AIT UAT` | `UAT.Debug` / `UAT.Release` | `ai4dpi.ait.ac.th.uat` | AIT Wallet UAT |
| prod | `AIT Prod` | `Prod.Debug` / `Prod.Release` | `ai4dpi.ait.ac.th` | AIT Wallet |

```bash
cd ios && pod install && cd ..   # once, and after pulling Podfile/config changes
npm run start:dev                # terminal 1
npm run ios:dev                  # terminal 2: simulator, "AIT Wallet Dev"
```

- Each configuration sets the `APP_ENV` build setting. Release builds (`npm run build:ios:<env>`, or Xcode **Product → Archive** with the matching scheme) bundle JS with that env and skip Metro's cache, so they can't pick up another env's values.
- The original `Inji` scheme (`Debug` / `Release`) is unchanged and still reads `.env`.
- Running on a real device or archiving needs an Apple team and provisioning profiles for these bundle IDs. The entitlements still point at MOSIP's iCloud container.
- Google sign-in is Android-only for now; iOS needs an iOS OAuth client per bundle ID.

## Google wallet sign-in (device-local)

Set `GOOGLE_WEB_CLIENT_ID` to a **Web application** OAuth client ID in the active
env file, then restart Metro with the matching `npm run start:<env>` command.
The dev Web client ID is configured in `.env.dev`; UAT/prod stay empty until registered. OAuth client IDs are public;
never add a client secret. Register an Android OAuth client for the actual package
and signing certificate SHA-1 for each build you use:

- Dev: `ai4dpi.ait.ac.th.dev`
- UAT: `ai4dpi.ait.ac.th.uat`
- Prod: `ai4dpi.ait.ac.th`

Use `cd android && ./gradlew signingReport` to inspect local signing fingerprints.
Google Play Services is required on Android. The Android OAuth registration must match each build's package and signing SHA-1 in the same Google Cloud project as the Web client. The SDK does not use an `androidClientId` configure option. Cancellation, missing Play Services,
and package/SHA-1 configuration errors are shown by the onboarding screen.

`ait/integrations/google/googleAuth.ts` owns the single Google SDK configuration,
including the union of profile and existing Drive backup scopes. Google sign-in
continues through Terms and wallet PIN setup. The ID token and basic profile are
stored using Inji's encrypted store. The Google account integration provides
a sign-out operation that clears the local token/profile and signs out the SDK without
revoking Drive grants or deleting wallet credentials.

This is local client identity only: no backend verifies the ID token yet, no
registered-account or PID privileges are enabled, and no server session or token
refresh service is created. Google SDK consent and native save/backup access
remain separate from backend account registration. Issuer redirects continue to
use `io.mosip.residentapp.inji`.

Release bundle tasks reject a missing or mismatched `APP_ENV` and track the selected
env files as Gradle inputs. Debug AIT variants use Metro, so run the matching
`start:<env>` alongside `android:<env>`. `.env.<env>.local` can override the public
configuration for local testing. Production endpoints are placeholders and must
be confirmed before producing a deployable production build.

Current Google wallet sign-in is Android-only. iOS requires a registered iOS OAuth
client and native callback setup before enabling Google sign-in; the app displays
a setup message instead of invoking an unconfigured iOS SDK. Real Android login
is blocked until Google Cloud has the current dev package/SHA-1 registration.
Jest mocks validate the client flow, not the Google Cloud registrations.
