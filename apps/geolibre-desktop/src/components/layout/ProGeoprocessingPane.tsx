import { useMemo, useState } from "react";
import { Search, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { filterCommands, type Command } from "../../lib/commands";

export const PRO_GEOPROCESSING_PANEL_ID = "pro-geoprocessing";
const commonIds = ["proc.vector.buffer", "proc.vector.clip", "proc.vector.intersection", "proc.vector.dissolve", "proc.vector.spatial-join", "proc.whitebox"];

export function ProGeoprocessingPane({ commands }: { commands: Command[] }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"favorites" | "toolboxes" | "recent">("favorites");
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(120);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const groups = useMemo(() => [...new Set(commands.map((command) => command.group))].sort(), [commands]);
  const items = useMemo(() => {
    if (query.trim()) return filterCommands(commands, query);
    if (view === "favorites" || view === "recent") return (view === "recent" ? recentIds : commonIds).flatMap((id) => {
      const command = commands.find((item) => item.id === id);
      return command ? [command] : [];
    });
    return group ? commands.filter((command) => command.group === group) : commands;
  }, [commands, query, view, group, recentIds]);
  return (
    <div className="flex h-full min-h-0 flex-col bg-card text-xs">
      <div className="relative border-b p-2">
        <Search className="pointer-events-none absolute start-4 top-3.5 h-3.5 w-3.5 text-muted-foreground" />
        <input className="h-7 w-full border bg-background ps-7 pe-2" aria-label={t("proGP.search", { defaultValue: "Search geoprocessing tools" })} placeholder={t("proGP.search", { defaultValue: "Search geoprocessing tools" })} value={query} onChange={(event) => { setQuery(event.target.value); setLimit(120); }} />
      </div>
      <div className="flex shrink-0 border-b" role="group" aria-label={t("proGP.tabs", { defaultValue: "Tool views" })}>
        {(["favorites", "toolboxes", "recent"] as const).map((tab) => (
          <button key={tab} type="button" aria-pressed={view === tab} onClick={() => { setView(tab); setQuery(""); setLimit(120); }} className="flex-1 border-b-2 border-transparent px-2 py-2 hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">{tab === "favorites" ? t("proGP.common", { defaultValue: "Common Tools" }) : tab === "recent" ? t("proGP.recent", { defaultValue: "Recent" }) : t("proGP.toolboxes", { defaultValue: "Toolboxes" })}</button>
        ))}
      </div>
      {!query.trim() && view === "toolboxes" && <label className="flex items-center gap-2 border-b p-2">{t("proGP.category", { defaultValue: "Category" })}<select value={group} onChange={(event) => { setGroup(event.target.value); setLimit(120); }} className="min-w-0 flex-1 border bg-background p-1"><option value="">{t("proGP.all", { defaultValue: "All" })}</option>{groups.map((item) => <option key={item}>{item}</option>)}</select></label>}
      <div className="min-h-0 flex-1 overflow-y-auto" aria-label={t("proGP.results", { defaultValue: "Available tools" })}>
        {items.slice(0, limit).map((command) => {
          const Icon = command.icon ?? Wrench;
          return <button type="button" key={command.id} disabled={Boolean(command.disabledReason)} title={command.disabledReason ?? command.title} onClick={() => { command.run(); setRecentIds((ids) => [command.id, ...ids.filter((id) => id !== command.id)].slice(0, 30)); }} className="flex w-full items-center gap-2 border-b border-border/50 px-3 py-2 text-start hover:bg-accent disabled:opacity-50"><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block truncate">{command.title}</span><span className="block truncate text-[10px] text-muted-foreground">{command.group}</span></span></button>;
        })}
        {items.length > limit && <button type="button" className="w-full border-b px-3 py-2 text-primary hover:bg-accent" onClick={() => setLimit((value) => value + 120)}>{t("proGP.more", { defaultValue: "Show more tools" })}</button>}
        {!items.length && <p className="p-3 text-muted-foreground">{t("proGP.empty", { defaultValue: "No matching tools." })}</p>}
      </div>
      <div className="shrink-0 border-t px-3 py-1 text-muted-foreground" role="status">{Math.min(items.length, limit)} / {items.length} {t("proGP.tools", { defaultValue: "tools" })}</div>
    </div>
  );
}
