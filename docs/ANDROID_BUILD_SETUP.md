# Gighub Android application setup

Status: Capacitor configuration added on `mobile/eversend-foundation`. The native Android project has not yet been generated or built.

## Approach

Reuse the existing React + Vite Gighub application with Capacitor. This keeps one Gighub product and avoids a separate BlindPay app. BlindPay remains a backend escrow/payment service.

## Current changes

- Browser title changed to Gighub.
- Web app manifest rebranded to Gighub.
- npm package name changed to `gighub-app`; lockfile root package name aligned.
- `capacitor.config.ts` added with:
  - App ID: `ug.co.gighubtechnologies.gighub`
  - App name: `Gighub`
  - Web output directory: `dist`

## Generate the native Android project

Use Node.js 24+ and Android Studio with the Android SDK installed. Capacitor 9 documentation currently specifies Android Studio 2026.1.4 minimum.

From the repository root:

```bash
npm install @capacitor/core@9.1.1 @capacitor/android@9.1.1
npm install --save-dev @capacitor/cli@9.1.1
npx cap add android
npm run build
npx cap sync android
npx cap open android
```

The npm install commands update `package.json` and `package-lock.json` together. Commit both files and the generated `android/` project after checking the generated native files. Do not manually invent a lockfile.

## Test before release

1. Run the existing web build and lint/typecheck.
2. Open the Android project in Android Studio.
3. Test login, logout, navigation, job posting, job application, messaging, notifications, profile and wallet views on a physical Android device.
4. Test app resume, network loss/reconnect, external links, keyboard/viewport and Android back navigation.
5. Test payment screens only against Eversend sandbox. No live charges during app QA.
6. Configure app icon, splash screen, adaptive icon, signing and privacy/data safety disclosures before Play Store release.
7. Produce a signed Android App Bundle (AAB) and test the release build.

## Release blockers

- The Eversend integration must use Peter's new Platform API contract, not the old Merchant API draft.
- BlindPay live database schema and RLS must be reconciled with the intended escrow ledger.
- Payment collection, payout and webhook handling must pass sandbox and security tests.
- Do not put Eversend credentials or Supabase service-role keys in the mobile app.
- Do not claim that an escrow balance is funded or release funds from client-side code.

## Official Capacitor references

- https://capacitorjs.com/docs/getting-started
- https://capacitorjs.com/docs/android
- https://capacitorjs.com/docs/cli
