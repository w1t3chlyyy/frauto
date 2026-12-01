"use client";
import { useEffect, useState } from "react";
import { Check, X, List, Send } from "lucide-react";
import { post } from "@/lib/api";

export default function Settings() {
  const [st, setSt] = useState<any[]>([]), [mod, setMod] = useState<any>(null), [msg, setMsg] = useState("");
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then((j) => setSt(j.items || [])); }, []);
  const run = async (fn: () => Promise<void>) => { setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } };
  return (<>
    <h1>Настройки</h1>
    <p style={{ color: "#6b6b6b" }}>Ключи хранятся в переменных окружения (файл .env.local или Vercel), а не в браузере. Как их заполнить — в INSTALL.md.</p>
    <table><tbody>{st.map(([n, ok]) => <tr key={n}><td>{n}</td><td>{ok ? <Check size={18} aria-label="задано" /> : <X size={18} aria-label="не задано" />}</td></tr>)}</tbody></table>
    <button onClick={() => run(async () => setMod(await (await fetch("/api/models")).json().then((j) => { if (j.error) throw new Error(j.error); return j; })))}><List size={16} /> Проверить Rusapix и список моделей</button>
    <button onClick={() => run(async () => { await post("/api/telegram", { action: "send", text: "**Проверка связи**\n- бот работает" }); setMsg("Тест отправлен боту"); })}><Send size={16} /> Тест Telegram</button>
    {mod && <p>Сейчас выбрана модель: <b>{mod.current}</b>. Доступны: {mod.models.join(", ")}</p>}
    {msg && <p role="alert">{msg}</p>}
    <h3 style={{ marginTop: 32 }}>Профили браузера</h3>
    <p>Войти один раз в каждую площадку: <code>npm run login habr</code>, затем dzen, youtube, vk, rutube.</p>
  </>);
}
