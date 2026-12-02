import { h } from "@/lib/handler";
import { db } from "@/lib/supabase";
export const dynamic = "force-dynamic";

export const GET = h(async () => {
  const e = process.env;
  let worker = false;
  try {
    const { data } = await db().from("settings").select("value").eq("key", "worker_ping").maybeSingle();
    worker = !!data && Date.now() - Number(data.value) < 30000;
  } catch {}
  return { items: [
    ["Supabase", !!(e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SERVICE_KEY)],
    ["Ключ Rusapix", !!e.RUSAPIX_API_KEY],
    ["Пароль приложения", !!e.APP_PASSWORD],
    ["Воркер публикации", worker],
  ] };
});
