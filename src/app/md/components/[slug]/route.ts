import {
  getAllComponentDocs,
  getComponentDoc,
  isTemplate,
} from "@/lib/component-docs";
import { buildComponentMarkdown } from "@/lib/component-markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllComponentDocs()
    .filter((component) => !isTemplate(component))
    .map((component) => ({ slug: component.slug }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const component = getComponentDoc(slug);
  if (!component || isTemplate(component)) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const markdown = buildComponentMarkdown(component);

  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
