# Nila Cafe — Android Closed Testing & Production Release Runbook

This runbook is the operational checklist for the Google Play release of the Android app
(`com.adksoftwares.nilacafe`). It deliberately separates automated QA from genuine
human closed testing. Automated agents, scripts, emulators and developer-owned test
accounts do **not** replace Google Play's human tester requirement.

## 1. Account eligibility gate

The developer account is known to be a **Personal** account, but its creation date has
not yet been confirmed.

- If the personal developer account was created **on or after 13 November 2023**,
  Google Play requires a closed test with at least **12 testers continuously opted in
  for at least 14 days**, followed by a Production access application.
- If it was created before that date, the newer mandatory 12/14 rule may not apply.
  Confirm the account-specific requirement in Play Console before scheduling.
- Recruit **20 genuine people** as the project target (12 minimum + 8 reserve). The
  extra eight are a buffer, not an assertion that Google requires 20.
- Do not use fake identities, automated opt-ins, paid engagement, or AI agents as
  substitutes for real people.
- Keep the Play Console tester list and opt-in status as the authoritative record.
  A person joining late does not complete the 14-day period for the group.

Account-date verification:
1. Search the account owner's email for the Play developer registration confirmation
   and payment receipt.
2. Check Google Payments activity for the developer registration transaction.
3. If still uncertain, ask Play Console Support to confirm the account creation date
   and applicable production-access requirement.
4. Record the answer and a screenshot/export of the relevant Play Console requirement
   in the private release evidence folder (do not commit personal information).

## 2. Release blockers — do not start the public closed test until cleared

- [ ] Confirm the app's real production API URL uses HTTPS and is reachable.
- [ ] Complete and verify login/session handling and role-based access.
- [ ] Verify shop/tenant isolation: one shop must never see another shop's data.
- [ ] Verify product, category, stock, cart, discount, tax and currency calculations.
- [ ] Verify checkout, payment-method recording, sale persistence and duplicate-submit
      protection.
- [ ] Verify receipt generation and supported printer workflows on real devices.
- [ ] Verify offline behaviour and retry/sync without duplicate sales or lost orders.
- [ ] Verify Admin and Shop Owner permissions and all exposed navigation routes.
- [ ] Complete privacy policy, Data safety answers, content rating, app access
      instructions and store listing.
- [ ] Check Android permissions, exported components, network security and release
      target SDK against current Play Console requirements.
- [ ] Run the release build on supported physical Android devices.
- [ ] Confirm crash-free launch, upgrade/install behaviour and data persistence.

### Signing-key security incident

A release keystore and hardcoded signing values were previously tracked in Git.
They have been removed from the current release-readiness branch and Gradle now reads
signing configuration from protected environment variables or untracked local
properties. **Removal from the latest branch does not erase Git history or make the
old key secret again.**

- Treat the exposed key and passwords as compromised; do not use them for a new
  production upload.
- Check Play Console > App integrity to determine whether Play App Signing is enabled.
- Generate a new upload key and follow Google's upload-key reset procedure if the
  exposed key was registered/used.
- Store the new keystore outside the repository and put its path/password/alias in
  protected CI secrets. Never paste secrets into issues, chat, logs or source files.
- Ensure repository history and any downloaded copies are handled as an exposure
  incident; deleting the file in a new commit alone is not history removal.

Gradle signing inputs:
- `NILA_RELEASE_STORE_FILE`
- `NILA_RELEASE_STORE_PASSWORD`
- `NILA_RELEASE_KEY_ALIAS`
- `NILA_RELEASE_KEY_PASSWORD`

The unsigned release compilation path is for CI validation only. It is not an uploadable
Play release.

## 3. Automated QA gate

Automated CI currently validates the QA registry, backend test suite, web production
build and Android debug APK assembly. A green CI run is useful evidence but does not
prove physical-device, printer, offline or end-to-end business workflows.

- [x] QA registry validation
- [x] Backend automated tests in the recorded CI run
- [x] Web production build in the recorded CI run
- [x] Android debug APK assembly in the recorded CI run
- [ ] Android release/AAB build using secured upload signing
- [ ] Android emulator and physical-device test matrix
- [ ] API integration and authenticated end-to-end tests
- [ ] Printer hardware verification
- [ ] Offline/reconnect and duplicate transaction verification
- [ ] Accessibility, small-screen and rotation checks

