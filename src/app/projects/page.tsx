"use client";
import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";

type Item = { day: number; kind: string; title: string; brief: string };
const kinds: Record<string, string> = { article: "Статья", video: "Видео", telegram: "Telegram" };

export default function Projects() {
  const [name, setName] = useState(""); const [readme, setReadme] = useState("");
  const [items, setItems] = useState<Item[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function run() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/plan", { method: "POST", body: JSON.stringify({ name, readme }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setItems(j.items);
    } catch (e: any) { setErr(e.message || "Не удалось создать план"); }
    setBusy(false);
  }

  return (<>
    <h1>Новый проект</h1>
    <label htmlFor="n">Название</label>
    <input id="n" value={name} onChange={(e) => setName(e.target.value)} />
    <label htmlFor="r">README</label>
    <input type="file" accept=".md,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setReadme(await f.text()); }} />
    <textarea id="r" style={{ marginTop: 8 }} value={readme} onChange={(e) => setReadme(e.target.value)} placeholder="Вставьте текст README или загрузите файл" />
    <button disabled={busy || !name || !readme} onClick={run}>
      {busy ? <Loader2 size={16} className="spin" /> : <Upload size={16} />} Создать план на 30 дней
    </button>
    {err && <p role="alert">{err}</p>}
    {items.length > 0 && <table><thead><tr><th>День</th><th>Тип</th><th>Тема</th><th></th></tr></thead>
      <tbody>{items.map((i) => <tr key={i.day + i.title}><td>{i.day}</td><td>{kinds[i.kind] ?? i.kind}</td><td><b>{i.title}</b><br />{i.brief}</td><td><a href={`/${i.kind === "video" ? "videos" : i.kind === "telegram" ? "telegram" : "articles"}?t=${encodeURIComponent(i.title)}`}>Открыть</a></td></tr>)}</tbody></table>}
  </>);
}
