# MANDISETU — Firebase Authentication & Firestore Setup

## 1. Configure Environment Variables
1. Copy `.env.example` to `.env.local`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. In the [Firebase Console](https://console.firebase.google.com/), create a project and register a Web App.
3. Enable **Authentication -> Sign-in method -> Email/Password**.
4. Create a **Cloud Firestore** database and deploy `firestore.rules`:
   ```powershell
   firebase deploy --only firestore:rules
   ```
5. Fill in `VITE_FIREBASE_*` values in `.env.local` (never commit `.env.local`).

## 2. Provisioning Admin Accounts (No Public Admin Registration)
Public `/auth` registration is restricted by UI and `firestore.rules` to `farmer`, `buyer`, and `fpo`.
To provision an Admin account securely:
1. Install `firebase-admin` in a secure admin environment (or temporarily): `npm install -D firebase-admin`
2. Set `GOOGLE_APPLICATION_CREDENTIALS` to your Firebase Service Account JSON (never commit this file).
3. Run:
   ```powershell
   node scripts/provision-admin.mjs admin@mandisetu.in "StrongPass#2026" "Meera Nair"
   ```
4. Sign in on the **Admin** tab of `/auth`.

## 3. Running with Local Firebase Emulators (Testing)
Set `VITE_USE_FIREBASE_EMULATOR=true` in `.env.local` and start the Auth + Firestore emulators on ports `9099` and `8080` (`firebase.json`).
