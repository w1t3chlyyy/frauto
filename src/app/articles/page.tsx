"use client";
import { useEffect, useState } from "react";
import { Sparkles, Send, Loader2, Download } from "lucide-react";
import { post } from "@/lib/api";
import Jobs from "@/components/Jobs";

type Sec = { heading: string; html: string; banner: string };

const toPng = (url: string) => new Promise<string>((res, rej) => {
  const i = new Image();
  i.onload = () => { const c = document.createElement("canvas"); c.width = 1280; c.height = 720; c.getContext("2d")!.drawImage(i, 0, 0); res(c.toDataURL("image/png")); };
  i.onerror = () => rej(new Error("Не удалось нарисовать баннер"));
  i.src = url;
});

const css = `.art h2{font-size:22px;margin:8px 0 12px}.art p,.art li{line-height:1.7}.art blockquote{margin:16px 0;padding-left:16px;border-left:2px solid #fff;color:#bdbdbd}.art [contenteditable]{outline:none;padding:4px 0}.art [contenteditable]:focus{background:#0d0d0d}.sec{margin-top:40px}`;

export default function Articles() {
  const [topic, setTopic] = useState(""), [brief, setBrief] = useState(""), [secs, setSecs] = useState<Sec[]>([]);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { const t = new URLSearchParams(location.search).get("t"); if (t) setTopic(t); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  const gen = () => run(async () => {
    const j = await post("/api/article", { topic, brief });
    setSecs(await Promise.all(j.sections.map(async (s: Sec) => ({ ...s, banner: await toPng(s.banner) }))));
  });
  const edit = (i: number, html: string) => setSecs((p) => p.map((s, k) => (k === i ? { ...s, html } : s)));
<<<<<<< HEAD
  const queue = (targets: string[]) => run(async () => {
    for (const target of targets) await post("/api/jobs", { target, payload: { title: topic, sections: secs } });
    setMsg("Задачи добавлены. Воркер на компьютере опубликует статью сам.");
=======
  const queue = (target: string) => run(async () => {
    await post("/api/jobs", { target, payload: { title: topic, sections: secs } });
    setMsg("Задача добавлена. Запустите на компьютере: npm run worker");
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
  });
  return (<>
    <style>{css}</style>
    <h1>Статьи</h1>
    <label htmlFor="t">Тема</label><input id="t" value={topic} onChange={(e) => setTopic(e.target.value)} />
    <label htmlFor="b">Пожелания (необязательно)</label><input id="b" value={brief} onChange={(e) => setBrief(e.target.value)} />
    <button disabled={busy || !topic} onClick={gen}>
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} Создать статью и баннеры
    </button>
    {secs.length > 0 && <p style={{ color: "#9a9a9a", marginTop: 24 }}>Текст можно править прямо здесь: нажмите на абзац и редактируйте. Форматирование сохранится.</p>}
    {secs.map((s, i) => (
      <div className="sec art" key={i}>
        <img src={s.banner} alt={`Баннер: ${s.heading}`} style={{ width: "100%" }} />
        <a href={s.banner} download={`banner-${i + 1}.png`} style={{ display: "inline-flex", gap: 6, alignItems: "center", margin: "8px 0 16px" }}><Download size={14} /> Скачать баннер {i + 1}</a>
        <div contentEditable suppressContentEditableWarning onBlur={(e) => edit(i, e.currentTarget.innerHTML)} dangerouslySetInnerHTML={{ __html: s.html }} />
      </div>
    ))}
    {secs.length > 0 && <>
<<<<<<< HEAD
      <button disabled={busy} onClick={() => queue(["habr", "dzen"])}><Send size={16} /> Опубликовать везде</button>
      <button disabled={busy} onClick={() => queue(["habr"])}>Только Хабр</button>
      <button disabled={busy} onClick={() => queue(["dzen"])}>Только Дзен</button>
=======
      <button disabled={busy} onClick={() => queue("habr")}><Send size={16} /> Опубликовать на Хабре</button>
      <button disabled={busy} onClick={() => queue("dzen")}><Send size={16} /> Опубликовать в Дзене</button>
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
    </>}
    {msg && <p role="alert">{msg}</p>}
    <Jobs />
  </>);
}
