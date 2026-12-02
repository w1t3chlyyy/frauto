// Сеансы площадок: хранение в Supabase, вход через обычный Chrome, проверка статуса входа.
import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import fs from "fs"; import os from "os"; import path from "path";
import { spawn } from "child_process";
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

export const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);

// Профили браузера лежат ВНЕ папки проекта, чтобы замена/удаление проекта не сбрасывала вход.
export const PROFILES = path.resolve(process.env.BROWSER_PROFILES_DIR || path.join(os.homedir(), ".autopost", "profiles"));
export const profileDir = (t: string) => path.join(PROFILES, t);

export const SITES: Record<string, { url: string; name: string }> = {
  habr: { url: "https://habr.com/ru/", name: "Хабр" },
  dzen: { url: "https://dzen.ru/", name: "Дзен" },
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Копия cookies и localStorage в таблице sessions
export async function saveState(t: string, ctx: { storageState(): Promise<any> }) {
  const state = await ctx.storageState();
  const hasCookies = state.cookies?.length > 0;
  const hasLocalStorage = state.origins?.some((origin: any) => origin.localStorage?.length > 0);
  if (!hasCookies && !hasLocalStorage) return false;
  const { error } = await db.from("sessions").upsert({ target: t, state, updated_at: new Date().toISOString() });
  if (error) console.log("Не удалось сохранить сеанс в Supabase:", error.message);
  return !error;
}
async function restoreState(t: string, ctx: any) {
  const { data, error } = await db.from("sessions").select("state").eq("target", t).maybeSingle();
  if (error) throw new Error("Не удалось загрузить сеанс из Supabase: " + error.message);
  const state = data?.state;
  if (!state) return false;
  if (state.cookies?.length) {
    const current = await ctx.cookies();
    const missing = state.cookies.filter((saved: any) =>
      !current.some((cookie: any) => cookie.name === saved.name && cookie.domain === saved.domain && cookie.path === saved.path),
    );
    if (missing.length) await ctx.addCookies(missing);
  }
  if (state.origins?.length) {
    await ctx.addInitScript((origins: { origin: string; localStorage: { name: string; value: string }[] }[]) => {
      const saved = origins.find((item) => item.origin === location.origin);
      if (saved) {
        for (const entry of saved.localStorage) {
          if (localStorage.getItem(entry.name) === null) localStorage.setItem(entry.name, entry.value);
        }
      }
    }, state.origins);
  }
  return Boolean(state.cookies?.length || state.origins?.some((origin: any) => origin.localStorage?.length));
}

// Chrome с постоянным профилем; вход восстанавливается из Supabase при каждом запуске
export async function openCtx(t: string, headless = false) {
  fs.mkdirSync(profileDir(t), { recursive: true });
  const ctx = await chromium.launchPersistentContext(profileDir(t), {
    headless, channel: "chrome", ignoreDefaultArgs: ["--enable-automation"], args: ["--disable-blink-features=AutomationControlled"],
  });
  try {
    await restoreState(t, ctx);
    return ctx;
  } catch (error) {
    await ctx.close();
    throw error;
  }
}

function findChrome() {
  const e = process.env;
  const c = process.platform === "win32"
    ? [`${e.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`, `${e["PROGRAMFILES(X86)"]}\\Google\\Chrome\\Application\\chrome.exe`, `${e.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`]
    : process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"];
  return c.find((p) => fs.existsSync(p));
}

// Проверка входа: редирект на страницу входа или заметная кнопка «Войти» = не вошли (эвристика)
export async function checkFlow(t: string) {
  let loggedIn: boolean | null = null, note = "";
  let ctx: any = null;
  try {
    ctx = await openCtx(t, true);
    const page = ctx.pages()[0] || (await ctx.newPage());
    try { await page.goto(SITES[t].url, { waitUntil: "domcontentloaded", timeout: 45000 }); } catch {}
    await page.waitForTimeout(6000);
    if (/accounts\.google\.com|passport\.yandex|id\.vk\.com|\/login|\/auth/i.test(page.url())) { loggedIn = false; note = "Сайт перенаправил на страницу входа"; }
    else {
      const visible = await page.locator(":is(a,button,[role=button]):has-text('Войти')").first().isVisible().catch(() => false);
      loggedIn = visible ? null : true;
      note = visible ? "Есть кнопка «Войти», но по ней нельзя надёжно определить статус сессии" : "Кнопки «Войти» нет";
    }
    if (loggedIn) await saveState(t, ctx);
    else if (loggedIn === false) {
      const { error } = await db.from("sessions").delete().eq("target", t);
      if (error) throw new Error("Не удалось удалить устаревший сеанс: " + error.message);
    }
  } catch (e: any) { loggedIn = null; note = String(e.message).split("\n")[0]; }
  finally { if (ctx) await ctx.close().catch(() => {}); }
  await db.from("platform_status").upsert({ target: t, logged_in: loggedIn, checked_at: new Date().toISOString(), note });
  return { loggedIn, note };
}

// Вход: обычный Chrome (Google не блокирует) + подключение по CDP, чтобы забрать cookies в Supabase.
// Пока окно открыто, сеанс сохраняется каждые 4 секунды. Закройте окно — и запустится проверка.
export async function loginFlow(t: string) {
  const site = SITES[t]; if (!site) throw new Error("Неизвестная площадка: " + t);
  const chrome = findChrome(); if (!chrome) throw new Error("Не найден Google Chrome: https://www.google.com/chrome/");
  fs.mkdirSync(profileDir(t), { recursive: true });
  const port = 9222 + Object.keys(SITES).indexOf(t);
  const proc = spawn(chrome, [`--user-data-dir=${profileDir(t)}`, `--remote-debugging-port=${port}`, "--no-first-run", "--no-default-browser-check", site.url], { stdio: "ignore" });
  let chromeExited = false; proc.on("exit", () => { chromeExited = true; });
  let browser: any = null;
  for (let i = 0; i < 30 && !browser && !chromeExited; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); } catch { await sleep(1000); }
  }
  if (!browser) throw new Error("Не удалось подключиться к Chrome. Закройте все окна Chrome этой площадки и повторите.");
  let disconnected = false;
  browser.on("disconnected", () => { disconnected = true; });
  console.log(`Chrome открыт (${site.name}). Войдите в аккаунт, затем закройте окно — сеанс сохранится.`);
  let saved = false;
  const context = browser.contexts()[0];
  while (!chromeExited && !disconnected && context) {
    try {
      if (context.pages().length === 0) {
        await sleep(1500);
        if (context.pages().length === 0) break;
      }
      if (await saveState(t, context)) saved = true;
    } catch {}
    await sleep(4000);
  }
  try { if (context && (await saveState(t, context))) saved = true; } catch {}
  await browser.close().catch(() => {});
  if (!chromeExited) proc.kill();
  await sleep(1500);
  const r = await checkFlow(t);
  return { saved, ...r };
}
