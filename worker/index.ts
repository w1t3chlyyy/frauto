// Локальный воркер: берёт задачи статей из Supabase и заполняет редакторы.
import fs from "fs"; import path from "path";
import { db, openCtx, saveState, loginFlow, checkFlow } from "./session";
import { chat, parseJson } from "../src/lib/rusapix";
import { appendBrandLinksHtml } from "../src/lib/brand";
fs.mkdirSync("out", { recursive: true });

const soft = async (f: () => Promise<any>) => { try { await f(); } catch (e) { console.log("Не удалось заполнить автоматически:", String(e).split("\n")[0]); } };

// Страницы платформ тяжёлые: ждём только domcontentloaded и не роняем задачу при таймауте.
const goto = async (page: any, url: string) => {
  try { await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }); }
  catch { console.log("Страница грузится медленно — продолжаю работать с тем, что уже открылось."); }
};

// ---------- Вставка в редактор статьи ----------
const len = async (ed: any) => (await ed.innerText().catch(() => "")).replace(/\s|\u00a0/g, "").length;
const toEnd = async (page: any, ed: any) => { await ed.focus().catch(() => {}); await page.keyboard.press("ControlOrMeta+End"); };

// Текст с форматированием: execCommand -> синтетический paste (ProseMirror/Хабр) -> false
async function putHtml(page: any, ed: any, html: string): Promise<boolean> {
  const l0 = await len(ed);
  await soft(async () => { await toEnd(page, ed); await page.evaluate((h: string) => document.execCommand("insertHTML", false, h), html); });
  if ((await len(ed)) > l0 + 20) return true;
  await soft(async () => {
    await toEnd(page, ed);
    await page.evaluate((h: string) => {
      const dt = new DataTransfer();
      dt.setData("text/html", h);
      dt.setData("text/plain", h.replace(/<[^>]+>/g, " "));
      document.activeElement?.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, html);
    await page.waitForTimeout(1500);
  });
  return (await len(ed)) > l0 + 20;
}

const IMG_BTN = "[title*='зображ' i], [aria-label*='зображ' i], [title*='артинк' i], [aria-label*='артинк' i], [title*='image' i], [aria-label*='image' i], button:has-text('Изображение')";

// Баннер: 1) вставка файла как из буфера обмена (редактор сам загружает его на сервер площадки),
// 2) запасной путь — кнопка «Изображение» на панели и окно выбора файла.
async function putImage(page: any, ed: any, file: string): Promise<boolean> {
  const imgs = () => page.locator("[contenteditable='true'] img, .ProseMirror img").count();
  const n0 = await imgs();
  const waitNew = async () => { for (let i = 0; i < 20 && (await imgs()) <= n0; i++) await page.waitForTimeout(1000); return (await imgs()) > n0; };
  const b64 = fs.readFileSync(file).toString("base64");
  await soft(async () => {
    await toEnd(page, ed);
    await page.evaluate((b: string) => {
      const bin = atob(b), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([u], "banner.png", { type: "image/png" }));
      (document.activeElement || document.body).dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, b64);
  });
  let ok = await waitNew();
  if (!ok) await soft(async () => {
    await toEnd(page, ed);
    const fc = page.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null);
    await page.locator(IMG_BTN).first().click({ timeout: 3000 });
    const c = await fc; if (c) await c.setFiles(file);
    ok = await waitNew();
  });
  if (ok) { await page.waitForTimeout(4000); await toEnd(page, ed); await page.keyboard.press("Enter"); }
  return ok;
}

