import {
  getComponentDoc,
  isTemplate,
  getTemplateDocs,
} from "@/lib/component-docs";
import { buildTemplateMarkdown } from "@/lib/component-markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getTemplateDocs().map((doc) => ({ slug: doc.slug }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const doc = getComponentDoc(slug);
  if (!doc || !isTemplate(doc)) {
    return new Response("Template not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(buildTemplateMarkdown(doc), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
