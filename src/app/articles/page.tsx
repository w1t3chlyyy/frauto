"use client";
import { useEffect, useState } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { post } from "@/lib/api";
import Jobs from "@/components/Jobs";

export default function Articles() {
  const [topic, setTopic] = useState(""), [brief, setBrief] = useState(""), [body, setBody] = useState(""), [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { const t = new URLSearchParams(location.search).get("t"); if (t) setTopic(t); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  const queue = (target: string) => run(async () => {
    await post("/api/jobs", { target, payload: { title: topic, body, banner } });
    setMsg("Задача добавлена. Запустите на компьютере: npm run worker");
  });
  return (<>
    <h1>Статьи</h1>
    <label htmlFor="t">Тема</label><input id="t" value={topic} onChange={(e) => setTopic(e.target.value)} />
    <label htmlFor="b">Пожелания (необязательно)</label><input id="b" value={brief} onChange={(e) => setBrief(e.target.value)} />
    <button disabled={busy || !topic} onClick={() => run(async () => { const j = await post("/api/article", { topic, brief }); setBody(j.body); setBanner(j.banner); })}>
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} Создать статью и баннер
    </button>
    {banner && <img src={banner} alt="Баннер статьи" style={{ width: "100%", marginTop: 24 }} />}
    {body && <>
      <label htmlFor="x">Текст</label>
      <textarea id="x" style={{ minHeight: 360 }} value={body} onChange={(e) => setBody(e.target.value)} />
      <button disabled={busy} onClick={() => queue("habr")}><Send size={16} /> Опубликовать на Хабре</button>
      <button disabled={busy} onClick={() => queue("dzen")}><Send size={16} /> Опубликовать в Дзене</button>
    </>}
    {msg && <p role="alert">{msg}</p>}
    <Jobs />
  </>);
}
