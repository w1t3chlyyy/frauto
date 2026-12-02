export async function post(url: string, body: any) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  // Если хостинг оборвал запрос по времени, вернётся не JSON — показываем понятную ошибку
  const j = await r.json().catch(() => ({ error: `Сервер ответил ${r.status}. Возможно, не хватило времени — попробуйте ещё раз.` }));
  if (!r.ok) throw new Error(j.error || "Ошибка");
  return j;
}
