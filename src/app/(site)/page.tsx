import type { Metadata } from "next";
import Container from "@/components/common/Container";
import { JsonLd } from "@/components/common/JsonLd";
import HologramHero from "@/components/landing/hologram/HologramHero";
import LandingFooter from "@/components/landing/LandingFooter";
import ComponentWall from "@/components/landing/ComponentWall";
import { componentIndex } from "@/generated/component-index";
import { SITE_CONFIG } from "@/lib/site-config";

export const metadata: Metadata = {
  title: { absolute: `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}` },
  description: SITE_CONFIG.description,
  alternates: { canonical: "/" },
};

/** SoftwareApplication structured data for the homepage. */
function HomeJsonLd() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_CONFIG.url}#software`,
    name: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    url: SITE_CONFIG.url,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    codeRepository: SITE_CONFIG.github,
    publisher: { "@id": `${SITE_CONFIG.url}#organization` },
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "USD",
    },
    additionalProperty: {
      "@type": "PropertyValue",
      name: "components",
      value: componentIndex.length,
    },
  };
  return <JsonLd data={jsonLd} />;
}

export default function Home() {
  // The hero sits outside <Container> because it brings its own.
  return (
    <>
      <HomeJsonLd />
      <HologramHero />
      <ComponentWall />
      <Container>
        <LandingFooter />
      </Container>
    </>
  );
}
