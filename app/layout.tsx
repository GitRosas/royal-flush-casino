import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { NavBar } from "@/components/ui/NavBar";

export const metadata: Metadata = {
  title: "Royal Flush · Casino",
  description:
    "Casino de fichas ficticias — Poker (Texas Hold'em No Limit) e Blackjack contra adversarios de IA. Sem dinheiro real.",
};

export const viewport: Viewport = {
  themeColor: "#0A2A1E",
  width: "device-width",
  initialScale: 1,
};

// Script anti-flash: aplica o tema guardado ANTES da primeira pintura.
const themeScript = `(function(){try{var ok=['classic','vegas','modern','monte-carlo'];var raw=localStorage.getItem('royal-flush-casino');var t='classic';if(raw){var p=JSON.parse(raw);if(p&&p.state&&p.state.settings&&p.state.settings.theme){t=p.state.settings.theme;}}if(ok.indexOf(t)<0){t='classic';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='classic';}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-PT" data-theme="classic" suppressHydrationWarning>
      <body className="casino-bg min-h-screen">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Providers>
          <NavBar />
          <main className="mx-auto w-full max-w-[90rem] px-4 pb-16 pt-4 sm:px-6">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
