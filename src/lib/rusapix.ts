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

// Одна повторная попытка при сбое сервера, лимите (429) или пустом ответе
export async function chat(prompt: string, system = "", maxTokens = 8000) {
  const model = await resolveModel();
  const messages = [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }];
  let last = "Пустой ответ модели";
  for (let a = 0; a < 2; a++) {
    const r = await fetch(`${base()}/chat/completions`, {
      method: "POST", headers: head(),
      body: JSON.stringify({ model, temperature: 0.7, max_tokens: maxTokens, messages }),
    });
    if (r.ok) {
      const c = (await r.json()).choices?.[0]?.message?.content;
      if (c) return c as string;
    } else {
      last = `Rusapix ${r.status}: ${(await r.text()).slice(0, 200)}`;
      if (r.status < 500 && r.status !== 429) break;
    }
    await new Promise((s) => setTimeout(s, 1500));
  }
  throw new Error(last);
}

export function parseJson(raw: string) {
  const s = raw.replace(/```(?:json)?/gi, "");
  const m = s.match(/[\[{][\s\S]*[\]}]/);
  if (!m) throw new Error("Модель вернула не JSON, попробуйте ещё раз");
  try { return JSON.parse(m[0]); }
  catch { throw new Error("Модель вернула битый JSON, попробуйте ещё раз"); }
}
