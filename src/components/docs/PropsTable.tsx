import React from "react";
import type { PropItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { parseGuideInline } from "./inline-markup";

interface PropsTableProps {
  propsData?: PropItem[];
}

const PropsTable: React.FC<PropsTableProps> = ({ propsData }) => {
  if (!propsData || propsData.length === 0) return null;

  return (
    <div>
      <h2
        id="props"
        className="mb-5 scroll-mt-24 text-2xl font-semibold tracking-tight"
      >
        Props
      </h2>
      <div className="bg-background w-full overflow-x-auto rounded-xl border">
        {/* Stacked on phones; the roles keep it a table for screen readers. */}
        <table role="table" className="w-full text-sm max-md:block">
          <thead
            role="rowgroup"
            className="bg-muted/50 border-b font-medium max-md:sr-only"
          >
            <tr role="row">
              <th role="columnheader" className="px-4 py-3 text-left">
                Property
              </th>
              <th role="columnheader" className="px-4 py-3 text-left">
                Type
              </th>
              <th role="columnheader" className="px-4 py-3 text-left">
                Default
              </th>
              <th role="columnheader" className="min-w-64 px-4 py-3 text-left">
                Description
              </th>
            </tr>
          </thead>

          <tbody role="rowgroup" className="max-md:block">
            {propsData.map((prop, index) => (
              <tr
                key={index}
                role="row"
                className="hover:bg-muted/40 border-b align-top font-sans transition-colors last:border-none max-md:flex max-md:flex-wrap max-md:items-baseline max-md:gap-x-3 max-md:gap-y-1.5 max-md:p-4"
              >
                <td
                  role="cell"
                  className="px-4 py-3 font-mono leading-6 max-md:p-0 max-md:font-medium"
                >
                  {prop.name}
                </td>

                <td
                  role="cell"
                  className="text-muted-foreground px-4 py-3 font-mono leading-6 max-md:min-w-0 max-md:p-0 max-md:text-[13px] max-md:wrap-anywhere"
                >
                  {prop.type}
                </td>

                <td
                  role="cell"
                  className={cn(
                    "px-4 py-3 font-mono leading-6 max-md:basis-full max-md:p-0 max-md:text-[13px] max-md:wrap-anywhere",
                    !prop.default && "max-md:hidden",
                  )}
                >
                  {prop.default ? (
                    <span className="text-muted-foreground mr-2 font-sans md:hidden">
                      Default
                    </span>
                  ) : null}
                  {prop.default}
                </td>

                <td
                  role="cell"
                  className="text-muted-foreground px-4 py-3 leading-6 max-md:basis-full max-md:p-0"
                >
                  {parseGuideInline(prop.description ?? "")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PropsTable;
