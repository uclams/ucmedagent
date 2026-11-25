import type { Metadata } from "next";
import { findPage } from "@/lib/docs";
import { DocArticle } from "./DocArticle";

export const metadata: Metadata = { title: "Docs · Start here" };

export default function DocsHome() {
  return <DocArticle page={findPage("")!} />;
}
