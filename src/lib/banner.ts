// Чёрно-белый баннер/обложка 1280x720 без платных генераторов
export function bannerUrl(title: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const lines: string[] = []; let cur = "";
  for (const w of title.split(" ")) { if ((cur + " " + w).trim().length > 20) { lines.push(cur.trim()); cur = w; } else cur += " " + w; }
  lines.push(cur.trim());
  const t = lines.slice(0, 5).map((l, i) => `<text x="80" y="${230 + i * 92}" font-size="76" font-weight="700" fill="#fff" font-family="Montserrat,Arial,sans-serif">${esc(l)}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#000"/><rect x="80" y="110" width="120" height="8" fill="#fff"/>${t}</svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}
