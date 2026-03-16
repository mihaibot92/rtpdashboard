export class TelegramNotifier {
  constructor(config) {
    this.enabled = Boolean(config.enableTelegram && config.telegramBotToken && config.telegramChatId);
    this.token = config.telegramBotToken;
    this.chatId = config.telegramChatId;
  }

  async send(text) {
    if (!this.enabled) return { ok: false, skipped: true, sent: false };
    const res = await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: this.chatId, text })
    });
    if (!res.ok) throw new Error(`Telegram send failed: ${res.status}`);
    return res.json();
  }
}
