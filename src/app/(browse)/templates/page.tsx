import type { Metadata } from "next";
import { getTemplateDocs } from "@/lib/component-docs";
import { TemplateShowcaseRow } from "@/components/catalog/TemplateShowcaseRow";
import { SITE_CONFIG } from "@/lib/site-config";

const title = "Templates";
const description =
  "Full-page templates built from Kick UI components. Preview and install with shadcn.";
const url = `${SITE_CONFIG.url}/templates`;
const socialTitle = `${title} | ${SITE_CONFIG.name}`;
const image = `${SITE_CONFIG.url}/og-image.png`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: "website",
    url,
    siteName: SITE_CONFIG.name,
    title: socialTitle,
    description,
    images: [
      {
        url: image,
        width: 1200,
        height: 630,
        alt: "Kick UI templates",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: socialTitle,
    description,
    images: [image],
  },
};

export default function TemplatesPage() {
  const docs = getTemplateDocs();

  return (
    <div className="space-y-8 pb-4">
      <header className="max-w-3xl space-y-3">
        <h1 className="text-4xl font-bold tracking-tight">Templates</h1>
        <p className="text-muted-foreground text-lg">
          Full-page templates built from Kick UI components you can preview,
          copy, and install.
        </p>
      </header>

      {docs.length === 0 ? (
        <p className="text-muted-foreground text-[15px]">No templates yet.</p>
      ) : (
        <section className="flex flex-col gap-6">
          {docs.map((doc) => (
            <TemplateShowcaseRow
              key={doc.slug}
              slug={doc.slug}
              title={doc.title}
              description={doc.description}
              screenshots={doc.screenshots ?? []}
            />
          ))}
        </section>
      )}
    </div>
  );
}
