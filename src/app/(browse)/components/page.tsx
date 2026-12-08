import type { Metadata } from "next";
import { componentCategories } from "@/lib/component-categories";
import { getComponentDocsByCategory } from "@/lib/component-docs";
import { ComponentCatalogCard } from "@/components/catalog/ComponentCatalogCard";
import { CatalogPreview } from "@/components/catalog/CatalogPreview";
import { SITE_CONFIG } from "@/lib/site-config";
import { stillPreviewComponents } from "@/components/catalog/stills";
import { getNavBadges } from "@/lib/nav-badges";

const title = "Animated React & Web3 Components";
const description =
  "Find animated React and Web3 components for wallets, trading apps, and dapps. Preview each component, then install its source with the shadcn CLI.";
const url = `${SITE_CONFIG.url}/components`;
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
        alt: "Kick UI logo and illustrated Web3 interface",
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
export default function ComponentsPage() {
  const docsByCategory = getComponentDocsByCategory();
  const badges = getNavBadges();

  return (
    <div className="space-y-12 pb-4">
      <header className="max-w-3xl space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">
          Animated React & Web3 Components
        </h1>
        <p className="text-muted-foreground text-lg">
          Preview animated components for wallets, trading apps, and dapps, then
          install and customize their source in your project.
        </p>
      </header>

      {componentCategories
        .filter((category) => (category.id as string) !== "templates")
        .map((category) => {
          const docs = docsByCategory[category.id] ?? [];
          if (!docs.length) return null;
          return (
            <section
              key={category.id}
              aria-labelledby={category.id}
              className="space-y-5"
            >
              <div>
                <h2 id={category.id} className="text-2xl font-semibold">
                  {category.label}
                </h2>
                <p className="text-muted-foreground text-[15px]">
                  {category.description}
                </p>
              </div>
              <div className="grid max-w-6xl gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {docs.map((doc) => {
                  const StillPreview =
                    stillPreviewComponents[
                      doc.slug as keyof typeof stillPreviewComponents
                    ];

                  return (
                    <ComponentCatalogCard
                      key={doc.slug}
                      slug={doc.slug}
                      title={doc.title}
                      description={doc.description}
                      badge={badges[doc.slug]}
                      preview={
                        StillPreview ? (
                          <StillPreview />
                        ) : (
                          <CatalogPreview slug={doc.slug} title={doc.title} />
                        )
                      }
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
    </div>
  );
}
