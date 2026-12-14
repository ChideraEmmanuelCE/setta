import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Setta — Play the moment",
  description: "Live creator battles and instant games. Pick a side, join the moment, and play together.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
