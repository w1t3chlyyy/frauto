import { chat, parseJson, resolveModel } from "@/lib/rusapix";
import { bannerUrl } from "@/lib/banner";
import { appendBrandLinksHtml } from "@/lib/brand";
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
  const topicText = String(topic || "").trim();
  const briefText = String(brief || "").trim().slice(0, 2000);
  if (!topicText) throw new Error("Укажите тему статьи");

  await resolveModel();
  const [raw, rawSettingsText] = await Promise.all([chat(
    `Тема статьи и заголовок публикации: ${topicText}\n${briefText ? "Пожелания: " + briefText + "\n" : ""}` +
    `Напиши статью на 1200–1800 слов на русском языке.\n` +
    `Формат ответа — только HTML-теги: <h2> для подзаголовков (5–7 штук), <p> для абзацев, <strong> для ключевых мыслей, <em> для терминов и акцентов, <blockquote> для важных выводов или цитат, <ul><li> для списков.\n` +
    `Первым идёт вступление в 2–3 абзаца, до первого <h2>. Запрещено: Markdown, символы # и *, эмодзи, теги <h1>, <html>, <body>.\n` +
    `Стиль: живой, конкретный, от первого лица автора-практика, с примерами и цифрами. Без канцелярита и штампов («в современном мире», «давайте разберёмся», «подводя итог», «ключевую роль»). Не начинай с фраз вроде «Вот статья».`,
    "Ты опытный автор Хабра и Дзена. Пишешь так, чтобы текст не выглядел сгенерированным."),
  chat(
    `Тема: ${topicText}\n${briefText ? "Пожелания: " + briefText + "\n" : ""}` +
    `Подбери данные для формы публикации Хабра. Верни только JSON: ` +
    `{"audience":"короткий запрос для поиска целевой аудитории","hubs":["1-5 коротких запросов для поиска подходящих хабов"],` +
    `"keywords":["1-10 ключевых слов"],"format":"один вариант: Пост, Туториал, Аналитика, Репортаж, Дайджест, Интервью, FAQ, Мнение, Обзор, Ретроспектива, Роадмэп, Кейс",` +
    `"difficulty":"Начальный, Средний или Продвинутый"}. Не добавляй выдуманные названия площадок.`,
    "Ты редактор Хабра. Подбирай метаданные кратко и строго по теме статьи.",
    1200,
  )]);
  const html = clean(raw);
  const parts = html.split(/(?=<h2[ >])/i).filter((p) => p.trim());
  const sections = parts.map((p) => {
    const m = p.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const heading = m ? m[1].replace(/<[^>]+>/g, "").trim() : topicText;
    return { heading, html: p, banner: bannerUrl(heading) };
  });
  if (sections.length) {
    const last = sections.length - 1;
    sections[last] = { ...sections[last], html: appendBrandLinksHtml(sections[last].html) };
  }
  const rawSettings = parseJson(rawSettingsText);
  const formats = ["Пост", "Туториал", "Аналитика", "Репортаж", "Дайджест", "Интервью", "FAQ", "Мнение", "Обзор", "Ретроспектива", "Роадмэп", "Кейс"];
  const difficulties = ["Начальный", "Средний", "Продвинутый"];
  const settings = {
    audience: String(rawSettings.audience || "").trim().slice(0, 100),
    hubs: (Array.isArray(rawSettings.hubs) ? rawSettings.hubs : []).map((value: unknown) => String(value).trim()).filter(Boolean).slice(0, 5),
    keywords: (Array.isArray(rawSettings.keywords) ? rawSettings.keywords : []).map((value: unknown) => String(value).trim()).filter(Boolean).slice(0, 10),
    format: formats.includes(String(rawSettings.format)) ? String(rawSettings.format) : "Кейс",
    difficulty: difficulties.includes(String(rawSettings.difficulty)) ? String(rawSettings.difficulty) : "Начальный",
  };
  if (!settings.audience || !settings.hubs.length || !settings.keywords.length)
    throw new Error("Не удалось подготовить аудиторию, хабы и ключевые слова для публикации. Попробуйте создать статью ещё раз.");
  return { title: topicText, sections, settings };
});
