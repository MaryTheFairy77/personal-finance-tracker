import type { Metadata, Viewport } from "next";
import { Azeret_Mono, Lexend } from "next/font/google";
import "./globals.css";
import { FinanceProvider } from "@/components/FinanceProvider";
import { AppShell } from "@/components/AppShell";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });
const azeret = Azeret_Mono({ variable: "--font-azeret", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Money Map",
  description: "Personal tracker for earning, spending, saving and investing against goals.",
  appleWebApp: { capable: true, title: "Money Map", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0d0c" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA" className={`${lexend.variable} ${azeret.variable}`}>
      <body className="antialiased">
        <FinanceProvider>
          <AppShell>{children}</AppShell>
        </FinanceProvider>
      </body>
    </html>
  );
}
