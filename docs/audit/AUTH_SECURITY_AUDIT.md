# Authentication and security audit

## Authentication and authorization

No signup, login, logout, OAuth, sessions, password flows, roles, permissions, protected routes or admin/staff/customer modules exist in this codebase. Authorization audit is therefore not applicable.

## Findings

- **Low: external links need consistent safe link behavior.** Navbar/footer social anchors set `target="_blank"` and `rel="noopener noreferrer"`; project links do not set either (`Projects.jsx:100-104`). If opened in a new tab in future, add the rel protection.
- **Low: contact UI is not a functional transmission channel.** Inputs are not inside a form and no submit handler exists (`ContactMe.jsx:20-63`); user expectation may be that sending works, but no data is sent by current code.
- **Low: accessibility affects secure/clear interaction.** Contact labels use `for` rather than JSX `htmlFor`; controls lack required/name semantics. Mobile menu and back-to-top use non-button elements, reducing keyboard operation.
- **Informational: theme is stored in localStorage.** Only the non-sensitive value `light`/`dark` is written (`App.jsx:16-29`). No secrets or customer data were found in source inspection.
- **Informational: remote Google Fonts dependency.** CSS imports Google Fonts (`index.css:1`), which creates a third-party browser request and availability/privacy dependency.

No server input surface, file upload, cookies, CSRF or SQL access exists in the inspected app. This is a static source review, not penetration testing; runtime CSP, HTTPS, hosting headers, dependency vulnerabilities and deployment behavior cannot be assessed because deployment config/host are absent.
