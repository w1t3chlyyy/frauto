"use client";
<<<<<<< HEAD
import { useEffect, useState } from "react";
import { Upload, Loader2, Trash2 } from "lucide-react";

type Item = { day: number; title: string; brief: string };
type Project = { id: string; name: string; created_at: string; plan_items: Item[] };

export default function Projects() {
  const [list, setList] = useState<Project[]>([]), [sel, setSel] = useState(""), [loading, setLoading] = useState(true);
  const [name, setName] = useState(""), [readme, setReadme] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");

  const load = async (pickNewest = false) => {
    const r = await fetch("/api/projects", { cache: "no-store" }); const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    const l: Project[] = j.projects || []; setList(l);
    setSel((c) => (pickNewest || !l.find((p) => p.id === c) ? l[0]?.id || "" : c));
  };
  useEffect(() => { load().catch((e) => setErr(e.message)).finally(() => setLoading(false)); }, []);

  async function create() {
=======
import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";

type Item = { day: number; kind: string; title: string; brief: string };
const kinds: Record<string, string> = { article: "Статья", video: "Видео", telegram: "Telegram" };

export default function Projects() {
  const [name, setName] = useState(""); const [readme, setReadme] = useState("");
  const [items, setItems] = useState<Item[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function run() {
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/plan", { method: "POST", body: JSON.stringify({ name, readme }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
<<<<<<< HEAD
      setName(""); setReadme(""); await load(true);
    } catch (e: any) { setErr(e.message || "Не удалось создать план"); }
    setBusy(false);
  }
  async function del(id: string) {
    if (!confirm("Удалить проект и его план?")) return;
    await fetch("/api/projects?id=" + id, { method: "DELETE" }); await load();
  }

  const p = list.find((x) => x.id === sel);
  const items = p ? [...p.plan_items].sort((a, b) => a.day - b.day) : [];

  return (<>
    <h1>Проекты</h1>
    {loading && <p style={{ color: "#9a9a9a" }}>Загрузка...</p>}
    {list.length > 0 && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 24 }}>
      {list.map((x) => (
        <button key={x.id} onClick={() => setSel(x.id)} style={{ marginTop: 0, background: x.id === sel ? "#fff" : "#000", color: x.id === sel ? "#000" : "#fff", border: "1px solid #fff" }}>{x.name}</button>
      ))}
    </div>}
    {p && <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 32 }}>
        <h2>План: {p.name}</h2>
        <button onClick={() => del(p.id)} style={{ marginTop: 0, background: "#000", color: "#fff", border: "1px solid #fff" }}><Trash2 size={16} /> Удалить</button>
      </div>
      <table><thead><tr><th>День</th><th>Статья</th><th></th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.day + i.title}><td>{i.day}</td><td><b>{i.title}</b><br />{i.brief}</td>
          <td><a href={`/articles?t=${encodeURIComponent(i.title)}`}>Открыть</a></td></tr>)}</tbody></table>
    </>}

    <h2 style={{ marginTop: 56 }}>Новый проект</h2>
=======
      setItems(j.items);
    } catch (e: any) { setErr(e.message || "Не удалось создать план"); }
    setBusy(false);
  }

  return (<>
    <h1>Новый проект</h1>
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
    <label htmlFor="n">Название</label>
    <input id="n" value={name} onChange={(e) => setName(e.target.value)} />
    <label htmlFor="r">README</label>
    <input type="file" accept=".md,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setReadme(await f.text()); }} />
    <textarea id="r" style={{ marginTop: 8 }} value={readme} onChange={(e) => setReadme(e.target.value)} placeholder="Вставьте текст README или загрузите файл" />
<<<<<<< HEAD
    <button disabled={busy || !name || !readme} onClick={create}>
      {busy ? <Loader2 size={16} className="spin" /> : <Upload size={16} />} Создать план на 30 дней
    </button>
    {busy && <p style={{ color: "#9a9a9a" }}>Составляю план, это занимает до минуты. Страницу не закрывайте.</p>}
    {err && <p role="alert">{err}</p>}
=======
    <button disabled={busy || !name || !readme} onClick={run}>
      {busy ? <Loader2 size={16} className="spin" /> : <Upload size={16} />} Создать план на 30 дней
    </button>
    {err && <p role="alert">{err}</p>}
    {items.length > 0 && <table><thead><tr><th>День</th><th>Тип</th><th>Тема</th><th></th></tr></thead>
      <tbody>{items.map((i) => <tr key={i.day + i.title}><td>{i.day}</td><td>{kinds[i.kind] ?? i.kind}</td><td><b>{i.title}</b><br />{i.brief}</td><td><a href={`/${i.kind === "video" ? "videos" : i.kind === "telegram" ? "telegram" : "articles"}?t=${encodeURIComponent(i.title)}`}>Открыть</a></td></tr>)}</tbody></table>}
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
  </>);
}
