"use client";
import { useEffect, useState } from "react";
import { PLATFORMS } from "@/lib/platforms";
const names: Record<string, string> = { pending: "В очереди", running: "В работе (окно открыто)", manual: "Проверьте вручную", skipped: "Пропущен (дубликат)", done: "Готово", failed: "Ошибка" };
export default function Jobs() {
  const [rows, setRows] = useState<any[]>([]);
  const [notice, setNotice] = useState("");
  const l = () => fetch("/api/jobs").then((r) => r.json()).then((j) => setRows(j.jobs || [])).catch(() => {});
  useEffect(() => { l(); const i = setInterval(l, 5000); return () => clearInterval(i); }, []);
  const retry = async (id: string) => {
    const response = await fetch("/api/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const result = await response.json();
    setNotice(!response.ok ? result.error || "Не удалось восстановить задачу." : result.queued === false ? "Такая публикация уже стоит в очереди." : "Сохранённая публикация возвращена в очередь.");
    l();
  };
  if (!rows.length) return null;
  return (<><h3 style={{ marginTop: 40 }}>Очередь</h3>{notice && <p role="status">{notice}</p>}
    <table><thead><tr><th>Площадка</th><th>Задача</th><th>Статус</th><th>Детали</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{PLATFORMS[r.target] || r.target}</td><td>{r.title || ""}</td><td>{names[r.status] || r.status}</td>
        <td>{/^https?:/.test(r.result || "") ? <a href={r.result} target="_blank" rel="noreferrer">Открыть</a> : r.result || ""}
          {["failed", "manual", "skipped"].includes(r.status) && <> <a href="#" onClick={(e) => { e.preventDefault(); retry(r.id); }}>Восстановить и повторить</a></>}</td></tr>)}</tbody></table></>);
}
