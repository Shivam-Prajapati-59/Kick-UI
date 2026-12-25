import type { ReactNode } from "react";
import { FileCode2 } from "lucide-react";

function FileLabel({ filename }: { filename: string }) {
  return (
    <div className="border-border bg-muted/30 text-muted-foreground mb-2 inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium">
      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
      <span className="font-mono">{filename}</span>
    </div>
  );
}

/** Renders a filename label above a source code block. */
export default function CodeOptions({
  children,
  filename,
}: {
  children: ReactNode;
  filename: string;
}) {
  return (
    <div className="w-full">
      <FileLabel filename={filename} />
      <div>{children}</div>
    </div>
  );
}
