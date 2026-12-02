"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Send, Loader2, Download, Zap } from "lucide-react";
import { post } from "@/lib/api";
import { useDraftState } from "@/lib/draft";
import Jobs from "@/components/Jobs";

type Sec = { heading: string; html: string; banner: string };
type ArticleSettings = { audience: string; hubs: string[]; keywords: string[]; format: string; difficulty: string };

const toPng = (url: string) => new Promise<string>((res, rej) => {
  const i = new Image();
  i.onload = () => { const c = document.createElement("canvas"); c.width = 1280; c.height = 720; c.getContext("2d")!.drawImage(i, 0, 0); res(c.toDataURL("image/png")); };
  i.onerror = () => rej(new Error("Не удалось нарисовать баннер"));
  i.src = url;
});

const css = `.art h2{font-size:22px;margin:8px 0 12px}.art p,.art li{line-height:1.7}.art blockquote{margin:16px 0;padding-left:16px;border-left:2px solid #fff;color:#bdbdbd}.art [contenteditable]{outline:none;padding:4px 0}.art [contenteditable]:focus{background:#0d0d0d}.sec{margin-top:40px}`;

export default function Articles() {
  const [topic, setTopic, topicReady, topicError] = useDraftState("articles-topic", "");
  const [brief, setBrief, briefReady, briefError] = useDraftState("articles-brief", "");
  const [secs, setSecs, secsReady, secsError] = useDraftState<Sec[]>("articles-sections", []);
  const [articleSettings, setArticleSettings, settingsReady, settingsError] = useDraftState<ArticleSettings | null>("articles-publish-settings", null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const started = useRef(false); // в dev-режиме React запускает эффект дважды — не ставим задачи в очередь два раза

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } setBusy(false); };
  const compactTitle = (value: string) => {
    const text = value.replace(/\s+/g, " ").trim();
    return text.length <= 80 ? text : text.slice(0, 80).replace(/\s+\S*$/, "").trim();
  };
  const build = async (t: string, b: string): Promise<{ sections: Sec[]; settings: ArticleSettings }> => {
    const j = await post("/api/article", { topic: t, brief: b });
    if (!Array.isArray(j.sections) || !j.settings) throw new Error("Сервер не вернул текст статьи и настройки публикации");
    const sections = await Promise.all(j.sections.map(async (s: Sec) => ({ ...s, banner: await toPng(s.banner) })));
    return { sections, settings: j.settings as ArticleSettings };
  };
  const enqueue = async (t: string, s: Sec[], targets: string[], sourceTopic: string, settings: ArticleSettings | null) => {
    let queued = 0, alreadyActive = 0;
    for (const target of targets) {
      const result = await post("/api/jobs", { target, payload: { title: t, topic: sourceTopic, sections: s, settings } });
      if (result.queued === false) alreadyActive++;
      else queued++;
    }
    return { queued, alreadyActive };
  };
  const auto = (t: string, b: string) => run(async () => {
    setMsg("Пишу статью и рисую баннеры...");
    const title = compactTitle(t);
    const built = await build(title, b);
    setTopic(title);
    setSecs(built.sections);
    setArticleSettings(built.settings);
    const result = await enqueue(title, built.sections, ["habr", "dzen"], title, built.settings);
    setMsg(result.alreadyActive
      ? `Новых задач: ${result.queued}; уже активных для этой статьи: ${result.alreadyActive}.`
      : "Статья поставлена в очередь. Воркер заполнит редакторы и оставит окна открытыми для проверки и публикации.");
  });

  useEffect(() => {
    if (!topicReady || !briefReady || !secsReady || !settingsReady) return;
    if (started.current) return; started.current = true;
    const q = new URLSearchParams(location.search);
    const t = q.get("t") || "", b = q.get("b") || "";
    if (t) setTopic(t); if (b) setBrief(b);
    if (q.get("auto") === "1" && t) auto(t, b);
  }, [topicReady, briefReady, secsReady, settingsReady]);

  const gen = () => run(async () => {
    const title = compactTitle(topic);
    setTopic(title);
    const built = await build(title, brief);
    setSecs(built.sections);
    setArticleSettings(built.settings);
  });
  const edit = (i: number, html: string) => setSecs((p) => p.map((s, k) => (k === i ? { ...s, html } : s)));
  const queue = (targets: string[]) => run(async () => {
    const title = compactTitle(topic);
    setTopic(title);
    const result = await enqueue(title, secs, targets, title, articleSettings);
    setMsg(result.alreadyActive
      ? `Новых задач: ${result.queued}; уже активных для этой статьи: ${result.alreadyActive}.`
      : "Задачи добавлены. Воркер заполнит редакторы и оставит окна открытыми для проверки и публикации.");
  });

  return (<>
    <style>{css}</style>
    <h1>Статьи</h1>
    {(topicError || briefError || secsError || settingsError) && <p role="alert">Черновик не сохранён: {topicError || briefError || secsError || settingsError}</p>}
    <label htmlFor="t">Тема статьи и заголовок публикации (до 80 символов)</label>
    <input id="t" maxLength={80} value={topic} onChange={(e) => setTopic(e.target.value)} />
    <label htmlFor="b">Пожелания (необязательно)</label><input id="b" value={brief} onChange={(e) => setBrief(e.target.value)} />
    <button disabled={busy || !topic} onClick={gen}>
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} Создать статью и баннеры
    </button>
    <button disabled={busy || !topic} onClick={() => auto(topic, brief)}><Zap size={16} /> Создать и открыть редакторы
    </button>
    {msg && <p role="alert">{msg}</p>}
    {secs.length > 0 && <p style={{ color: "#9a9a9a", marginTop: 24 }}>Текст можно править прямо здесь: нажмите на абзац и редактируйте. Форматирование сохранится.</p>}
    {secs.map((s, i) => (
      <div className="sec art" key={i}>
        <img src={s.banner} alt={`Баннер: ${s.heading}`} style={{ width: "100%" }} />
        <a href={s.banner} download={`banner-${i + 1}.png`} style={{ display: "inline-flex", gap: 6, alignItems: "center", margin: "8px 0 16px" }}><Download size={14} /> Скачать баннер {i + 1}</a>
        <div contentEditable suppressContentEditableWarning onBlur={(e) => edit(i, e.currentTarget.innerHTML)} dangerouslySetInnerHTML={{ __html: s.html }} />
      </div>
    ))}
    {secs.length > 0 && <>
      <button disabled={busy || !topic.trim() || !settingsReady} onClick={() => queue(["habr", "dzen"])}><Send size={16} /> Открыть редакторы везде</button>
      <button disabled={busy || !topic.trim() || !settingsReady} onClick={() => queue(["habr"])}>Только Хабр</button>
      <button disabled={busy || !topic.trim()} onClick={() => queue(["dzen"])}>Только Дзен</button>
    </>}
    <Jobs />
  </>);
}
