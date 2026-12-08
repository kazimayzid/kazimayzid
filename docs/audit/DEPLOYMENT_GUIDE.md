# Deployment and environment

## Local commands

Prerequisites: Node/npm compatible with the Vite version, then install dependencies using the repository lockfile (`npm ci` in a clean setup). Current local `node_modules` is incomplete for building; see `TESTING_QUALITY.md`. Run `npm run dev` for local development, `npm run lint` for ESLint, `npm run build` for production output to `dist`, and `npm run preview` to serve that output locally.

No `.env` references or environment variables were found. No database setup, secrets, API keys, CI/CD workflow, host configuration, deployment scripts, logging/monitoring, backup or recovery plan exists in the inspected tree. Production platform and domain are unknown; project preview URLs in JSX do not prove this portfolio is hosted there.

`index.html` is the Vite app entry. `public/index.html` is a separate static file with a different title and empty body; whether it is intentionally deployed is unknown. Before release, select a hosting provider, configure SPA/static asset behavior as needed, add metadata and verify deployed output.
