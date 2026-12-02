import { chat, parseJson } from "@/lib/rusapix";
import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const maxDuration = 60;

export const POST = h(async (req) => {
  const { name, readme } = await req.json();
  const raw = await chat(
    `README проекта:\n${String(readme).slice(0, 12000)}\n\nСоставь контент-план из 30 статей на 30 дней (по одной статье в день) для Хабра и Дзена. Темы разные: гайды, разборы, кейсы, сравнения, ошибки новичков. Верни только JSON-массив: [{"day":1,"title":"заголовок статьи","brief":"о чём статья, 1–2 предложения"}]`,
    "Ты контент-маркетолог. Отвечай только валидным JSON без пояснений.");
  let arr = parseJson(raw);
  if (!Array.isArray(arr)) arr = Object.values(arr).find(Array.isArray) || [];
  const items = arr.filter((i: any) => i && i.title).map((i: any, k: number) => ({
    day: Number(i.day) || k + 1, kind: "article", title: String(i.title).slice(0, 300), brief: String(i.brief || ""),
  }));
  if (!items.length) throw new Error("Модель не вернула план, попробуйте ещё раз");
  const s = db();
  const { data: p, error } = await s.from("projects").insert({ name, readme }).select().single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await s.from("plan_items").insert(items.map((i: any) => ({ ...i, project_id: p.id })));
  if (e2) { await s.from("projects").delete().eq("id", p.id); throw new Error(e2.message); }
  return { items };
});
