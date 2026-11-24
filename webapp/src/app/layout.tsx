import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Disclaimer from "@/components/Disclaimer";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "MedAgentBench Research Chart",
  description: "Agent trajectories, results and task tooling for the UCLA MedAgentBench extension (research prototype).",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased min-h-screen`}>
        {children}
        <Disclaimer />
      </body>
    </html>
  );
}
