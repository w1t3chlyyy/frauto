import { chat } from "@/lib/rusapix";
import { bannerUrl } from "@/lib/banner";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { topic, brief } = await req.json();
  const body = await chat(
    `Тема: ${topic}\n${brief ? "Пожелания: " + brief + "\n" : ""}Напиши статью на 1000–1500 слов на русском в Markdown: подзаголовки ##, списки, примеры. Начни сразу с текста, без фраз вроде «Вот статья».`,
    "Ты опытный автор статей для Хабра и Дзена.");
  return { body, banner: bannerUrl(topic) };
});
