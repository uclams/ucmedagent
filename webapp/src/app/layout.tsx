import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Disclaimer from "@/components/Disclaimer";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "MedAgentBench · UCLA", template: "%s · MedAgentBench" },
  description: "Agent trajectories, results and task tooling for the UCLA MedAgentBench study (research prototype).",
  robots: { index: false, follow: false },
};

// Apply the saved theme before first paint so the page does not flash.
const themeScript = `try{var t=localStorage.getItem("mab-theme");document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${inter.variable} antialiased min-h-screen`}>
        {children}
        <Disclaimer />
      </body>
    </html>
  );
}