// Статья: открываем редактор, вставляем заголовок, затем по разделам: баннер -> текст раздела.
const article = (url: string, openerSteps: string[][] = []) => async (initialPage: any, ctx: any, p: any, id: string) => {
  const rawTitle = String(p?.topic || p?.title || "").replace(/\s+/g, " ").trim();
  const title = rawTitle.length <= 80 ? rawTitle : rawTitle.slice(0, 80).replace(/\s+\S*$/, "").trim();
  if (!title || !Array.isArray(p.sections) || !p.sections.length) throw new Error("В задаче нет заголовка или разделов статьи");
  if (p.sections.some((s: any) => typeof s.html !== "string" || typeof s.banner !== "string" || !s.banner.includes(",")))
    throw new Error("В задаче есть раздел без HTML-текста или баннера");
  p = { ...p, sections: p.sections.map((section: any) => ({ ...section })) };
  const lastSection = p.sections.length - 1;
  p.sections[lastSection].html = appendBrandLinksHtml(p.sections[lastSection].html);
  const dir = `out/${id}`; fs.mkdirSync(dir, { recursive: true });
  p.sections.forEach((s: any, i: number) => fs.writeFileSync(`${dir}/banner-${i + 1}.png`, Buffer.from(s.banner.split(",")[1], "base64")));
  const html = p.sections.map((s: any) => s.html).join("\n");
  fs.writeFileSync(`${dir}/article.html`, html);
  let page = initialPage;
  await goto(page, url);
  const editor = () => page.locator('[contenteditable="true"]');
  if (url.includes("dzen.ru")) {
    await page.waitForTimeout(3000);
    const match = page.url().match(/\/profile\/editor\/id\/([^/?#]+)/);
    if (match) {
      const publicationsUrl = `https://dzen.ru/profile/editor/id/${match[1]}/publications`;
      if (!page.url().includes("/publications")) await goto(page, publicationsUrl);
      await page.waitForTimeout(2000);
    }
  } else if (url.includes("habr.com")) {
    const bodyHint = page.getByText(/Нажмите\s+["']?\/["']?\s+для вызова меню/i).first();
    if (await bodyHint.isVisible().catch(() => false)) await bodyHint.click();
    await page.waitForTimeout(1000);
  }
  for (let stepIndex = 0; stepIndex < openerSteps.length; stepIndex++) {
    const step = openerSteps[stepIndex];
    if (await editor().first().isVisible().catch(() => false)) break;
    if (url.includes("dzen.ru") && stepIndex === 0 &&
      await page.getByText("Написать статью", { exact: true }).first().isVisible().catch(() => false)) continue;
    const before = ctx.pages();
    let clicked = false;
    for (const sel of step) {
      try {
        await page.locator(sel).first().click({ timeout: 2500 });
        clicked = true;
        break;
      } catch {}
    }
    if (!clicked) continue;
    for (let i = 0; i < 10; i++) {
      const popup = ctx.pages().find((candidate: any) => !before.includes(candidate) && !candidate.isClosed());
      if (popup) page = popup;
      if (await editor().first().isVisible().catch(() => false)) break;
      await page.waitForTimeout(400);
    }
    if (await editor().first().isVisible().catch(() => false)) break;
  }
  if (url.includes("dzen.ru") && /\/profile\/editor\/id\//.test(page.url()) && !(await editor().first().isVisible().catch(() => false))) {
    console.log("Дзен создал черновик, но не показал редактор. Перезагружаю его страницу.");
    await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(5000);
  }
  console.log(url.includes("dzen.ru")
    ? "Жду редактор статьи. Дзен: «Публикации» → «Создать» → «Написать статью»."
    : url.includes("habr.com") ? "Жду редактор статьи Хабра." : "Жду редактор статьи.");
  await page.waitForSelector('[contenteditable="true"]', { timeout: 180000 });
  const eds = editor();
  let n = 0;
  for (let i = 0; i < 15 && (n = await eds.count()) < 2; i++) await page.waitForTimeout(2000);
  n = Math.max(n, await eds.count());
  console.log(`Редактор открыт: ${page.url()} (полей contenteditable: ${n})`);
  const hints = await page.evaluate(() => Array.from(document.querySelectorAll('[contenteditable="true"]')).map((e) => e.getAttribute("data-placeholder") || e.getAttribute("aria-label") || e.getAttribute("placeholder") || "(без метки)"));
  console.log("Поля редактора:", hints.join(" | "));
  await page.waitForTimeout(1500);

  // Заголовок
  let titleOk = false;
  const isHabr = url.includes("habr.com");
  const titleCandidates = isHabr ? [
    page.getByRole("textbox", { name: /заголовок/i }).first(),
    page.getByPlaceholder(/^заголовок$/i).first(),
    page.locator('input[placeholder*="заголовок" i], textarea[placeholder*="заголовок" i], [contenteditable="true"][data-placeholder*="заголовок" i], [contenteditable="true"][aria-label*="заголовок" i]').first(),
  ] : [
    page.getByPlaceholder(/заголовок|название/i).first(),
    page.locator('input[name*="title" i], textarea[name*="title" i], input[placeholder*="статьи" i], textarea[placeholder*="статьи" i]').first(),
    page.locator('[contenteditable="true"][data-placeholder*="заголовок" i], [contenteditable="true"][data-placeholder*="название" i], [contenteditable="true"][aria-label*="заголовок" i], [contenteditable="true"][aria-label*="название" i]').first(),
  ];
  if (n >= 2) titleCandidates.push(eds.first());
  for (let i = 0; i < titleCandidates.length; i++) {
    const candidate = titleCandidates[i];
    if (!(await candidate.count()) || !(await candidate.isVisible().catch(() => false)) ||
      !(await candidate.isEditable().catch(() => false))) continue;
    await soft(() => candidate.fill(title));
    for (let attempt = 0; attempt < 5; attempt++) {
      const value = await candidate.inputValue().catch(() => candidate.innerText().catch(() => ""));
      if (value.replace(/\s+/g, " ").trim() === title) { titleOk = true; break; }
      if (attempt < 4) await page.waitForTimeout(100);
    }
    if (!titleOk && isHabr && i < 3) {
      await soft(async () => {
        await candidate.click();
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.insertText(title);
      });
      const value = await candidate.inputValue().catch(() => candidate.innerText().catch(() => ""));
      titleOk = value.replace(/\s+/g, " ").trim() === title;
    }
    if (titleOk) break;
  }
  console.log(titleOk ? "Заголовок вставлен." : `Заголовок НЕ вставился автоматически. Впишите его вручную: ${title}`);

  // Тело: по разделам — баннер, затем текст
  const bodyEd = eds.nth(n >= 2 ? n - 1 : 0);
  await soft(() => bodyEd.click());
  const withImg = process.env.INLINE_IMAGES !== "0";
  let imgOk = 0, textOk = 0;
  for (let i = 0; i < p.sections.length; i++) {
    console.log(`Раздел ${i + 1}/${p.sections.length}: вставляю баннер...`);
    const bannerAdded = withImg && await putImage(page, bodyEd, path.resolve(dir, `banner-${i + 1}.png`));
    if (bannerAdded) imgOk++;
    console.log(`Раздел ${i + 1}/${p.sections.length}: вставляю текст...`);
    const textAdded = await putHtml(page, bodyEd, p.sections[i].html);
    if (textAdded) textOk++;
    console.log(`Раздел ${i + 1}/${p.sections.length}: баннер ${bannerAdded ? "есть" : "нет"}, текст ${textAdded ? "есть" : "нет"}`);
  }
  let bodyOk = textOk === p.sections.length;
  if (!bodyOk) { // запасной путь: обычный текст с клавиатуры
    console.log("HTML не вставился — ввожу статью как обычный текст...");
    const text = html.replace(/<\/(p|h2|li|blockquote)>/gi, "\n\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();
    await soft(async () => { await bodyEd.click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.insertText(text.slice(0, 20000)); });
    bodyOk = (await len(bodyEd)) > 40;
    if (!bodyOk) await soft(async () => { await bodyEd.click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type(text.slice(0, 20000), { delay: 2 }); });
    bodyOk = (await len(bodyEd)) > 40;
  }
  console.log(bodyOk ? "Текст статьи вставлен." : "Текст НЕ вставился — вставьте вручную: out/" + id + "/article.html");
  if (withImg && imgOk !== p.sections.length)
    console.log(`Баннеров в тексте: ${imgOk} из ${p.sections.length}. Файлы сохранены в ${path.resolve(dir)}.`);
  if (!titleOk || !bodyOk || (withImg && imgOk !== p.sections.length)) {
    const missing = [
      !titleOk && "заголовок",
      !bodyOk && `текст (${textOk}/${p.sections.length} разделов)`,
      withImg && imgOk !== p.sections.length && `баннеры (${imgOk}/${p.sections.length})`,
    ].filter(Boolean).join(", ");
    throw new Error(`Не удалось полностью заполнить редактор: ${missing}. Текст и баннеры сохранены в ${path.resolve(dir)}.`);
  }
};

async function chooseAutocomplete(page: any, placeholder: RegExp, query: string, preserveExisting = true) {
  const field = page.getByPlaceholder(placeholder).first();
  if (!(await field.count()) || !(await field.isVisible().catch(() => false)) || !(await field.isEditable().catch(() => false)))
    throw new Error(`Не найдено доступное поле «${placeholder.source}»`);
  const existing = await field.inputValue().catch(() => "");
  if (preserveExisting && existing.trim()) return;
  await field.fill(query, { timeout: 5000 });
  await page.waitForTimeout(500);
  const options = page.locator('[role="listbox"] [role="option"], [role="listbox"] li, [role="option"]');
  for (let i = 0; i < await options.count(); i++) {
    const option = options.nth(i);
    if (await option.isVisible().catch(() => false)) {
      await option.click();
      return;
    }
  }
  throw new Error(`Площадка не показала варианты для поля «${placeholder.source}» после ввода «${query}»`);
}

async function fillHabrPublicationSettings(page: any, payload: any) {
  const settings = payload.settings || {};
  const topic = String(payload.topic || payload.title || "");
  const keywords = Array.isArray(settings.keywords) && settings.keywords.length
    ? settings.keywords.slice(0, 10).map((value: unknown) => String(value).trim()).filter(Boolean)
    : topic.split(/[^\p{L}\p{N}]+/u).filter((word: string) => word.length > 3).slice(0, 8);
  if (!keywords.length && topic) keywords.push(topic.slice(0, 80));
  const audience = String(settings.audience || "IT-специалисты");
  const hubs = Array.isArray(settings.hubs) && settings.hubs.length
    ? settings.hubs.slice(0, 5).map((value: unknown) => String(value).trim()).filter(Boolean)
    : keywords.slice(0, 3);

  const russian = page.getByRole("button", { name: /^русский$/i }).first();
  if (await russian.isVisible().catch(() => false)) await russian.click();
  await chooseAutocomplete(page, /целевую аудиторию/i, audience);
  let selectedHubs = 0;
  for (const hub of hubs) {
    try {
      await chooseAutocomplete(page, /хабы/i, hub, false);
      selectedHubs++;
    } catch (error) {
      console.log("Не удалось выбрать хаб:", String(error).split("\n")[0]);
    }
  }
  if (!selectedHubs) throw new Error("Не удалось выбрать ни одного хаба Хабра");

  const keywordField = page.getByPlaceholder(/ключевые слова/i).first();
  if (!(await keywordField.count()) || !(await keywordField.isVisible().catch(() => false)))
    throw new Error("Не найдено поле «Ключевые слова» Хабра");
  await keywordField.fill(keywords.join(", "));
  const format = page.getByText(String(settings.format || "Кейс"), { exact: true }).first();
  if (!(await format.isVisible().catch(() => false))) throw new Error("Не найден выбранный формат публикации Хабра");
  await format.click();
  const difficulty = page.getByText(String(settings.difficulty || "Начальный"), { exact: true }).first();
  if (!(await difficulty.isVisible().catch(() => false))) throw new Error("Не найден выбранный уровень сложности Хабра");
  await difficulty.click();
  console.log(`Настройки Хабра заполнены: аудитория, ${selectedHubs} хаб(а), ${keywords.length} ключевых слов.`);
}

async function fillDzenPublicationSettings(page: any, payload: any) {
  const labeledTitle = page.getByLabel(/название/i).first();
  const titleField = await labeledTitle.count() && await labeledTitle.isVisible().catch(() => false)
    ? labeledTitle
    : page.getByRole("textbox").first();
  const title = String(payload.topic || payload.title || "");
  if (!(await titleField.isVisible().catch(() => false)) || !(await titleField.isEditable().catch(() => false)))
    throw new Error("Не найдено доступное поле названия в настройках публикации Дзена");
  if (!(await titleField.inputValue().catch(() => "")).trim()) await titleField.fill(title);
  if (!(await titleField.inputValue().catch(() => titleField.innerText().catch(() => ""))).trim())
    throw new Error("Не удалось проверить название в настройках публикации Дзена");
  console.log("Открыты настройки публикации Дзена; обязательный заголовок проверен.");
}

async function watchArticleSettings(ctx: any, target: string, payload: any) {
  while (ctx.pages().some((page: any) => !page.isClosed())) {
    for (const page of ctx.pages()) {
      if (page.isClosed()) continue;
      if (target === "habr" && await page.getByPlaceholder(/целевую аудиторию/i).first().isVisible().catch(() => false)) {
        await fillHabrPublicationSettings(page, payload);
        return;
      }
      if (target === "dzen" &&
        await page.getByText(/кто может комментировать/i).first().isVisible().catch(() => false)) {
        await fillDzenPublicationSettings(page, payload);
        return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const pubs: Record<string, any> = {
  habr: article("https://habr.com/ru/sandbox/new/"),
  dzen: article("https://dzen.ru/profile/editor/create", [
    ["button:has-text(\"Создать\")", "[role=\"button\"]:has-text(\"Создать\")"],
    ["text=Написать статью"],
  ]),
};

type RunResult = { result: string; status: "done" | "manual"; published: boolean };

async function run(job: any): Promise<RunResult> {
  const kind = job.payload?.kind || "publish";
  if (!["habr", "dzen"].includes(job.target))
    throw new Error("Публикации поддерживаются только для Хабра и Дзена");
  if (!["publish", "login", "check"].includes(kind))
    throw new Error("Тип задачи больше не поддерживается");
  if (kind === "login") {
    console.log(`Открываю Chrome для входа: ${job.target}. Войдите и закройте окно.`);
    const r = await loginFlow(job.target);
    return { result: (r.saved ? "Сеанс сохранён в Supabase. " : "Сеанс не сохранён. ") + (r.loggedIn === true ? "Вход подтверждён." : r.loggedIn === false ? "Вход не подтверждён: " + r.note : "Не удалось проверить: " + r.note), status: "done", published: false };
  }
  if (kind === "check") {
    const r = await checkFlow(job.target);
    return { result: r.loggedIn === null ? "Не удалось проверить: " + r.note : (r.loggedIn ? "Вход есть" : "Нужен вход") + ` (${r.note})`, status: "done", published: false };
  }
  const ctx = await openCtx(job.target, false);
  const contextClosed = ctx.waitForEvent("close", { timeout: 0 });
  const settingsWatcher = job.target === "habr" || job.target === "dzen"
    ? watchArticleSettings(ctx, job.target, job.payload).catch((error) => {
      console.log(`Не удалось автоматически заполнить настройки ${job.target}:`, String(error).split("\n")[0]);
    })
    : null;
  const timer = setInterval(() => { saveState(job.target, ctx).catch(() => {}); }, 20000);
  try {
    await pubs[job.target](ctx.pages()[0] || (await ctx.newPage()), ctx, job.payload, job.id);
    await saveState(job.target, ctx).catch(() => {});
    console.log("Редактор заполнен. Проверьте заголовок и текст, опубликуйте вручную и закройте окно Chrome.");
    await contextClosed;
    await settingsWatcher;
    return { result: "Окно закрыто пользователем; публикацию нужно проверить вручную.", status: "manual", published: false };
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    console.log("Автозаполнение остановилось:", message);
    console.log("Окно Chrome оставлено открытым. Исправьте форму или опубликуйте вручную, затем закройте окно.");
    await saveState(job.target, ctx).catch(() => {});
    await contextClosed;
    await settingsWatcher;
    return { result: `Нужно ручное исправление: ${message}. Публикацию проверьте самостоятельно.`, status: "manual", published: false };
  }
  finally { clearInterval(timer); }
}

let busy = false;
const workerId = `${process.pid}-${Math.random().toString(36).slice(2)}`;
let workerLease = "";

async function acquireWorkerLease() {
  const { data: current, error } = await db.from("settings").select("value").eq("key", "worker_lock").maybeSingle();
  if (error) throw new Error("Не удалось проверить блокировку воркера: " + error.message);
  const value = `${workerId}:${Date.now()}`;
  if (!current) {
    const { error: insertError } = await db.from("settings").insert({ key: "worker_lock", value });
    if (insertError?.code === "23505") return false;
    if (insertError) throw new Error("Не удалось запустить блокировку воркера: " + insertError.message);
    workerLease = value;
    return true;
  }
  const currentValue = String(current.value || "");
  const timestamp = Number(currentValue.slice(currentValue.lastIndexOf(":") + 1));
  if (Number.isFinite(timestamp) && Date.now() - timestamp < 30000) return false;
  const { data: claimed, error: claimError } = await db.from("settings")
    .update({ value })
    .eq("key", "worker_lock")
    .eq("value", currentValue)
    .select("value")
    .maybeSingle();
  if (claimError) throw new Error("Не удалось перезапустить блокировку воркера: " + claimError.message);
  if (!claimed) return false;
  workerLease = value;
  return true;
}

async function tick() {
  if (busy) return;
  busy = true;
  try {
    const { data, error } = await db.from("jobs").select("*").eq("status", "pending").order("created_at").limit(1);
    if (error) throw new Error(error.message);
    const job = data?.[0]; if (!job) return;
    const { data: claimed, error: claimError } = await db.from("jobs")
      .update({ status: "running", started_at: new Date().toISOString() })
      .eq("id", job.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (claimError) throw new Error(claimError.message);
    if (!claimed) return;
    try {
      if ((job.kind || job.payload?.kind || "publish") === "publish" && job.title) {
        let duplicateQuery = db.from("jobs")
          .update({ status: "skipped", result: "Такая публикация уже стоит в очереди; повторный запуск пропущен.", finished_at: new Date().toISOString() })
          .eq("target", job.target)
          .eq("status", "pending")
          .neq("id", job.id);
        duplicateQuery = job.payload?.topic
          ? duplicateQuery.eq("payload->>topic", String(job.payload.topic).trim())
          : duplicateQuery.eq("title", job.title);
        const { error: duplicateError } = await duplicateQuery;
        if (duplicateError) throw new Error(duplicateError.message);
      }
      const outcome = await run(job);
      console.log("Задача выполнена.");
      await db.from("jobs").update({ status: outcome.status, result: outcome.result.slice(0, 500), finished_at: new Date().toISOString() }).eq("id", job.id);
      if (outcome.published)
        await db.from("platform_status").upsert({ target: job.target, logged_in: true, checked_at: new Date().toISOString(), note: "Публикация прошла" });
    } catch (e: any) {
      console.log("Задача не удалась:", e.message);
      await db.from("jobs").update({ status: "failed", result: String(e.message).slice(0, 300), finished_at: new Date().toISOString() }).eq("id", job.id);
    }
  } catch (e) { console.log("Ошибка связи с базой:", String(e).split("\n")[0]); }
  finally { busy = false; }
}

// Сигнал «воркер жив» для страницы «Настройки» и продление единственной блокировки.
let heartbeatRunning = false;
const beat = async () => {
  if (heartbeatRunning) return;
  heartbeatRunning = true;
  try {
    if (workerLease) {
      const nextLease = `${workerId}:${Date.now()}`;
      const { data, error } = await db.from("settings").update({ value: nextLease })
        .eq("key", "worker_lock")
        .eq("value", workerLease)
        .select("value")
        .maybeSingle();
      if (error) { console.log("Не удалось продлить блокировку воркера:", error.message); return; }
      if (!data) { console.log("Блокировка воркера потеряна, процесс завершается."); process.exit(1); }
      workerLease = nextLease;
    }
    const { error } = await db.from("settings").upsert({ key: "worker_ping", value: String(Date.now()) });
    if (error) console.log("Не удалось обновить сигнал воркера:", error.message);
  } catch (error) {
    console.log("Ошибка сигнала воркера:", String(error).split("\n")[0]);
  } finally {
    heartbeatRunning = false;
  }
};

let stopping = false;
const stopWorker = async () => {
  if (stopping) return;
  stopping = true;
  if (workerLease) {
    const { error } = await db.from("settings").delete().eq("key", "worker_lock").eq("value", workerLease);
    if (error) console.log("Не удалось снять блокировку воркера:", error.message);
  }
  process.exit(0);
};
process.once("SIGINT", stopWorker);
process.once("SIGTERM", stopWorker);

(async () => {
  const probe = await db.from("jobs").select("kind,title,started_at,finished_at").limit(1);
  const probe2 = await db.from("sessions").select("target").limit(1);
  if (probe.error || probe2.error) {
    console.log("\nВ базе нет новых таблиц/колонок. Выполните в Supabase (SQL Editor) файл supabase/migration_002.sql и перезапустите.\n", (probe.error || probe2.error)!.message);
    process.exit(1);
  }
  if (!(await acquireWorkerLease())) {
    console.log("Другой воркер уже активен. Этот экземпляр не запускается.");
    process.exit(0);
  }
  // Не запускаем автоматически прерванные задачи повторно: это создавало новые окна без участия пользователя.
  const finishedAt = new Date().toISOString();
  const { error: publishRecoveryError } = await db.from("jobs")
    .update({ status: "manual", result: "Воркер перезапустился; задача не запущена повторно. Проверьте публикацию вручную.", finished_at: finishedAt })
    .eq("status", "running")
    .eq("kind", "publish");
  const { error: otherRecoveryError } = await db.from("jobs")
    .update({ status: "failed", result: "Прервано перезапуском", finished_at: finishedAt })
    .eq("status", "running")
    .neq("kind", "publish");
  if (publishRecoveryError || otherRecoveryError) throw new Error((publishRecoveryError || otherRecoveryError)!.message);
  beat(); setInterval(beat, 10000);
  setInterval(tick, 8000);
  console.log(`Воркер запущен (v6: сеансы в Supabase). Профили браузера: ${path.resolve(process.env.BROWSER_PROFILES_DIR || require("os").homedir() + "/.autopost/profiles")}. Ожидаю задачи...`);
})();