## 4. Human tester recruitment and onboarding

Recruit 20 real testers who can actually use an Android phone and provide feedback.
Prefer a mix of cafe owners, managers, cashiers and regular Android users. Explain that
this is a genuine product test, not a guaranteed Play approval exercise.

For every tester:
1. Add their Google account to the Play Console closed-testing track/list or Google
   Group.
2. Send the official opt-in URL generated by Play Console.
3. Ask them to open the link while signed into the same Google account and opt in.
4. Have them install from the Play Store testing page, not a sideloaded APK.
5. Confirm the tester appears as opted in in Play Console.
6. Give them the test scenarios below and a feedback channel.
7. Ask them to remain opted in for the entire required period. Encourage normal,
   meaningful use and honest feedback; do not script fake daily engagement.

### Tester test scenarios

- Install, first launch, permission prompts and app update.
- Sign in, sign out, session expiry and password/error handling.
- Open assigned shop; verify no other shop's records are visible.
- Search/browse products, categories and prices.
- Add/remove cart items, change quantity and apply allowed discounts.
- Calculate subtotal, tax/service charge and final amount; compare with expected
  values supplied by the test coordinator.
- Complete a test sale using the approved test payment method.
- Re-open sale history and verify receipt totals and item details.
- Try low connectivity/offline mode, reconnect and verify no lost or duplicate sale.
- Test receipt preview and each supported physical printer model.
- Report crash, slow screen, confusing text, incorrect total or permission issue.
- Update the app and confirm saved data and login behaviour are correct.

Use synthetic shop/customer/product data only. Never ask testers to enter real card
numbers, sensitive customer data or production business records.

## 5. Evidence and issue tracking

Keep a private tracker with one row per real tester:

| Field | Record |
|---|---|
| Tester reference | T01–T20 (avoid publishing personal data) |
| Google account added | Date |
| Play opt-in confirmed | Date/time |
| Installation confirmed | Date |
| Device / Android version | Model and OS version |
| Test sessions | Dates and scenarios attempted |
| Feedback / issue IDs | Link to private issue tracker |
| Retest result | Pass / fail / pending |
| Still opted in | Confirm in Play Console |

Keep evidence of:
- Tester cohort and Play opt-in status;
- start/end dates proving the required continuous opt-in period;
- feedback received and how it was addressed;
- defects found, fixes shipped and retest outcomes;
- app version/build tested and device/OS coverage;
- known limitations and production mitigations.

Do not publish tester email addresses, screenshots containing personal information,
or private Play Console data in this public repository.

## 6. Production access application

After the account-specific testing requirement is met and all critical blockers are
cleared:

- [ ] Verify the minimum required testers remained opted in for the complete period.
- [ ] Summarise how testers were recruited and how they used the app.
- [ ] Summarise feedback themes and concrete changes made in response.
- [ ] Explain why the app is ready for a wider audience and list remaining limitations.
- [ ] Submit the Production access application in Play Console.
- [ ] Respond honestly to any follow-up request; if Google asks for more testing,
      extend the closed test and gather additional genuine feedback.

Approval is a Google decision; tester count and elapsed time do not guarantee it.

## 7. Production rollout after approval

- [ ] Upload the signed Android App Bundle (AAB) to Production.
- [ ] Complete store listing, screenshots, privacy policy and Data safety declarations.
- [ ] Use staged rollout if available; monitor Android vitals, crashes, ANRs and support.
- [ ] Have a rollback/hotfix plan and retain the exact released source commit/build.
- [ ] Verify installation, login, a test sale and receipt workflow from the Play Store
      production listing.

## Official Google Play references

- Testing requirements for new personal developer accounts:
  https://support.google.com/googleplay/android-developer/answer/14151465
- Set up a closed test:
  https://support.google.com/googleplay/android-developer/answer/9845334
- Prepare and roll out a release:
  https://support.google.com/googleplay/android-developer/answer/9859348
- App signing and upload-key help:
  https://support.google.com/googleplay/android-developer/answer/9842756
