import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "STORYFORGE AI — Creator Studio", description: "An AI-assisted original storytelling and Shorts production workspace." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
