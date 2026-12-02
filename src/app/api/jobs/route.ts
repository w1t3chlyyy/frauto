import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const dynamic = "force-dynamic";

export const GET = h(async () => {
  const s = db();
  const fields = "id,target,status,result,title,kind,created_at";
  const [unpublished, published] = await Promise.all([
    s.from("jobs").select(fields).in("target", ["habr", "dzen"]).in("status", ["pending", "running", "failed", "manual", "skipped"]).order("created_at", { ascending: false }).limit(500),
    s.from("jobs").select(fields).in("target", ["habr", "dzen"]).eq("status", "done").order("created_at", { ascending: false }).limit(10),
  ]);
  if (unpublished.error || published.error) throw new Error((unpublished.error || published.error)!.message);
  return {
    jobs: [...(unpublished.data || []), ...(published.data || [])]
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
  };
});
export const POST = h(async (req) => {
  const { target, payload } = await req.json();
  const kind = payload?.kind || "publish";
  if (!["habr", "dzen"].includes(target)) throw new Error("Поддерживаются только статьи для Хабра и Дзена");
  if (!["publish", "login", "check"].includes(kind)) throw new Error("Неподдерживаемый тип задачи");
  const title = payload?.title || (kind === "login" ? "Вход в аккаунт" : kind === "check" ? "Проверка входа" : null);
  const s = db();
  if (kind === "login" || kind === "check") {
    const { data: active, error: lookupError } = await s.from("jobs")
      .select("id,status")
      .eq("target", target)
      .eq("kind", kind)
      .in("status", ["pending", "running"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (active) return { ok: true, queued: false, job: active };
  } else if (kind === "publish" && title) {
    let activeQuery = s.from("jobs")
      .select("id,status")
      .eq("target", target)
      .eq("kind", kind)
      .in("status", ["pending", "running"]);
    const topic = String(payload?.topic || "").trim();
    activeQuery = topic ? activeQuery.eq("payload->>topic", topic) : activeQuery.eq("title", title);
    const { data: active, error: lookupError } = await activeQuery
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (active) return { ok: true, queued: false, job: active };
  }
  const { data, error } = await s.from("jobs").insert({ target, payload, kind, title }).select("id,status").single();
  if (error) throw new Error(error.message);
  return { ok: true, queued: true, job: data };
});
// Восстановить сохранённую неопубликованную задачу
export const PATCH = h(async (req) => {
  const { id } = await req.json();
  const s = db();
  const { data: job, error: loadError } = await s.from("jobs")
    .select("id,target,title,kind,status,payload")
    .eq("id", id)
    .maybeSingle();
  if (loadError) throw new Error(loadError.message);
  if (!job) throw new Error("Задача не найдена");
  if (!["habr", "dzen"].includes(job.target)) throw new Error("Видео- и Telegram-публикации больше не поддерживаются");
  if (!["failed", "manual", "skipped"].includes(job.status)) return { ok: true, queued: false };
  if ((job.kind || "publish") === "publish") {
    let activeQuery = s.from("jobs").select("id,status")
      .eq("target", job.target)
      .eq("kind", "publish")
      .in("status", ["pending", "running"])
      .neq("id", id);
    const topic = String(job.payload?.topic || "").trim();
    activeQuery = topic ? activeQuery.eq("payload->>topic", topic) : activeQuery.eq("title", job.title);
    const { data: active, error: activeError } = await activeQuery.limit(1).maybeSingle();
    if (activeError) throw new Error(activeError.message);
    if (active) return { ok: true, queued: false, job: active };
  }
  const topic = String(job.payload?.topic || "").trim();
  const payload = topic ? { ...job.payload, title: topic } : job.payload;
  const { data: updated, error } = await s.from("jobs")
    .update({ status: "pending", title: topic || job.title, payload, result: null, started_at: null, finished_at: null })
    .eq("id", id)
    .in("status", ["failed", "manual", "skipped"])
    .select("id,status")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { ok: true, queued: Boolean(updated), job: updated };
});
