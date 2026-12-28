import { DocPageView, docMetadata, docStaticParams } from "@/components/docs/route";

type Props = { params: Promise<{ slug?: string[] }> };

/** 文档页（en）：全部在构建时生成，不在 DOC_STRUCTURE 里的地址 404 */
export const dynamicParams = false;
export const generateStaticParams = docStaticParams;

export async function generateMetadata({ params }: Props) {
  return docMetadata("en", (await params).slug);
}

export default async function DocPage({ params }: Props) {
  return <DocPageView locale="en" slug={(await params).slug} />;
}
