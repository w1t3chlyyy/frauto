export const FRACS_SITE_URL = "https://fracs.pro";
export const FRACS_TELEGRAM_URL = "https://t.me/FracsPars";

export function appendBrandLinks(text: string) {
  const links: string[] = [];
  if (!/https?:\/\/(?:www\.)?fracs\.pro(?:[/?#]|\s|$)/i.test(text))
    links.push(`Сайт: ${FRACS_SITE_URL}`);
  if (!/https?:\/\/t\.me\/FracsPars(?:[/?#]|\s|$)/i.test(text))
    links.push(`Telegram: @FracsPars (${FRACS_TELEGRAM_URL})`);
  if (!links.length) return text;
  return `${text.trim()}${text.trim() ? "\n\n" : ""}${links.join("\n")}`;
}

export function appendBrandLinksHtml(html: string) {
  const links: string[] = [];
  if (!/<a\b[^>]*href\s*=\s*["']https?:\/\/(?:www\.)?fracs\.pro(?:[/?#]|["'])/i.test(html))
    links.push(`<a href="${FRACS_SITE_URL}">fracs.pro</a>`);
  if (!/<a\b[^>]*href\s*=\s*["']https?:\/\/t\.me\/FracsPars(?:[/?#]|["'])/i.test(html))
    links.push(`<a href="${FRACS_TELEGRAM_URL}">@FracsPars</a>`);
  if (!links.length) return html;
  return `${html.trim()}<p>${links.join(" · ")}</p>`;
}
