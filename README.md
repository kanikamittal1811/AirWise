# AirWise — GenAI-Powered Air Quality Assistant

AirWise is a full-stack web application that converts live air-quality, weather, forecast, indoor sensor logs, and household preferences into practical daily clean-air recommendations powered by Google Gemini.

## Architecture

- **Frontend (`/frontend`)**: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, Recharts, Leaflet, Lucide Icons, Firebase Web SDK.
- **Backend (`/backend`)**: Node.js, TypeScript, Express, Zod, Firebase Admin SDK, Google Gemini API (`@google/genai`).
- **Database & Auth**: **Firebase Realtime Database** (sole persistent database) and **Firebase Authentication**.
- **External Providers**:
  - Air Quality: Open-Meteo Air Quality API (+ optional OpenAQ v3 monitoring stations).
  - Weather: Open-Meteo Weather API.
  - Geocoding: Open-Meteo Geocoding API.
  - Routing: OSRM public routing API.

## Local Setup

### 1. Environment Variables

Copy the example env files:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Fill in your **Firebase** project credentials (`FIREBASE_DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON`, and `VITE_FIREBASE_*` keys) and your **Gemini API key** (`GEMINI_API_KEY` on the backend only).

> For local UI/API exploration before connecting a live Firebase project, you may set `DEV_AUTH_BYPASS=true` in `backend/.env` and `VITE_DEV_AUTH_BYPASS=true` in `frontend/.env` (never use in production).

### 2. Firebase Realtime Database Security Rules

Deploy the security rules in `firebase/database.rules.json` to your Firebase project:

```bash
firebase deploy --only database
```

### 3. Install & Run Locally

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000` (health check: `GET /health`)

### 4. Typecheck, Test & Build

```bash
npm run typecheck
npm run test
npm run build
```

## Deployment

- **Frontend (Vercel)**: Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and configure `VITE_API_BASE_URL` and `VITE_FIREBASE_*` environment variables.
- **Backend (Google Cloud Run)**: Build from `backend/`, set `NODE_ENV=production`, `CORS_ORIGIN`, `FIREBASE_DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON`, and `GEMINI_API_KEY` via Cloud Run secrets/env vars.
