import { chat, parseJson } from "@/lib/rusapix";
import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { name, readme } = await req.json();
  const raw = await chat(
<<<<<<< HEAD
    `README проекта:\n${readme.slice(0, 12000)}\n\nСоставь контент-план из 30 статей на 30 дней (по одной статье в день) для Хабра и Дзена. Темы разные: гайды, разборы, кейсы, сравнения, ошибки новичков. Верни только JSON-массив: [{"day":1,"title":"заголовок статьи","brief":"о чём статья, 1–2 предложения"}]`,
=======
    `README проекта:\n${readme.slice(0, 12000)}\n\nСоставь контент-план из 30 статей на 30 дней (по одной статье в день) для Хабра и Дзена. Обязательно громкие заголовки, для максимального влечения и актива. Темы разные: гайды, разборы, кейсы, сравнения, ошибки новичков. Верни только JSON-массив: [{"day":1,"title":"заголовок статьи","brief":"о чём статья, 1–2 предложения"}]`,
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
    "Ты контент-маркетолог. Отвечай только валидным JSON без пояснений.");
  const items = parseJson(raw).map((i: any) => ({ day: i.day, kind: "article", title: i.title, brief: i.brief }));
  const s = db();
  const { data: p, error } = await s.from("projects").insert({ name, readme }).select().single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await s.from("plan_items").insert(items.map((i: any) => ({ ...i, project_id: p.id })));
  if (e2) throw new Error(e2.message);
  return { items };
});
