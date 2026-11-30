# Nila Cafe QA and Google Play Closed Testing

## Verified project shape

- Android client: native Kotlin + Jetpack Compose (not a Capacitor WebView).
- Android application ID: `com.adksoftwares.nilacafe`.
- Android min SDK: 24; target SDK: 36 (from the current Android Gradle configuration).
- Web client: React 18 + Vite.
- API: Node.js 22 + Express; PostgreSQL 16.
- The repository README reports 68 backend tests. CI must report actual results; the README count is not a fresh test run.

## 20 QA agent suites

The machine-readable registry is `qa/agents.json`. Each agent is a named test responsibility and scenario catalogue. It is not 20 independent LLM services and it does not create Play Console testers. Convert each scenario into executable API, UI, and device assertions as stable test IDs/accessibility semantics become available.

### Execution tiers

1. **Pull request CI:** backend unit/integration tests, web production build, Android debug assembly, QA registry validation.
2. **Android emulator/device:** login, navigation, cart, checkout, role access, lifecycle, API connectivity and accessibility. Use synthetic data only.
3. **Hardware lab:** 58mm/80mm printers, cash drawer, barcode/USB/Bluetooth/network peripherals, paper-out and disconnect recovery.
4. **Human closed test:** real opted-in Google accounts use the Play-distributed build and provide genuine feedback.

## Local commands (Windows PowerShell)

From repository root:

```powershell
npm ci
npm test --workspace server
npm run build --workspace client
cd client/android
.\gradlew.bat assembleDebug
```

The debug APK is for internal QA only. Do not distribute a debug build as a production release.

## Android release signing — BLOCKER

The current main-branch Android release Gradle configuration contains hardcoded signing credentials and the repository contains a tracked release keystore. Treat that signing material as compromised:
- Stop using the exposed keystore/password for new releases.
- Check Google Play App Signing enrollment and follow Google's supported upload-key reset process if applicable.
- Generate a fresh upload key locally and store it outside Git.
- Move signing values to protected CI secrets or local untracked Gradle properties; never commit keystores, passwords, tokens or `.env` files.
- Remove the old keystore from the repository and rotate/revoke any exposed credentials. Deleting the file from the latest commit alone does not erase Git history.
- Do not create a signed release bundle until the key-rotation and Play Console state are confirmed.

## Google Play closed testing

For personal developer accounts subject to the newer testing rule, Google Play currently requires at least 12 testers opted in continuously for 14 days before applying for production access. Confirm the requirement shown in the account's Play Console because account type and creation date affect eligibility.

Recruit 20 genuine people to provide a buffer. Each person must use their own Google account, explicitly opt in through the Play testing link, install the Play-distributed build, exercise real workflows, and submit honest feedback. Do not create fake accounts, automate human activity, or represent QA agents as people.

Suggested real-world cohort:
- 5 cafe/restaurant owners or managers
- 5 cashiers/POS operators
- 5 Android users with different devices/screen sizes
- 5 business users who can review reports, inventory and shifts

Collect consented feedback, device model, Android version, app version, reproducible steps and optional screenshots. Avoid collecting passwords, payment-card data or unnecessary personal information.

### 14-day operating plan

- Day 0: publish closed-test build, verify tester list and opt-in status.
- Days 1–3: install, login, roles, shop setup, products and cart.
- Days 4–6: order types, discounts, tax, checkout and receipts.
- Days 7–9: inventory/BOM, tables, KDS and shifts.
- Days 10–11: reports, offline/reconnect and different Android devices.
- Days 12–13: verify fixes and capture genuine feedback.
- Day 14+: verify continuous opt-in requirement in Play Console and apply for production access when eligible.

Do not assume the 14-day clock has completed from a spreadsheet; use Play Console's tester/eligibility status.

## Release gates

- [ ] New upload key generated; exposed signing material retired.
- [ ] API deployed on a public HTTPS endpoint; no localhost URL in production config.
- [ ] Backend authorization and tenant isolation verified.
- [ ] Native Android API integration, checkout, offline sync and role screens completed.
- [ ] Printer/cash-drawer hardware validated on real devices.
- [ ] CI green; no critical/high unresolved defects.
- [ ] Privacy policy, Data safety, app access instructions, content rating and store listing completed.
- [ ] AAB signed with the new protected upload key and accepted by Play Console.
- [ ] At least 12 genuine testers opted in continuously for the required period (20 recruited target).
- [ ] Production access request reviewed and submitted.
