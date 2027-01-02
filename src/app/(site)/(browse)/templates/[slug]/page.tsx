import { notFound } from "next/navigation";
import Link from "next/link";
import { ComponentUsage } from "@/components/docs/ComponentDocs";
import { ComponentNotes } from "@/components/docs/ComponentNotes";
import { ComponentPreviewClient } from "@/components/docs/ComponentPreviewClient";
import PropsTable from "@/components/docs/PropsTable";
import { JsonLd } from "@/components/common/JsonLd";
import { CodeOptionsProvider } from "@/hooks/useCodeOptions";
import {
  getAllComponentDocs,
  getComponentDoc,
  isTemplate,
  docHref,
} from "@/lib/component-docs";
import { componentIndex } from "@/generated/component-index";
import { SITE_CONFIG } from "@/lib/site-config";
import { PageAiActions } from "@/components/docs/PageAiActions";
import { generateInstallCommands } from "@/lib/cli-commands";

export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllComponentDocs()
    .filter((doc) => isTemplate(doc))
    .map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const component = getComponentDoc((await params).slug);
  if (!component || !isTemplate(component))
    return { title: "Template not found" };

  const title = component.seoTitle ?? component.title;
  const description = component.description;
  const url = `/templates/${component.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": `${url}.md` },
    },
    openGraph: {
      type: "article",
      url,
      title: `${title} — ${SITE_CONFIG.name}`,
      description,
      siteName: SITE_CONFIG.name,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${SITE_CONFIG.name}`,
      description,
    },
  };
}

function TemplateJsonLd({
  slug,
  title,
  description,
}: {
  slug: string;
  title: string;
  description: string;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        name: `${title} — ${SITE_CONFIG.name}`,
        description,
        url: `${SITE_CONFIG.url}/templates/${slug}`,
        codeRepository: SITE_CONFIG.github,
        programmingLanguage: "TypeScript",
        runtimePlatform: "React",
        author: { "@id": `${SITE_CONFIG.url}#organization` },
        keywords: ["template", "react", "web3", "tailwind css"].join(", "),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_CONFIG.url,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Templates",
            item: `${SITE_CONFIG.url}/templates`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: title,
            item: `${SITE_CONFIG.url}/templates/${slug}`,
          },
        ],
      },
    ],
  };
  return <JsonLd data={jsonLd} />;
}

export default async function TemplateDocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const component = getComponentDoc((await params).slug);
  if (!component || !isTemplate(component)) notFound();

  return (
    <article className="w-full space-y-6 py-4">
      <TemplateJsonLd
        slug={component.slug}
        title={component.title}
        description={component.description}
      />
      <header className="space-y-3">
        <nav className="text-muted-foreground text-sm">
          <Link href="/templates" className="hover:text-foreground">
            Templates
          </Link>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-4xl font-bold tracking-tight">
            {component.title}
          </h1>
          <PageAiActions
            slug={component.slug}
            title={component.title}
            previewPath={component.previewPath}
            usage={component.usage}
          />
        </div>
        <p className="text-muted-foreground text-lg">{component.description}</p>
      </header>

      <CodeOptionsProvider>
        <ComponentPreviewClient
          slug={component.slug}
          fullPreview={component.fullPreview}
          dependencies={component.dependencies}
          registryUrl={component.registryUrl}
          previewPath={component.previewPath}
          title={component.title}
          docsPath={docHref(component)}
          installCommand={
            generateInstallCommands({
              name: component.slug,
              dependencies: component.dependencies,
            }).shadcn.npm
          }
        >
          <ComponentUsage usage={component.usage} />
          <PropsTable propsData={component.props} />
          <div className="flex justify-end">
            <Link
              href={`/view/${component.slug}`}
              target="_blank"
              rel="noopener"
              className="text-muted-foreground hover:text-foreground text-sm underline"
            >
              Open full page
            </Link>
          </div>
          <ComponentNotes title="Setup guide" body={component.body} />
        </ComponentPreviewClient>
      </CodeOptionsProvider>

      {componentIndex.filter(
        (item) =>
          (item.category as string) === "templates" &&
          item.slug !== component.slug,
      ).length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            More Templates
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {componentIndex
              .filter(
                (item) =>
                  (item.category as string) === "templates" &&
                  item.slug !== component.slug,
              )
              .slice(0, 4)
              .map((item) => (
                <Link
                  key={item.slug}
                  href={`/templates/${item.slug}`}
                  className="hover:border-foreground/60 rounded-xl border p-4 transition-colors"
                >
                  <p className="font-medium">{item.title}</p>
                  <p className="text-muted-foreground line-clamp-1 text-sm">
                    {item.description}
                  </p>
                </Link>
              ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
