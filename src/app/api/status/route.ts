import { h } from "@/lib/handler";
export const GET = h(async () => {
  const e = process.env;
  return { items: [
    ["Supabase", !!(e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SERVICE_KEY)],
    ["Ключ Rusapix", !!e.RUSAPIX_API_KEY],
    ["Токен Telegram-бота", !!e.TELEGRAM_BOT_TOKEN],
    ["Chat ID Telegram", !!e.TELEGRAM_CHAT_ID],
    ["Пароль приложения", !!e.APP_PASSWORD],
  ] };
});
