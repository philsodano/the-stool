import type { Metadata, Viewport } from "next";
import { Fraunces, Inter_Tight } from "next/font/google";
import { cookies } from "next/headers";
import { getTownDataset, listTowns } from "@/lib/data/repository";
import { DEFAULT_TOWN_SLUG } from "@/lib/data/seed";
import { DataProvider } from "@/lib/client/data-context";
import { AgeGate, DataBanner, ServiceWorker, ThemeSync } from "@/components/shell";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz", "SOFT"], display: "swap" });
const sans = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight", display: "swap" });

export const metadata: Metadata = {
  title: { default: "The Stool: Good times. Better deals.", template: "%s · The Stool" },
  description: "Where should we go tonight? Happy hours, specials, live music and bars in your college town, with every deal sourced and dated.",
  applicationName: "The Stool",
  appleWebApp: { capable: true, title: "The Stool", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4ede0" },
    { media: "(prefers-color-scheme: dark)", color: "#121311" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Sets the theme class before paint to avoid a light/dark flash.
const themeScript = `try{var t=localStorage.getItem('stool:theme')||'system';if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const slug = (await cookies()).get("stool_town")?.value ?? DEFAULT_TOWN_SLUG;
  const [loaded, towns] = await Promise.all([getTownDataset(slug).then((r) => r ?? getTownDataset(DEFAULT_TOWN_SLUG)), listTowns()]);
  if (!loaded) throw new Error("No town data available");

  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">
          Skip to content
        </a>
        <DataProvider dataset={loaded.data} towns={towns} origin={loaded.origin} fallbackReason={loaded.fallbackReason} serverNow={new Date().toISOString()}>
          <ThemeSync />
          <ServiceWorker />
          <DataBanner />
          {children}
          <AgeGate />
        </DataProvider>
      </body>
    </html>
  );
}
