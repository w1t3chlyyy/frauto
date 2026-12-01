import { chat } from "@/lib/rusapix";
import { bannerUrl } from "@/lib/banner";
import { h } from "@/lib/handler";
export const maxDuration = 60;

// Страховка: если модель всё же написала Markdown, превращаем его в настоящее форматирование
const clean = (s: string) =>
  s.replace(/```[a-z]*\n?|```/g, "")
   .replace(/^#{1,6}\s+(.+)$/gm, "<h2>$1</h2>")
   .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
   .replace(/(?<![*\w])\*(.+?)\*(?![*\w])/g, "<em>$1</em>")
   .replace(/<\/?(html|body|h1)[^>]*>/gi, "")
   .trim();

export const POST = h(async (req) => {
  const { topic, brief } = await req.json();
  const raw = await chat(
    `Тема статьи: ${topic}\n${brief ? "Пожелания: " + brief + "\n" : ""}` +
    `Напиши статью на 1200–1800 слов на русском языке.\n` +
    `Формат ответа — только HTML-теги: <h2> для подзаголовков (5–7 штук), <p> для абзацев, <strong> для ключевых мыслей, <em> для терминов и акцентов, <blockquote> для важных выводов или цитат, <ul><li> для списков.\n` +
    `Первым идёт вступление в 2–3 абзаца, до первого <h2>. Запрещено: Markdown, символы # и *, эмодзи, теги <h1>, <html>, <body>.\n` +
    `Стиль: живой, конкретный, от первого лица автора-практика, с примерами и цифрами. Без канцелярита и штампов («в современном мире», «давайте разберёмся», «подводя итог», «ключевую роль»). Не начинай с фраз вроде «Вот статья».`,
    "Ты опытный автор Хабра и Дзена. Пишешь так, чтобы текст не выглядел сгенерированным.");
  const html = clean(raw);
  const parts = html.split(/(?=<h2[ >])/i).filter((p) => p.trim());
  const sections = parts.map((p) => {
    const m = p.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const heading = m ? m[1].replace(/<[^>]+>/g, "").trim() : topic;
    return { heading, html: p, banner: bannerUrl(heading) };
  });
  return { sections };
});
