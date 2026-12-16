# PgPos by Innosify

PgPos is Innosify’s app for PG owners and residents. Each property supplies its own business name, address, and contact details. Android and iOS use `com.innosify.pgpos`, and deep links use `pgpos://`.

For existing installations, retain the configured `MONGODB_DB` and Docker volume. Use `pgpos_local` for new local installations. The Expo slug must match the linked Innosify project in EAS.

## Requirements

- Node.js 22 and npm
- MongoDB 8 with replica-set support. The API uses transactions for resident and financial writes.
- An Android phone or emulator with Expo Go for SDK 54, or a compatible iOS simulator or native build. [Expo Go for SDK 54 on Android](https://expo.dev/go?device=true&platform=android&sdkVersion=54) · [Expo Go compatibility](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/)

## Start on this laptop

From the project root, run `cd server` and `node --import tsx src/index.ts`. With the default loopback URI, PgPos reuses MongoDB on port 27017 or starts the installed project-local binary and initializes a single-node replica set. Local data persists in `server/.local/data`. If using a fresh checkout, provide `mongod` on PATH or install it in `server/.local/bin/`. For Atlas, set `MONGODB_URI` and `MONGODB_DB` in `server/.env` before starting the backend.

A fresh database needs an owner. Set `OWNER_PHONE` and `OWNER_PASSWORD` in `.env`, then run `node --import tsx src/setup.ts owner` from `server/` once. For the local `pgpos_demo` database, `node --import tsx src/setup.ts seed` loads the fictional profiles.

## Optional Docker setup

With Docker, run these commands once from any directory. This database listens on loopback.

```bash
docker run -d --name pgpos-mongo -p 127.0.0.1:27017:27017 -v pgpos-mongo:/data/db mongo:8 mongod --replSet rs0 --bind_ip_all
docker exec pgpos-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
docker exec pgpos-mongo mongosh --quiet --eval 'db.hello().isWritablePrimary'
```

Repeat the last command until it prints `true`. For a subsequent session, run `docker start pgpos-mongo`. A locally installed `mongod` also works with `--replSet rs0 --bind_ip 127.0.0.1` and the same replica-set initialization in `mongosh`.

## Start the API

From the workspace root, in one terminal:

```bash
cd server
npm ci
cp .env.example .env
```

Set `OWNER_PHONE` and a private four-digit `OWNER_PASSWORD` in `server/.env`. Keep leading zeros. The install uses the checked-in lockfile.

```bash
npm run owner
npm run dev
```

Before upgrading, stop the API and set a unique phone and four-digit PIN for each existing owner in the environment. Run `node --import tsx src/setup.ts reset-owner` from `server/` for the original owner or append the ownerAccounts document ID for a registered owner. Restart the API after setup. Duplicate active phone numbers block sign-in until corrected. Changing the owner contact number also changes the sign-in number.

The owner command creates the single account once. The password is hashed with scrypt and a random salt. When the account exists, the command leaves its credentials as created. The API listens on port 4000 and exposes `GET /health` for connectivity checks.

## Start the mobile app

From the workspace root, in another terminal:

```bash
cd mobile
npm ci
```

The frontend uses `https://pgpos.onrender.com` for all API calls, including development. Use a separate test account when testing changes.

```bash
npm start -- --lan
```

Scan the Expo QR code with the matching Expo Go app or use `npm run android` / `npm run ios` to open a configured simulator. The API address is bundled with the app. Keep credentials and tokens out of mobile environment variables.

## Optional fictional demo

Configure `server/.env` with `MONGODB_DB=pgpos_demo` and a local MongoDB URI, then run these commands in `server/`.

```bash
npm run owner
npm run seed
npm run dev
```

The seed command accepts only the dedicated demo database on localhost. It adds fictional residents, rooms, bills and a weekly menu.

## Data and billing

- The phone stores the bearer session in Expo SecureStore. The API stores a hash of the token with a 30-day expiration. Signing out revokes the session.
- Resident photos are resized on the phone and stored inside private MongoDB resident documents. The profile API serves photo bytes through an authenticated endpoint. No public photo folder is required. Protect database access and backups, and use HTTPS for real resident data. The HTTP URLs above are for local development.
- ID verification records the selected type, status and verification date. Residents sign in with their phone and the last four Aadhaar digits. The owner enters all 12 digits. The database stores the full number in plain text, and the owner can view it on the resident profile. Earlier PINs and partial numbers cannot recover the full number. Enter it once when editing those profiles.
- All amounts are integer paise. Floor and room are copied onto each monthly bill and can be corrected on that bill. Existing receipts remain visible when the owner edits monthly totals.
- Collection totals are by **bill month** and are net of reversals. A receipt keeps its actual payment date. Advances are recorded separately, and their application reduces the balance without increasing collections. Each month is independent. The owner can edit its payable, paid amount and balance, including a negative credit.
- The regular weekly menu is versioned by its effective date. A date-specific change takes precedence for the selected meal. Historical dates resolve from the schedule and override applicable to that date. Calendar boundaries use Asia/Kolkata.

## Verification

From the workspace root:

```bash
(cd mobile && npm run check)
(cd server && npm run check)
(cd server && TEST_MONGODB_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' npm test)
(cd mobile && npx expo export --platform android)
```

The integration suite requires the local replica set. It creates and cleans up a fresh test database, and starts an API on port 4197. Set `TEST_PORT` if that port is occupied. Running `npm test` without `TEST_MONGODB_URI` runs the domain tests alone.

## Run the website and mobile app

From `mobile`, run `npm run web` for browser development or `npm start` for Expo Go. Both use the live Render API during development. Run `npm run build:web` to export the website to `mobile/dist`. APK builds still use EAS.

## Deploy the website and API together on Render

For the existing pgpos service, push the changes and edit its settings. Clear **Root Directory** so Render can read both folders. Set **Build Command** to `npm run build` and **Start Command** to `npm start`. Keep the existing MongoDB settings and `/health` check. Redeploy the latest commit. Do not create another service for the existing deployment.

Open `https://pgpos.onrender.com/` and test login and a page refresh. The server handles web requests under `/api` and keeps the original API routes for mobile clients. Both `/health` and `/api/health` should return JSON.

### New Render installations

1. Push the repository with `render.yaml` at the root. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint** and connect the repository. The Blueprint uses the free plan, which can delay the first request after inactivity.
2. Enter the existing production `MONGODB_URI` and `MONGODB_DB` when prompted. Use a replica set such as MongoDB Atlas for transactions. Allow the service’s outbound IP ranges in Atlas Network Access. Keep credentials in Render. Leave `VERCEL` unset and let Render supply `PORT`.
3. Open the assigned HTTPS URL with `/health` appended and confirm it returns `{"ok":true}`. Test sign-in with an existing account before switching clients. Do not seed the production database.
4. Rebuild the Android app from `mobile` with `eas build --platform android --profile preview`. The shared API origin is in `mobile/api-origin.json`.
5. Keep Vercel available for older installed builds until users upgrade. Metro forwards development web requests to the shared API origin.
