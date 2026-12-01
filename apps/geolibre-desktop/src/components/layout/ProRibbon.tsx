import { ChevronDown, ChevronUp, Search, Wrench } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Command } from "../../lib/commands";

type RibbonGroup = { label: string; ids: readonly string[] };
type RibbonTab = { label: string; groups: readonly RibbonGroup[] };

/** Presentation only: IDs refer to the existing, permission-filtered registry. */
const tabs: readonly RibbonTab[] = [
  {
    label: "Map",
    groups: [
      { label: "Navigate", ids: ["view.zoom-in", "view.zoom-out", "view.previous", "view.next", "view.reset-north", "view.set-view"] },
      { label: "Layer", ids: ["add.vector", "add.raster", "add.geoparquet", "add.duckdb"] },
      { label: "Inquiry", ids: ["control.search", "control.measure", "control.bookmark"] },
    ],
  },
  {
    label: "Project",
    groups: [
      { label: "Project", ids: ["project.new", "project.open-file", "project.open-url", "project.examples"] },
      { label: "Save", ids: ["project.save", "project.save-as", "project.save-layer-edits"] },
    ],
  },
  {
    label: "Insert",
    groups: [
      { label: "Data", ids: ["add.vector", "add.raster", "add.geoparquet", "add.flatgeobuf", "add.pmtiles", "add.stac"] },
      { label: "Scene", ids: ["add.lidar", "add.3d-tiles", "add.netcdf", "add.zarr"] },
      { label: "Layout", ids: ["project.print-layout", "add.comment"] },
    ],
  },
  {
    label: "Analysis",
    groups: [
      { label: "Geoprocessing", ids: ["proc.whitebox", "proc.vector.buffer", "proc.vector.clip", "proc.vector.dissolve", "proc.vector.intersect", "proc.vector.spatial-join"] },
      { label: "Workflows", ids: ["proc.modelBuilder", "proc.batchTools", "proc.sql", "proc.python"] },
      { label: "Analysis", ids: ["proc.geocode", "proc.lineOfSight", "proc.assistant"] },
    ],
  },
  {
    label: "View",
    groups: [
      { label: "Map navigation", ids: ["view.reset-north", "view.reset-pitch", "view.set-view", "view.previous", "view.next"] },
      { label: "Display", ids: ["control.legend", "control.minimap", "control.view-state", "view.theme"] },
    ],
  },
  {
    label: "Edit",
    groups: [
      { label: "Manage edits", ids: ["project.save-layer-edits", "settings.style-manager"] },
      { label: "Field work", ids: ["control.field-collection", "control.gps-tracking"] },
    ],
  },
  {
    label: "Share",
    groups: [
      { label: "Publish and export", ids: ["project.share", "project.export-geojson-zip", "project.print-layout"] },
      { label: "Collaboration", ids: ["project.collaborate", "add.comment", "view.comments"] },
    ],
  },
];

interface ProRibbonProps {
  commands: readonly Command[];
  onSearch: () => void;
}

/** A desktop ribbon over the same commands used by the palette and shortcuts.
 * Unavailable commands are omitted; disabled commands retain their reason.
 * The original menu bar remains available for commands not promoted here.
 */
export function ProRibbon({ commands, onSearch }: ProRibbonProps) {
  const { t } = useTranslation();
  const [active, setActive] = useState("Map");
  const [collapsed, setCollapsed] = useState(false);
  const commandById = new Map(commands.map((command) => [command.id, command]));
  const visibleTabs = tabs.filter((tab) =>
    tab.groups.some((group) => group.ids.some((id) => commandById.has(id))),
  );
  const selected = visibleTabs.find((tab) => tab.label === active) ?? visibleTabs[0];
  const CollapseIcon = collapsed ? ChevronDown : ChevronUp;

  return (
    <section className="hidden shrink-0 border-b bg-card md:block" aria-label={t("proRibbon.label", { defaultValue: "Workspace ribbon" })}>
      <div className="flex min-w-0 items-center border-b bg-muted/30">
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto" role="group" aria-label={t("proRibbon.tabs", { defaultValue: "Ribbon tabs" })}>
          {visibleTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              aria-pressed={selected?.label === tab.label}
              onClick={() => {
                setActive(tab.label);
                setCollapsed(false);
              }}
              className={`shrink-0 border-b-2 px-4 py-1.5 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${selected?.label === tab.label ? "border-primary bg-card text-primary" : "border-transparent text-foreground hover:bg-accent"}`}
            >
              {t(`proRibbon.tab.${tab.label}`, { defaultValue: tab.label })}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="flex shrink-0 items-center gap-1.5 border-s px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          onClick={onSearch}
        >
          <Search className="h-3.5 w-3.5" />
          {t("proRibbon.search", { defaultValue: "Find tools" })}
        </button>
        <button
          type="button"
          className="shrink-0 px-2 py-1.5 text-muted-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t("proRibbon.expand", { defaultValue: "Expand ribbon" }) : t("proRibbon.collapse", { defaultValue: "Collapse ribbon" })}
          onClick={() => setCollapsed((value) => !value)}
        >
          <CollapseIcon className="h-4 w-4" />
        </button>
      </div>
      {!collapsed && selected ? (
        <div className="flex min-w-0 items-stretch overflow-x-auto px-1 py-1">
          {selected.groups.map((group) => {
            const items = group.ids.flatMap((id) => {
              const command = commandById.get(id);
              return command ? [command] : [];
            });
            if (!items.length) return null;
            return (
              <div key={group.label} className="flex shrink-0 flex-col justify-between border-e px-1.5" role="group" aria-label={t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}>
                <div className="flex items-stretch">
                  {items.map((command) => {
                    const Icon = command.icon ?? Wrench;
                    return (
                      <button
                        key={command.id}
                        type="button"
                        disabled={Boolean(command.disabledReason)}
                        title={command.disabledReason ?? command.title}
                        onClick={() => command.run()}
                        className="flex min-h-14 w-[78px] shrink-0 flex-col items-center justify-start gap-1 rounded-sm px-1 py-1.5 text-center text-[11px] leading-tight text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="line-clamp-2">{command.title}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="border-t pt-0.5 text-center text-[10px] leading-4 text-muted-foreground">
                  {t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
