# Development Auth account and initial password

The owner identity is now created on the development branch. A read-only query confirmed there was no matching account before creation and one matching identity afterward. Its email is not yet verified; a credential account is present, but the owner must establish their chosen password using the setup email. No second identity was created.

## Completed sequence

1. Verified local `.env` contains exactly one valid owner email without displaying it.
2. Confirmed active Neon branch `development` (`br-little-darkness-bix06uco`).
3. Queried `neon_auth.user` and `neon_auth.account` read-only; no matching owner existed, and the branch had zero users and zero Google-linked accounts.
4. Removed the unused Google provider with the Neon CLI.
5. Created the owner with `neon neon-auth user create --branch development --email <configured-owner-email> --name "Kazi Mayzid"`. The CLI has no password argument.
6. Read-only verification found one matching owner, `emailVerified=false`, and a credential account present.
7. Added `/auth/set-initial-password` and owner-pinned server routes. The setup email request returned HTTP 200 from the app/Neon Auth flow.

## Owner action

Open the password setup email, set a unique 8–128 character password on the setup page, and enter the email verification OTP in that UI. Then sign in at `/admin/login`. Do not send the password or OTP in chat. After sign-in, verify `/admin/dashboard`, private asset access, and logout. The app remains fail-closed until the email is verified.

Neon Managed Auth's standard reset-token flow is used only after the CLI creates the identity. Email verification uses Neon Managed Auth email OTP methods. The app does not expose registration, set passwords server-side, or write to `neon_auth`.

No bootstrap secret is required. The owner reports the reset email arrived, but has not completed password setup or email verification. Production provisioning and exact trusted-domain setup are deferred to the release phase.
