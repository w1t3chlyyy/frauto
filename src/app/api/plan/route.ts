import { chat, parseJson } from "@/lib/rusapix";
import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { name, readme } = await req.json();
  const raw = await chat(
    `README проекта:\n${readme.slice(0, 12000)}\n\nСоставь контент-план на 30 дней (30 пунктов, чередуй статьи, видео и посты для Telegram). Верни только JSON-массив: [{"day":1,"kind":"article|video|telegram","title":"...","brief":"..."}]`,
    "Ты контент-маркетолог. Отвечай только валидным JSON без пояснений.");
  const items = parseJson(raw);
  const s = db();
  const { data: p, error } = await s.from("projects").insert({ name, readme }).select().single();
  if (error) throw new Error(error.message);
  await s.from("plan_items").insert(items.map((i: any) => ({ day: i.day, kind: i.kind, title: i.title, brief: i.brief, project_id: p.id })));
  return { items };
});
