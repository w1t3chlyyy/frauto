import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
import { PLATFORMS } from "@/lib/platforms";
export const dynamic = "force-dynamic";

export const GET = h(async () => {
  const s = db();
  const jobsPage = (from: number, to: number) => s.from("jobs")
    .select("id,target,status,title,result,created_at,finished_at")
    .eq("kind", "publish")
    .in("target", Object.keys(PLATFORMS))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  const [a, b, c, w, activeAuth] = await Promise.all([
    s.from("platform_status").select("target,logged_in,checked_at,note"),
    s.from("sessions").select("target,updated_at"), // сами cookies наружу не отдаём
    jobsPage(0, 499),
    s.from("settings").select("value").eq("key", "worker_ping").maybeSingle(),
    s.from("jobs").select("target,kind,status").in("kind", ["login", "check"]).in("status", ["pending", "running"]).limit(100),
  ]);
  const err = a.error || b.error || c.error || w.error || activeAuth.error;
  if (err) throw new Error(err.message + " — выполнили supabase/migration_002.sql?");
  const jobs = c.data || [];
  for (let offset = jobs.length; jobs.length > 0 && jobs.length % 500 === 0; offset += 500) {
    const { data, error } = await jobsPage(offset, offset + 499);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    jobs.push(...data);
  }
  const status: Record<string, any> = {}; (a.data || []).forEach((x) => (status[x.target] = x));
  const sessions: Record<string, string> = {}; (b.data || []).forEach((x) => (sessions[x.target] = x.updated_at));
  const workerPing = Number(w.data?.value || 0);
  const worker = { online: workerPing > 0 && Date.now() - workerPing < 30000 };
  const authJobs = activeAuth.data || [];
  const stats: Record<string, { done: number; failed: number; active: number }> = {};
  Object.keys(PLATFORMS).forEach((k) => (stats[k] = { done: 0, failed: 0, active: 0 }));
  jobs.forEach((j) => { const t = stats[j.target]; if (!t) return; if (j.status === "done") t.done++; else if (j.status === "failed") t.failed++; else t.active++; });
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10);
    const of = jobs.filter((j) => (j.finished_at || j.created_at || "").slice(0, 10) === day);
    return { day, done: of.filter((j) => j.status === "done").length, failed: of.filter((j) => j.status === "failed").length };
  });
  return { status, sessions, worker, authJobs, stats, days, recent: jobs.slice(0, 30) };
});
