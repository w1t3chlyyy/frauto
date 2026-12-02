const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Markdown-подобный текст -> HTML Telegram: жирный, курсив, цитаты, маркеры •
export function toTelegramHtml(md: string) {
  return md.split("\n").map((raw) => {
    let l = esc(raw);
    const quote = l.startsWith("&gt; ");
    if (quote) l = l.slice(5);
    l = l.replace(/^\s*[-*]\s+/, "• ")
         .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
         .replace(/(?<![*\w])[*_](.+?)[*_](?!\w)/g, "<i>$1</i>");
    return quote ? `<blockquote>${l}</blockquote>` : l;
  }).join("\n");
}

// Отправляет ТОЛЬКО в личный чат с ботом, не в канал.
export async function sendToBot(md: string) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: toTelegramHtml(md), parse_mode: "HTML", disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error(await r.text());
}
