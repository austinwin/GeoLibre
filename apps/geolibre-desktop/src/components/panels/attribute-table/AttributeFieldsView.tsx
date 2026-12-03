import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GeoLibreLayer } from "@geolibre/core";

interface Props {
  layer: GeoLibreLayer;
  columns: readonly string[];
  hidden: ReadonlySet<string>;
  sample: readonly { properties: Record<string, unknown> }[];
  editable: boolean;
  toggleVisibility: (column: string) => void;
}

export function AttributeFieldsView({ layer, columns, hidden, sample, editable, toggleVisibility }: Props) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  // Sampling keeps opening Fields fast for large layers. This is a preview of
  // observed types, never a schema conversion or a writeback type assumption.
  const types = useMemo(() => {
    const observed = new Map<string, string>();
    for (const { properties } of sample.slice(0, 1000)) {
      for (const [key, value] of Object.entries(properties)) {
        if (value == null) continue;
        const kind = Array.isArray(value) ? "array" : typeof value;
        const first = observed.get(key);
        if (!first) observed.set(key, kind);
        else if (first !== kind) observed.set(key, "mixed");
      }
    }
    return observed;
  }, [sample]);
  const typeNames: Record<string, string> = {
    string: t("proFields.text", { defaultValue: "Text" }),
    number: t("proFields.number", { defaultValue: "Number" }),
    boolean: t("proFields.boolean", { defaultValue: "Boolean" }),
    array: t("proFields.array", { defaultValue: "List" }),
    object: t("proFields.object", { defaultValue: "Object" }),
    mixed: t("proFields.mixed", { defaultValue: "Mixed" }),
  };
  const matches = columns.filter((column) => column.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <div className="pro-fields-view flex min-h-0 flex-1 flex-col" role="region" aria-label={t("proFields.region", { defaultValue: "Layer fields" })}>
    <div className="flex shrink-0 items-center justify-between gap-2 border-b px-2 py-1">
      <span className="min-w-0 truncate text-xs font-medium">{layer.name}</span>
      <label className="relative min-w-32">
        <Search className="pointer-events-none absolute start-2 top-1.5 size-3.5 text-muted-foreground" aria-hidden="true" />
        <input className="h-6 w-44 rounded-sm border bg-background ps-6 pe-2 text-xs"
          value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder={t("proFields.search", { defaultValue: "Find a field" })}
          aria-label={t("proFields.search", { defaultValue: "Find a field" })} />
      </label>
    </div>
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="pro-attribute-grid w-full text-xs">
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className="px-2 py-1.5 text-start">{t("proFields.name", { defaultValue: "Field name" })}</th>
            <th scope="col" className="px-2 py-1.5 text-start" title={t("proFields.observedHelp", { defaultValue: "Based on up to 1,000 records; not a source schema" })}>
              {t("proFields.observedType", { defaultValue: "Observed type" })}
            </th>
            <th scope="col" className="px-2 py-1.5 text-start">{t("proFields.visible", { defaultValue: "Visible in table" })}</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((column, index) => <tr key={column} data-stripe={index % 2 ? "odd" : undefined}>
            <td className="break-all px-2 py-1">{column}</td>
            <td className="px-2 py-1">{typeNames[types.get(column) ?? ""] ?? t("proFields.unknown", { defaultValue: "Unknown" })}</td>
            <td className="px-2 py-1">
              <input type="checkbox" checked={!hidden.has(column)} disabled={!editable}
                aria-label={t("proFields.showField", { defaultValue: "Show {{field}} in table", field: column })}
                onChange={() => toggleVisibility(column)} />
            </td>
          </tr>)}
          {matches.length === 0 && <tr><td colSpan={3} className="p-3 text-center text-muted-foreground">{t("proFields.empty", { defaultValue: "No matching fields." })}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}
