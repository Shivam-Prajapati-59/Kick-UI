import { getTemplateDocs } from "@/lib/component-docs";

export {
  alt,
  size,
  contentType,
} from "../../components/[slug]/opengraph-image";
export { default } from "../../components/[slug]/opengraph-image";

export const dynamicParams = false;

export function generateStaticParams() {
  return getTemplateDocs().map((doc) => ({ slug: doc.slug }));
}
