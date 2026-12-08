# Project overview

## Identity and purpose

Repository/package name: `mayzid` (`package.json`). The running product is a React single-page personal portfolio for Kazi Mayzid, presenting a developer profile, skills, services, selected projects and contact details. The intended audience is prospective clients, employers and collaborators. This purpose is evidenced by `src/App.jsx` and the page sections, not by README (which remains the Vite template).

## Architecture

Vite serves and bundles a browser-only React app. `src/main.jsx` mounts `App` under `StrictMode`; `App` composes the fixed navigation and sections, initializes AOS, sets a theme class and stores theme preference in `localStorage` (`src/App.jsx:15-53`). There is no app router, server/API, persistence layer, or authentication flow. Section navigation uses `react-scroll`; most page content is hard-coded in components.

```mermaid
flowchart TD
  HTML[index.html root] --> Main[src/main.jsx]
  Main --> App[src/App.jsx]
  App --> Nav[Navbar]
  App --> Banner[Banner]
  App --> About[About]
  App --> Skills[Skills marquee]
  App --> Projects[Projects + OGL canvas]
  App --> Services[Services]
  App --> Contact[Contact fields]
  App --> Footer[Footer/contact details]
  App --> Theme[localStorage + html.dark]
```

## Journeys and current state

Visitors can navigate to sections, toggle theme, read portfolio content, follow project/social links, and view contact information. Contact fields and prominent “Contact Me”/“Download Resume” buttons are visual only in the inspected code: no submit handler, destination or resume asset is wired. Project links are present but external destinations are unverified.

Development status is an early, presentational portfolio with a coherent section layout and interactive theme, scroll effects, marquee and particle canvas. Important interactions are incomplete; repository tests and CI/deployment manifests were not found. Hosting platform and production environment are unknown.
