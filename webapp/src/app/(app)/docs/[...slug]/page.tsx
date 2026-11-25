import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findPage } from "@/lib/docs";
import { DocArticle } from "../DocArticle";

type Props = { params: Promise<{ slug: string[] }> };

const slugOf = async (params: Props["params"]) => (await params).slug.map(decodeURIComponent).join("/");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage(await slugOf(params));
  return { title: page ? `${page.title} · Docs` : "Docs" };
}

export default async function DocPageRoute({ params }: Props) {
  const page = findPage(await slugOf(params));
  if (!page || page.slug === "") notFound();
  return <DocArticle page={page} />;
}
