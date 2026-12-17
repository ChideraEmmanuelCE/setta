import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";
import "./setta-polish.css";

export const metadata: Metadata = {
  title: "Setta — Discover. Play together.",
  description: "Discover creator battles, social games and the Setta community. Get the mobile app to join the action.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
