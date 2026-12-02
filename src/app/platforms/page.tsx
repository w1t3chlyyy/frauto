"use client";
import { useEffect, useState } from "react";
import { Check, X, Minus, LogIn, RefreshCw } from "lucide-react";
import { post } from "@/lib/api";
import { PLATFORMS } from "@/lib/platforms";
import Jobs from "@/components/Jobs";

const when = (s?: string) => (s ? new Date(s).toLocaleString("ru-RU") : "—");
const RU: Record<string, string> = { done: "Готово", failed: "Ошибка", pending: "В очереди", running: "В работе" };

export default function Platforms() {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState("");
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const load = () => fetch("/api/platforms", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); setMsg((m) => (m.startsWith("Ошибка") ? "" : m)); }).catch((e) => setMsg("Ошибка: " + e.message));
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, []);
  const task = async (target: string, kind: "login" | "check") => {
    if (submitting[target]) return;
    if (!d?.worker?.online) { setMsg("Воркер не запущен. Перезапустите приложение через npm start или npm run dev."); return; }
    setSubmitting((current) => ({ ...current, [target]: true }));
    try {
      const result = await post("/api/jobs", { target, payload: { kind } });
      setMsg(!result.queued ? "Такая задача уже ожидает или выполняется." : kind === "login" ? "Задача поставлена в очередь. Воркер откроет Chrome: войдите в аккаунт и закройте окно." : "Проверка поставлена в очередь.");
      load();
    }
    catch (e: any) { setMsg("Ошибка: " + e.message); }
    finally { setSubmitting((current) => ({ ...current, [target]: false })); }
  };
  const maxDay = Math.max(1, ...(d?.days || []).map((x: any) => x.done + x.failed));

  return (<>
    <h1>Площадки</h1>
    {d && !d.worker?.online && <p role="alert">Воркер не запущен: вход и проверка не выполняются, пока работает только сайт. Перезапустите приложение через <code>npm start</code> или <code>npm run dev</code>; ожидающие задачи останутся в очереди.</p>}
    <h2 style={{ marginTop: 32, fontSize: 20 }}>Авторизация</h2>
    <p style={{ color: "#9a9a9a" }}>Сеанс каждой площадки копируется в Supabase и восстанавливается при запуске воркера. Проверка входа примерная: смотрит, не просит ли сайт войти.</p>
    <table><thead><tr><th>Площадка</th><th>Вход</th><th>Проверено</th><th>Сеанс сохранён</th><th></th></tr></thead>
      <tbody>{Object.entries(PLATFORMS).map(([k, name]) => {
        const st = d?.status?.[k];
        const loginActive = d?.authJobs?.some((job: any) => job.target === k && job.kind === "login");
        const checkActive = d?.authJobs?.some((job: any) => job.target === k && job.kind === "check");
        return <tr key={k}><td>{name}</td>
          <td>{!st || st.logged_in === null ? <><Minus size={16} aria-label="не проверено" /> не проверено</> : st.logged_in ? <><Check size={16} aria-label="вошли" /> вошли</> : <><X size={16} aria-label="не вошли" /> нужен вход</>}
            {st?.note && <div style={{ color: "#9a9a9a", fontSize: 13 }}>{st.note}</div>}</td>
          <td>{when(st?.checked_at)}</td><td>{when(d?.sessions?.[k])}</td>
          <td style={{ whiteSpace: "nowrap" }}>
            <button style={{ marginTop: 0 }} disabled={!d?.worker?.online || loginActive || submitting[k]} onClick={() => task(k, "login")}><LogIn size={14} /> {loginActive ? "Вход в очереди" : "Войти"}</button>
            <button style={{ marginTop: 0 }} disabled={!d?.worker?.online || checkActive || submitting[k]} onClick={() => task(k, "check")}><RefreshCw size={14} /> {checkActive ? "Проверка в очереди" : "Проверить"}</button></td></tr>;
      })}</tbody></table>
    <button disabled={!d?.worker?.online} onClick={() => Object.keys(PLATFORMS).forEach((k) => task(k, "check"))}><RefreshCw size={16} /> Проверить все</button>
    {msg && <p role="alert">{msg}</p>}

    <h2 style={{ marginTop: 56, fontSize: 20 }}>Статистика публикаций</h2>
    <table><thead><tr><th>Площадка</th><th>Успешно</th><th>Ошибки</th><th>В работе / очереди</th></tr></thead>
      <tbody>{Object.entries(PLATFORMS).map(([k, name]) => <tr key={k}><td>{name}</td><td>{d?.stats?.[k]?.done ?? 0}</td><td>{d?.stats?.[k]?.failed ?? 0}</td><td>{d?.stats?.[k]?.active ?? 0}</td></tr>)}</tbody></table>

    <h3 style={{ marginTop: 40 }}>Последние 14 дней</h3>
    <table><thead><tr><th>День</th><th>Успешно</th><th>Ошибки</th><th style={{ width: "50%" }}></th></tr></thead>
      <tbody>{(d?.days || []).map((x: any) => <tr key={x.day}><td>{x.day}</td><td>{x.done}</td><td>{x.failed}</td>
        <td><div className="bar" style={{ marginTop: 6 }}><div style={{ width: ((x.done + x.failed) / maxDay) * 100 + "%" }} /></div></td></tr>)}</tbody></table>

    <h3 style={{ marginTop: 40 }}>Последние публикации</h3>
    <table><thead><tr><th>Площадка</th><th>Название</th><th>Статус</th><th>Когда</th><th>Детали</th></tr></thead>
      <tbody>{(d?.recent || []).map((r: any) => <tr key={r.id}><td>{PLATFORMS[r.target] || r.target}</td><td>{r.title || "—"}</td><td>{RU[r.status] || r.status}</td><td>{when(r.finished_at || r.created_at)}</td>
        <td>{/^https?:/.test(r.result || "") ? <a href={r.result} target="_blank" rel="noreferrer">Открыть</a> : r.result || ""}</td></tr>)}</tbody></table>
    {d && !d.recent.length && <p style={{ color: "#9a9a9a" }}>Публикаций пока нет.</p>}
    <Jobs />
  </>);
}
