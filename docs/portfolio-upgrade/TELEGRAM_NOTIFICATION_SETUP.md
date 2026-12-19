# Telegram Owner Notification Setup

This integration sends outbound contact alerts to one configured private Telegram chat. It does not create a chatbot or receive visitor messages. Do not place bot credentials in client code, screenshots, chat, or committed repository files.

## 1. Create a bot

1. Open Telegram and find the official [@BotFather](https://t.me/BotFather).
2. Send `/newbot`, choose a display name and username, and complete its prompts.
3. BotFather returns a bot token. Treat it like a password; copy it directly to a password manager or the intended secret store. Do not paste it into source files or logs.

Telegram documents `/newbot` and warns that anyone holding the token can control the bot: [BotFather bot setup](https://core.telegram.org/bots/features#botfather).

## 2. Start the private chat and retrieve its chat ID

1. Open the new bot's private `t.me` chat.
2. Send `/start` once.
3. In the local project environment, set `TELEGRAM_BOT_TOKEN` in your local `.env` without committing that file.
4. Run:

   ```sh
   pnpm exec tsx scripts/telegram-get-chat-id.ts
   ```

5. The helper calls Telegram `getUpdates`, selects a private `/start` update, and prints only its numeric chat ID. It does not print update text, names, chat contents, token, or full API response. It omits `offset`, so it does not confirm/consume pending updates.
6. Copy the printed ID securely into `TELEGRAM_CHAT_ID` in the same environment. The helper fails if it finds no matching `/start`, multiple distinct private chats, invalid credentials, or a configured webhook. It never prints Telegram's error body.

Telegram states that `getUpdates` and webhooks are mutually exclusive; `getUpdates` is unavailable while an outgoing webhook is configured. This project does not set a webhook. See [Telegram Bot API: getUpdates](https://core.telegram.org/bots/api#getupdates).

## 3. Configure separate environments

Set these server-only variables:

```dotenv
TELEGRAM_BOT_TOKEN=""
TELEGRAM_CHAT_ID=""
```

Use a dedicated Development bot/token and a Production bot/token so Development tests cannot send messages through the Production bot. The owner's private Telegram account ID can be the same for both bots, but retrieve it from each bot's private `/start` update. Configure the values separately in local Development and Vercel Production environments. Do not use `NEXT_PUBLIC_` prefixes.

Set `NEXT_PUBLIC_SITE_URL` to the canonical website origin in each environment. The notification code builds `/admin/messages` from this configured origin and does not use the incoming request host.

If both Telegram values are absent, contact messages still persist and the notification is marked `FAILED` with a safe configuration code. If only one value is present or either value is malformed, the notification is marked `FAILED` with `TELEGRAM_CONFIGURATION_INCOMPLETE`. No credential value is logged or returned to the visitor.

## 4. Delivery outcomes and retry

Contact submission and its notification outbox row are persisted atomically. Telegram delivery starts after that transaction commits. If Telegram is unavailable, the contact submission remains successful and the public API returns `201`; inspect the notification state in the owner-only Admin Inbox.

Transient provider failures use bounded retry timing and the existing five-attempt limit. Permanent/configuration failures require the owner to check and correct the server-side Telegram and canonical-site configuration, then explicitly confirm a retry in the Admin Inbox. The server checks required configuration is present and correctly formatted, but cannot guarantee Telegram will accept it until a send is attempted.

Timeouts and other ambiguous outcomes become `OUTCOME_UNKNOWN`; the system does not automatically resend them. The owner must acknowledge possible duplicate delivery before retrying. Telegram `sendMessage` has no general idempotency key, so attempt fencing protects database state but cannot guarantee exactly-once external delivery if an old request already reached Telegram.

There is no automatic background worker or cron. Recovery is through the owner-only Admin Inbox; an expired processing lease is resolved when the notification is processed again.

## 5. Verify safely

1. First use the Development bot and Development branch only.
2. Confirm that `.env` contains the Development bot values and the development site URL; do not print the `.env` file.
3. Submit one clearly synthetic message through the Development Contact Form after the migration has been manually generated, reviewed, and applied to Development.
4. Verify that the contact row and exactly one outbox row exist in Development, the public API returned `201`, and the Admin inbox shows the corresponding notification state.
5. Confirm receipt in the Development bot chat. `SENT` means Telegram accepted `sendMessage`; it does not prove that a device displayed the notification.
6. Do not test using the Production bot or Production database during Development verification.

## 6. Rotate an exposed token

If a token is exposed, use @BotFather to revoke/reset that bot token immediately. Replace it in the Development or Production secret store as appropriate, redeploy the affected environment so its server process uses the new value, and remove the exposed token from any place it was copied. Do not reuse an exposed token. Keep the chat ID private as operational configuration as well, even though it cannot authenticate to the Bot API by itself.

## 7. Migration note

`prisma/schema.prisma` declares `ContactNotificationOutbox`, its enums/relations, and an optional unique `ContactMessage.submissionKey` used by the existing form to deduplicate a network retry.

### Development

The owner reports that migration `20261219030548_telegram_notification_outbox` was generated, reviewed, and applied to the Development Neon branch; Development has seven applied migrations and reports its schema is up to date. This is user-verified state supplied for this project workflow; this documentation update did not independently connect to Neon. Do not generate or apply this migration again in Development.

The migration SQL is `prisma/migrations/20261219030548_telegram_notification_outbox/migration.sql`.

### Production

Production migration status has not been verified by this project workflow. Before applying any migration to Production:

1. Independently verify that the Prisma CLI is targeting the intended Production branch and database.
2. Inspect the Production migration history and current schema without changing them.
3. Review the existing migration SQL at the path above against that Production baseline.
4. Obtain explicit approval before applying the migration.

Do not generate a replacement migration or run `migrate dev` against Production. Do not apply migrations as part of Telegram bot setup.
