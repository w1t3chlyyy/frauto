import { db } from "@/lib/supabase";
import { h } from "@/lib/handler";
export const dynamic = "force-dynamic";

export const GET = h(async () => {
  const { data } = await db().from("jobs").select("id,target,status,result").order("created_at", { ascending: false }).limit(10);
  return { jobs: data };
});
export const POST = h(async (req) => {
  const { target, payload } = await req.json();
  const { error } = await db().from("jobs").insert({ target, payload });
  if (error) throw new Error(error.message);
  return { ok: true };
});
