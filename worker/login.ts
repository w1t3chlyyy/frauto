// Открывает ОБЫЧНЫЙ Google Chrome (без автоматизации) с отдельным профилем для площадки.
// Google и другие сервисы не блокируют вход, а сессия сохраняется в папке profiles/<площадка>.
import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import fs from "fs"; import path from "path";
import { spawn } from "child_process";

const urls: Record<string, string> = {
  habr: "https://habr.com/ru/", dzen: "https://dzen.ru/", youtube: "https://studio.youtube.com/",
  vk: "https://vkvideo.ru/", rutube: "https://rutube.ru/",
};
const t = process.argv[2];
if (!urls[t]) { console.log("Используйте: npm run login habr|dzen|youtube|vk|rutube"); process.exit(1); }

const e = process.env;
const candidates = process.platform === "win32"
  ? [`${e.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`, `${e["PROGRAMFILES(X86)"]}\\Google\\Chrome\\Application\\chrome.exe`, `${e.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`]
  : process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
  : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"];
const chrome = candidates.find((p) => fs.existsSync(p));
if (!chrome) { console.log("Не найден Google Chrome. Установите его: https://www.google.com/chrome/"); process.exit(1); }

const dir = path.resolve(e.BROWSER_PROFILES_DIR || "profiles", t);
fs.mkdirSync(dir, { recursive: true });
spawn(chrome, [`--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check", urls[t]], { stdio: "ignore", detached: true }).unref();
console.log("Открылся Chrome. Войдите в аккаунт, затем закройте ВСЕ окна этого Chrome.");
