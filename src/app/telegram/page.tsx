"use client";
import { useEffect, useState } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { post } from "@/lib/api";

export default function Telegram() {
  const [topic, setTopic] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { const t = new URLSearchParams(location.search).get("t"); if (t) setTopic(t); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  return (<>
    <h1>Telegram</h1>
    <p style={{ color: "#6b6b6b" }}>Пост придёт в чат с вашим ботом. В канал ничего не публикуется — добавьте премиум-эмодзи и перешлите сами.</p>
    <label htmlFor="t">Тема поста</label><input id="t" value={topic} onChange={(e) => setTopic(e.target.value)} />
    <button disabled={busy || !topic} onClick={() => run(async () => setText((await post("/api/telegram", { action: "generate", topic })).text))}>
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} Написать пост
    </button>
    {text && <>
      <label htmlFor="p">Текст (**жирный**, *курсив*, «{">"} » цитата, «- » пункт)</label>
      <textarea id="p" value={text} onChange={(e) => setText(e.target.value)} />
      <button disabled={busy} onClick={() => run(async () => { await post("/api/telegram", { action: "send", text }); setMsg("Отправлено боту"); })}><Send size={16} /> Отправить боту</button>
    </>}
    {msg && <p role="alert">{msg}</p>}
  </>);
}
