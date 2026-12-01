"use client";
import { useEffect, useState } from "react";
const names: Record<string, string> = { pending: "В очереди", running: "Окно открыто, ждёт вас", done: "Готово", failed: "Ошибка" };
export default function Jobs() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    const l = () => fetch("/api/jobs").then((r) => r.json()).then((j) => setRows(j.jobs || [])).catch(() => {});
    l(); const i = setInterval(l, 5000); return () => clearInterval(i);
  }, []);
  if (!rows.length) return null;
  return (<><h3 style={{ marginTop: 40 }}>Очередь публикаций</h3>
    <table><thead><tr><th>Площадка</th><th>Статус</th><th>Детали</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{r.target}</td><td>{names[r.status] || r.status}</td><td>{r.result || ""}</td></tr>)}</tbody></table></>);
}
