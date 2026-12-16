import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://inez.somosaludica.com"),
  title: { default: "INEZ", template: "%s · INEZ" },
  description: "INEZ powered by Lúdica: smart links e leitura de campanhas para artistas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
