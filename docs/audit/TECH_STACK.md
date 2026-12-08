# Technology stack

Versions below are manifest ranges (`package.json`), not verified installed/runtime resolutions. Lockfile is npm lockfile v3.

| Category | Technology | Version | Purpose/current usage |
|---|---|---:|---|
| Language | JavaScript (ES modules, JSX) | ECMAScript latest parser | App/components; no TypeScript source/config |
| Runtime | Node.js | observed 22.21.1 during build | Tooling runtime; browser executes app |
| UI | React / React DOM | ^19.1.1 | Component rendering |
| Dev/build | Vite, React plugin | ^7.1.2 / ^5.0.0 | Dev server and build; plugin provides JSX transform |
| CSS | Tailwind CSS, Vite integration | ^4.1.13 | utility styles and theme tokens in `src/index.css` |
| Scroll navigation | react-scroll | ^1.9.3 | in-page navbar links |
| Animation | AOS | ^2.3.4 | scroll reveal, initialized in App |
| Animation | react-simple-typewriter | ^5.0.1 | banner text |
| Marquee | react-fast-marquee | ^1.6.5 | skills strip |
| WebGL | OGL | ^1.0.11 | custom particle canvas (`src/ui/Particles.jsx`) |
| Icons | lucide-react | ^0.544.0 | navigation, project and footer icons |
| Lint | ESLint, @eslint/js | ^9.33.0 | JS/JSX linting |
| Lint plugins | react-hooks, react-refresh, globals | ^5.2.0 / ^0.4.20 / ^16.3.0 | hook/refresh rules and browser globals |
| React type packages | @types/react, @types/react-dom | ^19.1.10 / ^19.1.7 | declared dev dependencies; no TS source |

Declared but no direct source imports found: `flowbite`, `framer-motion`, `gsap`. Redux, Bootstrap and Next.js appear as portfolio skill/project labels or image assets, not app dependencies. No backend framework, ORM, database, auth, form library, validation library, test framework, email service, file storage, monitoring or deployment provider is configured. Google Fonts are imported remotely in `src/index.css:1`.
