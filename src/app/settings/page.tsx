"use client";
import { useEffect, useState } from "react";
import { Check, X, List } from "lucide-react";

export default function Settings() {
  const [st, setSt] = useState<any[]>([]), [mod, setMod] = useState<any>(null), [msg, setMsg] = useState("");
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then((j) => setSt(j.items || [])).catch(() => {}); }, []);
  const run = async (fn: () => Promise<void>) => { setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } };
  return (<>
    <h1>Настройки</h1>
    <p style={{ color: "#9a9a9a" }}>Ключи хранятся в файле .env.local, а не в браузере. Как их заполнить — в INSTALL.md.</p>
    <table><tbody>{st.map(([n, ok]) => <tr key={n}><td>{n}</td><td>{ok ? <Check size={18} aria-label="задано" /> : <X size={18} aria-label="не задано" />}</td></tr>)}</tbody></table>
    <button onClick={() => run(async () => { const r = await fetch("/api/models"); const j = await r.json(); if (j.error) throw new Error(j.error); setMod(j); })}><List size={16} /> Проверить Rusapix и список моделей</button>
    {mod && <p>Сейчас выбрана модель: <b>{mod.current}</b>. Доступны: {mod.models.join(", ")}</p>}
    {msg && <p role="alert">{msg}</p>}
    <h3 style={{ marginTop: 32 }}>Профили браузера</h3>
    <p>Войти один раз в каждую площадку: <code>npm run login habr</code> или <code>npm run login dzen</code>.</p>
  </>);
}
