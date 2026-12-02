// npm run login habr|dzen — то же, что кнопка «Войти» на странице «Площадки».
import { loginFlow, SITES } from "./session";
const t = process.argv[2];
if (!SITES[t]) { console.log("Используйте: npm run login habr|dzen"); process.exit(1); }
loginFlow(t)
  .then((r) => { console.log(r.saved ? "Сеанс сохранён в Supabase." : "Сеанс не сохранён.", r.loggedIn === true ? "Вход подтверждён." : "Вход не подтверждён: " + r.note); process.exit(0); })
  .catch((e) => { console.log(e.message); process.exit(1); });
