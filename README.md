# SAHAYA — Pilgrim Assistance Prototype

This repository contains the uploaded SAHAYA React frontend (`src.jsx`), a recreated Express API, local development setup, and deployment configuration.

## Important scope note

Only `src.jsx` was supplied from the Manus project. The original Manus backend, database schema, `src/api.js`, and `style.css` were not supplied, so they could not be extracted or preserved. This package adds a **new demonstration backend** and supporting frontend files based on the API calls and data fields used by the supplied React source. It is a functional prototype, not a byte-for-byte copy of the Manus deployment. The supplied UI labels its locations, facilities, emergency workflow, and operations data as illustrative. Do not use real pilgrim, medical, identity, or emergency information.

## Local run

Requirements: Node.js 20 or newer.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the API in terminal 1:
   ```bash
   npm start
   ```
   API health check: `http://localhost:4000/health`
3. Start the frontend in terminal 2:
   ```bash
   npm run dev
   ```
4. Open the local Vite URL shown in the terminal.

The Vite development server proxies `/api` requests to `localhost:4000`.

## Demo staff accounts

The backend accepts the three demo email addresses already shown in the supplied frontend:

- `admin.demo@gmail.com` — Administrator
- `volunteer.demo@gmail.com` — Volunteer
- `helpdesk.demo@gmail.com` — Help Desk

The default demo password in this prototype is `SahayaDemo@123`. Set `DEMO_PASSWORD` to a new value before deploying. These are demo-only accounts, not real identity verification.

## Deploy backend (Render)

1. Push this repository to GitHub.
2. In Render, create a new **Blueprint** and select this repository. Render reads `render.yaml`.
3. Set `DEMO_PASSWORD` to a new private value.
4. Set `FRONTEND_ORIGIN` to `https://srivalli-commits.github.io` (add your local origin too if needed).
5. Deploy and copy the backend URL, for example `https://YOUR-SAHAYA-API.onrender.com`.
6. Confirm `https://YOUR-SAHAYA-API.onrender.com/health` returns `{"status":"ok"...}`.

The Render disk stores demo data between deploys. The free service may sleep when idle.

## Deploy frontend to GitHub Pages

1. In GitHub, open **Settings → Pages** for repository `sahaya`.
2. Under **Build and deployment**, choose **GitHub Actions**.
3. Open **Settings → Secrets and variables → Actions → New repository secret**.
4. Create a secret named `VITE_API_URL` with the Render backend URL (no trailing slash).
5. Push to the `main` branch. The workflow `.github/workflows/pages.yml` builds and publishes the frontend.
6. Your expected website URL is `https://srivalli-commits.github.io/sahaya/`.

GitHub Pages serves only the static React frontend. It cannot run the Express API; the API must remain deployed separately. The project uses hash-based client routing so direct navigation works on Pages.

## Security and production readiness

This is a hackathon/demo starter, not a production-ready public service. Before any real deployment: replace the demo login with managed authentication, use a production session store, add rate limiting and audit logs, validate all inputs, review privacy/data-retention requirements, add role-management safeguards, configure monitoring/backups, and have crowd-management and emergency procedures approved by qualified local authorities. Never publish real personal or emergency records.
