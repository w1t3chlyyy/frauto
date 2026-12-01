import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import path from "path";
import { chromium } from "playwright";
const urls: Record<string, string> = { habr: "https://habr.com/ru/", dzen: "https://dzen.ru/", youtube: "https://www.youtube.com/", vk: "https://vkvideo.ru/", rutube: "https://rutube.ru/" };
const t = process.argv[2];
if (!urls[t]) { console.log("Используйте: npm run login habr|dzen|youtube|vk|rutube"); process.exit(1); }
(async () => {
  const ctx = await chromium.launchPersistentContext(path.resolve(process.env.BROWSER_PROFILES_DIR || "profiles", t), { headless: false });
  await (ctx.pages()[0] || (await ctx.newPage())).goto(urls[t]);
  console.log("Войдите в аккаунт и закройте окно браузера.");
  await new Promise((r) => ctx.on("close", r));
})();
