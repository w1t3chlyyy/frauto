import { chat, parseJson } from "@/lib/rusapix";
import { bannerUrl } from "@/lib/banner";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { topic } = await req.json();
  const m = parseJson(await chat(
    `О чём видео: ${topic}\nВерни только JSON: {"title":"цепляющее название до 80 символов","description":"описание 600–900 символов","hashtags":["#тег1","#тег2"]} — 8 хештегов.`,
    "Ты редактор видеоканала. Отвечай только валидным JSON."));
  return { ...m, cover: bannerUrl(m.title) };
});
