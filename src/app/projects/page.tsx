"use client";
import { useEffect, useState } from "react";
import { Upload, Loader2, Trash2 } from "lucide-react";
import { post } from "@/lib/api";
import { useDraftState } from "@/lib/draft";

type Item = { day: number; title: string; brief: string };
type Project = { id: string; name: string; created_at: string; plan_items: Item[] };

export default function Projects() {
  const [list, setList] = useState<Project[]>([]), [sel, setSel, selReady, selError] = useDraftState("projects-selected", ""), [loading, setLoading] = useState(true);
  const [form, setForm, formReady, formError] = useDraftState("projects-form", { name: "", readme: "" });
  const { name, readme } = form;
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");

  const load = async (pickNewest = false) => {
    const r = await fetch("/api/projects", { cache: "no-store" });
    const j = await r.json().catch(() => ({ error: `Сервер ответил ${r.status}` }));
    if (!r.ok) throw new Error(j.error);
    const l: Project[] = j.projects || []; setList(l);
    setSel((c) => (pickNewest || !l.find((p) => p.id === c) ? l[0]?.id || "" : c));
  };
  useEffect(() => {
    if (!selReady) return;
    load().catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, [selReady]);

  async function create() {
    setBusy(true); setErr("");
    try {
      await post("/api/plan", { name, readme });
      setForm({ name: "", readme: "" }); await load(true);
    } catch (e: any) { setErr(e.message || "Не удалось создать план"); }
    setBusy(false);
  }
  async function del(id: string) {
    if (!confirm("Удалить проект и его план?")) return;
    try { await fetch("/api/projects?id=" + id, { method: "DELETE" }); await load(); }
    catch (e: any) { setErr(e.message); }
  }

  const p = list.find((x) => x.id === sel);
  const items = p ? [...p.plan_items].sort((a, b) => a.day - b.day) : [];
  const q = (i: Item) => `t=${encodeURIComponent(i.title)}&b=${encodeURIComponent(i.brief || "")}`;

  return (<>
    <h1>Проекты</h1>
    {(selError || formError) && <p role="alert">Черновик не сохранён: {selError || formError}</p>}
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
          <td style={{ whiteSpace: "nowrap" }}>
            <a href={`/articles?${q(i)}&auto=1`}>Создать и открыть редакторы</a><br />
            <a href={`/articles?${q(i)}`}>Открыть</a>
          </td></tr>)}</tbody></table>
    </>}

    <h2 style={{ marginTop: 56 }}>Новый проект</h2>
    <label htmlFor="n">Название</label>
    <input id="n" value={name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} />
    <label htmlFor="r">README</label>
    <input type="file" accept=".md,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const readme = await f.text(); setForm((v) => ({ ...v, readme })); } }} />
    <textarea id="r" style={{ marginTop: 8 }} value={readme} onChange={(e) => setForm((v) => ({ ...v, readme: e.target.value }))} placeholder="Вставьте текст README или загрузите файл" />
    <button disabled={busy || !name || !readme} onClick={create}>
      {busy ? <Loader2 size={16} className="spin" /> : <Upload size={16} />} Создать план на 30 дней
    </button>
    {busy && <p style={{ color: "#9a9a9a" }}>Составляю план, это занимает до минуты. Страницу не закрывайте.</p>}
    {err && <p role="alert">{err}</p>}
  </>);
}
