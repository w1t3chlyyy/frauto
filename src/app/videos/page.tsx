"use client";
import { useEffect, useState } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { post } from "@/lib/api";
import Jobs from "@/components/Jobs";

export default function Videos() {
  const [file, setFile] = useState(""), [topic, setTopic] = useState("");
  const [m, setM] = useState<any>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { const t = new URLSearchParams(location.search).get("t"); if (t) setTopic(t); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  const queue = (target: string) => run(async () => {
    await post("/api/jobs", { target, payload: { file, title: m.title, description: m.description, hashtags: m.hashtags, cover: m.cover } });
    setMsg("Задача добавлена. Запустите на компьютере: npm run worker");
  });
  return (<>
    <h1>Видео</h1>
    <label htmlFor="f">Имя файла в папке videos на вашем компьютере</label>
    <input id="f" placeholder="video.mp4" value={file} onChange={(e) => setFile(e.target.value)} />
    <label htmlFor="t">О чём видео</label>
    <textarea id="t" style={{ minHeight: 100 }} value={topic} onChange={(e) => setTopic(e.target.value)} />
    <button disabled={busy || !topic || !file} onClick={() => run(async () => setM(await post("/api/video", { topic })))}>
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} Подготовить название, описание и обложку
    </button>
    {m && <>
      <img src={m.cover} alt="Обложка" style={{ width: "100%", marginTop: 24 }} />
      <label htmlFor="n">Название</label><input id="n" value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} />
      <label htmlFor="d">Описание</label><textarea id="d" value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} />
      <label htmlFor="h">Хештеги</label><input id="h" value={m.hashtags.join(" ")} onChange={(e) => setM({ ...m, hashtags: e.target.value.split(/\s+/) })} />
      <button disabled={busy} onClick={() => queue("youtube")}><Send size={16} /> YouTube</button>
      <button disabled={busy} onClick={() => queue("vk")}><Send size={16} /> VK Видео</button>
      <button disabled={busy} onClick={() => queue("rutube")}><Send size={16} /> RuTube</button>
    </>}
    {msg && <p role="alert">{msg}</p>}
    <Jobs />
  </>);
}
