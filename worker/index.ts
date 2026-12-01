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

<<<<<<< HEAD
// Статья: открываем редактор, ждём его появления, вставляем текст с форматированием.
// Если редактор не открылся сам, откройте его вручную — воркер подождёт до 3 минут.
// Баннеры по разделам сохраняются в out/<id>/.
const article = (url: string, openers: string[] = []) => async (page: any, _ctx: any, p: any, id: string) => {
  const dir = `out/${id}`; fs.mkdirSync(dir, { recursive: true });
  p.sections.forEach((s: any, i: number) => fs.writeFileSync(`${dir}/banner-${i + 1}.png`, Buffer.from(s.banner.split(",")[1], "base64")));
  const inline = process.env.INLINE_IMAGES === "1"; // пробуем вставить баннеры прямо в текст
  const html = p.sections.map((s: any) => (inline ? `<p><img src="${s.banner}"></p>` : "") + s.html).join("\n");
  fs.writeFileSync(`${dir}/article.html`, html);
  await page.goto(url);
  for (const sel of openers) { try { await page.locator(sel).first().click({ timeout: 3000 }); } catch {} }
  console.log("Жду редактор статьи. Если он не открылся сам, откройте его вручную (Дзен: «+» -> «Статья»).");
  await page.waitForSelector('[contenteditable="true"]', { timeout: 180000 });
  await page.waitForTimeout(2000);
  const eds = page.locator('[contenteditable="true"]');
  const n = await eds.count();
  await soft(async () => {
    const t = page.getByPlaceholder(/заголовок/i).first();
    if (await t.count()) await t.fill(p.title);
    else if (n >= 2) { await eds.first().click(); await page.keyboard.type(p.title); }
  });
  await soft(async () => {
    await eds.last().click();
=======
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
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
    await page.evaluate((h: string) => document.execCommand("insertHTML", false, h), html);
  });
  console.log(`Баннеры по разделам: ${path.resolve(dir)}`);
};

<<<<<<< HEAD
// Видео: открываем форму загрузки, ждём поле выбора файла, подставляем файл, название, описание и обложку.
// Кнопки «Опубликовать» и выбор аудитории («для детей» и т. п.) остаются за вами.
const video = (url: string, openers: string[] = []) => async (page: any, ctx: any, p: any, id: string) => {
  const file = path.resolve("videos", p.file);
  if (!fs.existsSync(file)) throw new Error(`Файл не найден: videos/${p.file} (проверьте имя вместе с расширением)`);
  const img = await png(p.cover, id, ctx);
  const desc = `${p.description}\n\n${(p.hashtags || []).join(" ")}`;
  fs.writeFileSync(`out/${id}.txt`, `${p.title}\n\n${desc}`);
  await page.goto(url);
  for (const sel of openers) { try { await page.locator(sel).first().click({ timeout: 4000 }); } catch {} }
  console.log("Жду форму загрузки. Если она не открылась сама, нажмите «Добавить/Загрузить видео» вручную.");
  await page.waitForSelector("input[type=file]", { state: "attached", timeout: 180000 });
  await soft(() => page.locator("input[type=file]").first().setInputFiles(file));
  await page.waitForTimeout(6000);
  await soft(async () => {
    const t = page.locator("#title-textarea #textbox, [aria-label*='Название' i], [placeholder*='Название' i]").first();
    await t.click(); await t.fill(p.title);
  });
  await soft(async () => {
    const d = page.locator("#description-textarea #textbox, [aria-label*='Описание' i], [placeholder*='Описание' i]").first();
    await d.click(); await d.fill(desc);
  });
  await soft(async () => {
    await page.waitForSelector("#file-loader", { state: "attached", timeout: 30000 });
    await page.locator("#file-loader").setInputFiles(img);
  });
  console.log(`Если какое-то поле не заполнилось, возьмите текст из out/${id}.txt, обложка: ${img}`);
};

const pubs: Record<string, any> = {
  habr: article("https://habr.com/ru/publication/new/", ["text=Написать"]),
  dzen: article("https://dzen.ru/profile/editor/create", ["[aria-label*=\"Создать\" i]", "text=Написать статью", "text=Статья"]),
  youtube: video("https://studio.youtube.com/", ["#create-icon", "text=Добавить видео", "text=Загрузить видео"]),
  vk: video("https://vkvideo.ru/", ["text=Загрузить видео", "text=Создать"]),
  rutube: video("https://studio.rutube.ru/", ["text=Добавить видео", "text=Загрузить видео"]),
};

// Автопубликация: после заполнения формы воркер сам нажимает «Опубликовать».
// Отключить: AUTO_PUBLISH=0 в .env.local (тогда нажимаете сами).
const AUTO = process.env.AUTO_PUBLISH !== "0";
const click = (page: any, sel: string, ms = 15000) => page.locator(sel).first().click({ timeout: ms });
const PUB = ":is(button,a,[role=button]):has-text('Опубликовать')";
const twice = async (page: any) => {
  await click(page, PUB, 30000); await page.waitForTimeout(3000);
  try { await click(page, PUB, 6000); } catch {} // второе подтверждение, если есть
};
const finish: Record<string, (page: any) => Promise<void>> = {
  habr: twice, dzen: twice, vk: twice, rutube: twice,
  youtube: async (page) => {
    try { await click(page, "[name='VIDEO_MADE_FOR_KIDS_NOT_MFK']", 30000); } catch {}
    for (let i = 0; i < 3; i++) await click(page, "#next-button", 120000);
    try { await click(page, "[name='PUBLIC']", 15000); } catch {}
    await click(page, "#done-button", 1800000); // ждёт окончания загрузки
  },
};

async function run(job: any) {
  const ctx = await chromium.launchPersistentContext(path.resolve(P, job.target), { headless: false, channel: "chrome", ignoreDefaultArgs: ["--enable-automation"], args: ["--disable-blink-features=AutomationControlled"] });
  const cur = () => ctx.pages()[ctx.pages().length - 1];
  try {
    await pubs[job.target](ctx.pages()[0] || (await ctx.newPage()), ctx, job.payload, job.id);
    if (AUTO) {
      try {
        await finish[job.target](cur());
        console.log("Нажато «Опубликовать». Закрою окно через 20 секунд.");
        await cur().waitForTimeout(20000); await ctx.close(); return;
      } catch (e) { console.log("Автопубликация не удалась, нажмите «Опубликовать» вручную:", String(e).split("\n")[0]); }
    }
=======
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
  const ctx = await chromium.launchPersistentContext(path.resolve(P, job.target), { headless: false });
  try {
    await pubs[job.target](ctx.pages()[0] || (await ctx.newPage()), ctx, job.payload, job.id);
>>>>>>> 06cd5c75c7fe7bd2483c652c438c1c3c71a5fc93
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
