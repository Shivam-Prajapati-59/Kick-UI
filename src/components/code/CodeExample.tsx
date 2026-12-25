"use client";

import CliInstallation from "./ClIInstallation";
import CodeDependencies from "./CodeDependencies";
import RegistrySource from "./RegistrySource";

/** The Code tab: install command, source from the registry, dependencies. */
export default function CodeExample({
  slug,
  title,
  dependencies = [],
  registryUrl,
  previewPath,
}: {
  slug: string;
  title?: string;
  dependencies?: string[];
  registryUrl?: string;
  previewPath?: string;
}) {
  return (
    <div className="space-y-6">
      <CliInstallation
        slug={slug}
        title={title ?? slug.replaceAll("-", " ")}
        dependencies={dependencies}
        previewPath={previewPath}
      />
      <RegistrySource slug={slug} registryUrl={registryUrl} />
      {dependencies.length > 0 && (
        <CodeDependencies dependencies={dependencies} />
      )}
    </div>
  );
}
