import "./globals.css";
import { Inter, Montserrat } from "next/font/google";
import Link from "next/link";
import { FolderOpen, FileText, Video, Send, Settings } from "lucide-react";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const mont = Montserrat({ subsets: ["latin", "cyrillic"], weight: "700", variable: "--font-mont" });

const items = [
  { href: "/projects", label: "Проекты", Icon: FolderOpen },
  { href: "/articles", label: "Статьи", Icon: FileText },
  { href: "/videos", label: "Видео", Icon: Video },
  { href: "/telegram", label: "Telegram", Icon: Send },
  { href: "/settings", label: "Настройки", Icon: Settings },
];

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru"><body className={`${inter.variable} ${mont.variable}`}>
      <div className="shell">
        <nav><div className="logo">Autopost</div>
          {items.map(({ href, label, Icon }) => <Link key={href} href={href}><Icon size={18} strokeWidth={1.75} />{label}</Link>)}
        </nav>
        <main>{children}</main>
      </div>
    </body></html>
  );
}
