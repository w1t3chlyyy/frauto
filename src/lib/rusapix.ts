const base = () => (process.env.RUSAPIX_BASE_URL || "https://rusapix.ru/v1").replace(/\/$/, "");
const head = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${process.env.RUSAPIX_API_KEY}` });

export async function models(): Promise<string[]> {
  const r = await fetch(`${base()}/models`, { headers: head() });
  if (!r.ok) throw new Error(`Rusapix ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).data.map((m: any) => m.id);
}

let cached = "";
// Если RUSAPIX_MODEL не задан, равен auto или не найден в списке Rusapix — ищем DeepSeek V4.1 Flash сами
export async function resolveModel(): Promise<string> {
  if (cached) return cached;
  const list = await models();
  const want = (process.env.RUSAPIX_MODEL || "").trim();
  if (want && list.includes(want)) return (cached = want);
  const f = list.find((id) => /v?4[.\-_]?1.*flash/i.test(id)) || list.find((id) => /deepseek.*flash/i.test(id));
  if (!f) throw new Error("Не нашёл DeepSeek Flash. Впишите точный id в RUSAPIX_MODEL. Доступны: " + list.join(", "));
  return (cached = f);
}

export async function chat(prompt: string, system = "") {
  const r = await fetch(`${base()}/chat/completions`, {
    method: "POST", headers: head(),
    body: JSON.stringify({ model: await resolveModel(), temperature: 0.7, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] }),
  });
  if (!r.ok) throw new Error(`Rusapix ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).choices[0].message.content as string;
}

export function parseJson(raw: string) {
  const m = raw.match(/[\[{][\s\S]*[\]}]/);
  if (!m) throw new Error("Модель вернула не JSON, попробуйте ещё раз");
  return JSON.parse(m[0]);
}
