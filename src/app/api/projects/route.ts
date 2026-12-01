import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const dynamic = "force-dynamic";

export const GET = h(async () => {
  const { data, error } = await db().from("projects")
    .select("id,name,created_at,plan_items(day,title,brief)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return { projects: data };
});

export const DELETE = h(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new Error("Не указан проект");
  const { error } = await db().from("projects").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true };
});
