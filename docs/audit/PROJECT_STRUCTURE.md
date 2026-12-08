# Project structure

- `index.html`: Vite document shell and React mount point.
- `public/`: static favicon and an apparently unused second `index.html`.
- `src/main.jsx`: root mount and global CSS import.
- `src/App.jsx`, `src/App.css`: page composition/state; App.css is empty.
- `src/index.css`: Tailwind import, design tokens, dark theme, gradient and animation styles.
- `src/components/`: page sections in one-component-per-directory pattern: `navbar`, `banner`, `about`, `scroll` (skills marquee), `projects`, `services`, `contactMe`, `footer`, `backToTop`, `container`.
- `src/ui/Particles.jsx`: custom OGL/WebGL animation.
- `src/assets/`: images and technology logos; several logos have no imports in the app (e.g. Redux, React Native, Node/Express are present as assets, while some are used in the skills strip).
- Root config: `package.json`, `package-lock.json`, `vite.config.js`, `eslint.config.js`, `.gitignore`.

No route directory, server, database schema/migrations, tests, hooks/context folders, CI workflow, deployment config or environment example was found in the inspected project tree. Project descriptions and service data are embedded directly in components, not centralized. `src/components/footer/footer.jsx` uses lowercase `footer.jsx`; naming differs from the PascalCase component convention. `public/index.html` appears to be stale/unused in a standard Vite layout; verify before removal.

Working-tree note: `git status --short` showed existing modifications to `package.json`, lockfile, `public/index.html`, and numerous source files before documentation creation. Their provenance is unknown; audit conclusions describe the currently checked-out contents.
