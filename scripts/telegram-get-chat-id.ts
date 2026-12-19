import "dotenv/config";

type TelegramUpdate = {
  message?: {
    text?: string;
    chat?: { id?: number; type?: string };
  };
};

type TelegramUpdatesResponse = {
  ok?: unknown;
  result?: TelegramUpdate[];
};

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is not configured in the server environment.");
    process.exitCode = 1;
    return;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const body = await response.json().catch(() => null) as TelegramUpdatesResponse | null;
    if (!response.ok || body?.ok !== true || !Array.isArray(body.result)) {
      console.error("Telegram getUpdates failed. Check the bot token and confirm no webhook is configured.");
      process.exitCode = 1;
      return;
    }

    const privateChatIds = new Set<string>();
    for (const update of body.result) {
      const message = update.message;
      const chat = message?.chat;
      if (chat?.type === "private" && typeof chat.id === "number" && Number.isSafeInteger(chat.id)
        && message?.text?.trim().split(/\s+/, 1)[0] === "/start") {
        privateChatIds.add(String(chat.id));
      }
    }

    if (privateChatIds.size !== 1) {
      console.error(privateChatIds.size === 0
        ? "No private /start update found. Open the bot in Telegram and send /start, then try again."
        : "More than one private /start chat was found. Clear or review pending updates securely, then try again.");
      process.exitCode = 1;
      return;
    }

    console.log([...privateChatIds][0]);
  } catch {
    console.error("Telegram getUpdates could not be reached. The token and response were not logged.");
    process.exitCode = 1;
  }
}

void main();
