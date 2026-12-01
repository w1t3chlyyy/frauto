import { chat } from "@/lib/rusapix";
import { sendToBot } from "@/lib/telegram";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { action, topic, text } = await req.json();
  if (action === "send") { await sendToBot(text); return { ok: true }; }
  const post = await chat(
    `Тема поста: ${topic}\nНапиши пост для Telegram до 1500 символов. Оформление: **жирный** для заголовка и акцентов, *курсив*, цитата строкой, начинающейся с "> ", списки строками, начинающимися с "- ". Без хештегов-спама и без эмодзи.`,
    "Ты редактор Telegram-канала.");
  return { text: post };
});
