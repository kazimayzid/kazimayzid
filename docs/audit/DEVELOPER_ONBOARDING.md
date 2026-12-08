# Developer onboarding

## What it does

A browser-rendered portfolio page with profile, skills, project showcase, service descriptions, contact details, theme toggle and scroll animations. It has no backend/API/database.

## Setup and run

1. Install a compatible Node.js/npm version.
2. Run `npm ci` to install exactly from `package-lock.json` (current checkout's installed Rollup optional binary is missing, so build may fail until dependencies are correctly installed).
3. Run `npm run dev`; use `npm run lint`, `npm run build`, and `npm run preview` as needed.
4. No environment configuration or database setup is currently required.

## Making changes

- Page composition/theme: `src/App.jsx`; root mount: `src/main.jsx`.
- Add a section component under `src/components/`, compose it in App, add a matching `id`, and update navbar links.
- Add a backend endpoint: this project has no server; choose and design a backend separately before adding client calls.
- Database models/migrations: none exist. A database change requires introducing backend/data tooling and migration strategy first.
- Add portfolio projects in the `projects` array in `src/components/projects/Projects.jsx`; service cards in `Services.jsx`; skills in `Scroll.jsx`.
- Theme tokens/styles live in `src/index.css`; shared width wrapper is `Container.jsx`.
- Tests: no test runner exists. Lint currently passes; build currently fails for the missing local Rollup native package.

Before release, verify links, contact/resume behavior, keyboard navigation, responsive layout, and production hosting. Do not treat text about MERN projects as evidence this repository includes those systems.
