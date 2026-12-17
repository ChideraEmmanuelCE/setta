import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";
import "./setta-polish.css";
import { demoModeEnabled } from "@/lib/demo-store";

export const metadata: Metadata = {
  title: "Setta — Discover. Play together.",
  description: "Discover creator battles, social games and the Setta community. Get the mobile app to join the action.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{demoModeEnabled&&<aside className="setta-demo-notice"><strong>DEVELOPMENT PREVIEW</strong><span>Temporary demo data · Not connected to production accounts or live providers</span></aside>}<Providers>{children}</Providers></body></html>;
}
