# MANDISETU — Production Deployment, Firebase & Security Guide

## 1. Architecture Overview
- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS v4 + Installable PWA (`/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/icons/*`).
- **Backend API**: Node HTTP server (`server/index.mjs`) locally on port `4000`, and bridged automatically via `api/[...route].mjs` as Vercel Serverless Functions on `/api/*`.
- **Database & Auth**: Firebase Authentication (Email/Password) + Cloud Firestore with strict role-based security rules (`firestore.rules`).

---

## 2. Required Environment Variables

### Frontend Variables (`VITE_*` — safe for browser bundle)
Configure these in `.env.local` (local) and **Vercel Project -> Settings -> Environment Variables**:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_USE_FIREBASE_EMULATOR` = `false` (in production)
- `VITE_MARKET_API_BASE_URL` = *(leave blank when deploying frontend + `/api/*` together on Vercel)*

### Backend-Only Secrets (NEVER prefix with `VITE_`)
Set these ONLY on the backend host / Vercel server environment variables:
- `DATA_GOV_IN_API_KEY`: Open Government Data India (data.gov.in) API key for live AGMARKNET wholesale mandi prices. When absent or rate-limited, MANDISETU transparently displays clearly marked Demo Fallback records.
- `GEMINI_API_KEY`: Google AI Studio Gemini API key for conversational market advice in English, Hindi, and Marathi. When absent, the backend falls back to deterministic verified market-data explanations without inventing prices.
- `GEMINI_MODEL`: Recommended `gemini-2.5-flash`.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: Single-line Firebase Service Account JSON required by `server/services/adminAuthService.mjs` on Vercel to verify Admin Bearer ID tokens and enforce `/api/admin/*` security. *(Alternatively use `GOOGLE_APPLICATION_CREDENTIALS` pointing to a secure local file during self-hosted runs.)*

---

## 3. Firebase Production Setup Steps
1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Register a Web App and copy the config values into your `VITE_FIREBASE_*` variables.
3. Under **Authentication -> Sign-in method**, enable **Email/Password**.
4. Under **Authentication -> Settings -> Authorized domains**, add your Vercel deployment domain (e.g. `your-app.vercel.app`).
5. Under **Firestore Database**, create a database in production mode and deploy `firestore.rules`:
   ```powershell
   npx firebase deploy --only firestore:rules --project <your-firebase-project-id>
   ```
6. Generate a Service Account key (**Project Settings -> Service Accounts -> Generate New Private Key**):
   - NEVER commit this file to Git (`*firebase-adminsdk*.json` and `serviceAccountKey.json` are gitignored).
   - Set its JSON contents as `FIREBASE_SERVICE_ACCOUNT_JSON` in Vercel.
7. Provision your Admin account out-of-band (public Admin self-registration is blocked by UI and `firestore.rules`):
   ```powershell
   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\secure\path\serviceAccountKey.json"
   $env:VITE_FIREBASE_PROJECT_ID="<your-firebase-project-id>"
   node scripts/provision-admin.mjs admin@yourdomain.com "YourStrongPass#2026" "MANDISETU Admin"
   ```

---

## 4. Deploying to Vercel
1. Ensure `.env` and `.env.local` are NOT committed (`git status` should never list them).
2. Connect the repository to **Vercel** (or deploy with `npx vercel --prod`).
3. Vercel automatically uses `vercel.json`:
   - Runs `npm run build` (`tsc -b && vite build`) and outputs `dist/`.
   - Serves `/api/*` via `api/[...route].mjs`.
   - Applies strict security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`) and prevents caching on `/sw.js` and `/api/*`.
4. After deployment:
   - Verify `https://<your-domain>/api/health` returns JSON `{ "ok": true, ... }`.
   - Verify `https://<your-domain>/manifest.webmanifest` and `/icons/icon-192.png` load with HTTP 200.
   - Sign in on the **Admin** tab using your provisioned Admin account to verify backend token enforcement (`/api/admin/overview`).

---

## 5. Local Development & Emulator Testing
```powershell
# Terminal 1: Start Firebase Auth + Firestore Emulators
npx firebase emulators:start --project mandisetu-demo --only auth,firestore

# Terminal 2: Start Backend API Server
node server/index.mjs

# Terminal 3: Start Frontend Dev Server
npm run dev
```
Set `VITE_USE_FIREBASE_EMULATOR=true` in `.env.local` during emulator testing, and switch it to `false` before building against live Firebase if desired.
