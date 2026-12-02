// Локальный воркер: берёт задачи из Supabase, открывает браузер, заполняет форму.
// Кнопку «Опубликовать» вы нажимаете сами — так безопаснее (капчи, модерация, смена вёрстки).
import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import fs from "fs"; import path from "path";
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
const P = process.env.BROWSER_PROFILES_DIR || "profiles";
fs.mkdirSync("out", { recursive: true }); fs.mkdirSync("videos", { recursive: true });

const soft = async (f: () => Promise<any>) => { try { await f(); } catch (e) { console.log("Не удалось заполнить автоматически:", String(e).split("\n")[0]); } };

async function png(dataUrl: string, id: string, ctx: any) {
  const svg = decodeURIComponent(dataUrl.split(",")[1]);
  const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1280, height: 720 });
  await pg.setContent(`<body style="margin:0">${svg}</body>`);
  const f = path.resolve("out", id + ".png"); await pg.screenshot({ path: f }); await pg.close(); return f;
}

// Статья: вставляем текст с настоящим форматированием (заголовки, жирный, курсив, цитаты).
// Баннеры по разделам сохраняются в out/<id>/ — загрузите каждый в нужное место статьи.
const article = (url: string) => async (page: any, _ctx: any, p: any, id: string) => {
  const dir = `out/${id}`; fs.mkdirSync(dir, { recursive: true });
  p.sections.forEach((s: any, i: number) => fs.writeFileSync(`${dir}/banner-${i + 1}.png`, Buffer.from(s.banner.split(",")[1], "base64")));
  const html = p.sections.map((s: any) => s.html).join("\n");
  fs.writeFileSync(`${dir}/article.html`, html);
  await page.goto(url);
  await soft(() => page.getByPlaceholder(/заголовок/i).first().fill(p.title));
  await soft(async () => {
    await page.locator('[contenteditable="true"]').last().click();
    await page.evaluate((h: string) => document.execCommand("insertHTML", false, h), html);
  });
  console.log(`Баннеры по разделам: ${path.resolve(dir)}`);
};

const video = (url: string) => async (page: any, ctx: any, p: any, id: string) => {
  const img = await png(p.cover, id, ctx);
  fs.writeFileSync(`out/${id}.txt`, `${p.title}\n\n${p.description}\n\n${(p.hashtags || []).join(" ")}`);
  await page.goto(url);
  await soft(() => page.locator("input[type=file]").first().setInputFiles(path.resolve("videos", p.file)));
  console.log(`Название и описание: out/${id}.txt\nОбложка: ${img}`);
};

const pubs: Record<string, any> = {
  habr: article("https://habr.com/ru/sandbox/add/"),
  dzen: article("https://dzen.ru/profile/editor/create"),
  youtube: video("https://www.youtube.com/upload"),
  vk: video("https://vkvideo.ru/"),
  rutube: video("https://studio.rutube.ru/"),
};

async function run(job: any) {
  const ctx = await chromium.launchPersistentContext(path.resolve(P, job.target), { headless: false, channel: "chrome", ignoreDefaultArgs: ["--enable-automation"], args: ["--disable-blink-features=AutomationControlled"] });
  try {
    await pubs[job.target](ctx.pages()[0] || (await ctx.newPage()), ctx, job.payload, job.id);
    console.log("Проверьте форму, нажмите «Опубликовать» и закройте окно.");
    await new Promise((r) => ctx.on("close", r));
  } catch (e) { await ctx.close().catch(() => {}); throw e; }
}

let busy = false;
async function tick() {
  if (busy) return;
  const { data } = await db.from("jobs").select("*").eq("status", "pending").order("created_at").limit(1);
  const job = data?.[0]; if (!job) return;
  busy = true;
  await db.from("jobs").update({ status: "running" }).eq("id", job.id);
  try { await run(job); await db.from("jobs").update({ status: "done" }).eq("id", job.id); }
  catch (e: any) { await db.from("jobs").update({ status: "failed", result: String(e.message).slice(0, 300) }).eq("id", job.id); }
  busy = false;
}
setInterval(tick, 8000); console.log("Воркер запущен. Ожидаю задачи...");
