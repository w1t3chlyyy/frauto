// Одна команда запускает сайт и воркер вместе и открывает браузер.
import { spawn, ChildProcess } from "child_process";
import path from "path";

const procs: ChildProcess[] = [];
const start = (cmd: string, args: string[]) => {
  const p = spawn(cmd, args, { stdio: "inherit" });
  p.on("error", (error) => { console.error(`Не удалось запустить "${cmd} ${args.join(" ")}":`, error.message); });
  p.on("exit", (code) => { if (code) { console.log(`Процесс "${cmd} ${args.join(" ")}" завершился с кодом ${code}`); } });
  procs.push(p); return p;
};
const stop = () => { for (const p of procs) { try { p.kill(); } catch {} } process.exit(0); };
process.on("SIGINT", stop); process.on("SIGTERM", stop);

const next = path.resolve("node_modules/next/dist/bin/next");
const tsx = path.resolve("node_modules/tsx/dist/cli.mjs");
start(process.execPath, [next, "dev"]);
start(process.execPath, [tsx, "worker/index.ts"]);

setTimeout(() => {
  const url = "http://localhost:3000";
  const open = process.platform === "win32" ? `start "" ${url}` : process.platform === "darwin" ? `open ${url}` : `xdg-open ${url}`;
  spawn(open, { shell: true, stdio: "ignore" });
}, 6000);
console.log("Запускаю сайт и воркер. Закройте это окно, чтобы остановить всё.");
