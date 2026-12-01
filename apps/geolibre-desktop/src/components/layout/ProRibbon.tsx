import { ChevronDown, ChevronUp, Menu, Search, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Command } from "../../lib/commands";
import { ProLabelingControls } from "./ProLabelingControls";
import { ProGisIcon } from "./ProGisIcon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@geolibre/ui";

type RibbonGroup = { label: string; ids: readonly string[] };
type RibbonTab = { label: string; contextual?: boolean; groups: readonly RibbonGroup[] };

/** Presentation only: IDs refer to the existing, permission-filtered registry. */
const primaryCommands = new Set([
  "pro.explore", "plugin.maplibre-gl-basemap-control", "add.vector",
  "pro.select-attributes", "pro.geoprocessing", "pro.symbology",
  "pro.attribute-table", "pro.label-toggle", "project.print-layout",
  "plugin.maplibre-gl-geo-editor", "project.share", "pro.catalog",
  "control.measure", "project.new", "project.save", "pro.create-features", "pro.modify-features", "pro.attributes",
]);
const tabs: readonly RibbonTab[] = [
  {
    label: "Map",
    groups: [
      { label: "Navigate", ids: ["pro.explore", "view.zoom-in", "view.zoom-out", "view.previous", "view.next", "control.bookmark"] },
      { label: "Layer", ids: ["plugin.maplibre-gl-basemap-control", "add.vector", "add.raster", "pro.catalog"] },
      { label: "Selection", ids: ["pro.select-attributes", "pro.select-location", "pro.clear-selection", "pro.zoom-selection"] },
      { label: "Inquiry", ids: ["control.measure", "control.search"] },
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
      { label: "Geoprocessing", ids: ["pro.geoprocessing", "proc.whitebox", "proc.vector.buffer", "proc.vector.clip", "proc.vector.dissolve", "proc.vector.intersection", "proc.vector.spatial-join"] },
      { label: "Workflows", ids: ["proc.modelBuilder", "proc.batchTools", "proc.sql", "proc.python"] },
      { label: "Analysis", ids: ["proc.geocode", "proc.lineOfSight", "proc.assistant"] },
    ],
  },
  {
    label: "View",
    groups: [
      { label: "Map navigation", ids: ["view.reset-north", "view.reset-pitch", "view.set-view", "view.previous", "view.next"] },
      { label: "Windows", ids: ["pro.catalog", "pro.geoprocessing", "pro.attribute-table", "project.print-layout", "settings.style-manager", "control.legend", "control.minimap"] },
      { label: "Display", ids: ["control.view-state", "view.theme"] },
    ],
  },
  {
    label: "Edit",
    groups: [
      { label: "Manage edits", ids: ["pro.undo", "pro.redo", "project.save-layer-edits"] },
      { label: "Features", ids: ["pro.create-features", "pro.modify-features", "pro.attributes", "plugin.maplibre-gl-geo-editor"] },
      { label: "Selection", ids: ["pro.select-attributes", "pro.select-location", "pro.clear-selection"] },
      { label: "Field work", ids: ["control.field-collection", "control.gps-tracking"] },
    ],
  },
  {
    label: "Imagery",
    groups: [
      { label: "Data", ids: ["add.raster", "add.stac", "add.netcdf", "proc.planetary-computer", "proc.earth-engine"] },
      { label: "Analysis", ids: ["proc.georeferencer", "proc.obiaWorkbench", "proc.segmentation", "proc.objectDetection", "proc.segmentEverything"] },
      { label: "Raster tools", ids: ["proc.raster.slope", "proc.raster.cut-fill"] },
    ],
  },
  {
    label: "Help",
    groups: [
      { label: "Resources", ids: ["help.website", "help.shortcuts", "help.github"] },
      { label: "Support", ids: ["help.diagnostics", "help.feedback", "help.updates", "help.about"] },
    ],
  },
  {
    label: "Share",
    groups: [
      { label: "Publish and export", ids: ["project.share", "project.export-geojson-zip", "project.print-layout"] },
      { label: "Collaboration", ids: ["project.collaborate", "add.comment", "view.comments"] },
    ],
  },
  { label: "Feature Layer", contextual: true, groups: [
    { label: "Drawing", ids: ["pro.symbology", "pro.label-toggle"] },
    { label: "Selection", ids: ["pro.select-attributes", "pro.select-location", "pro.clear-selection", "pro.zoom-selection"] },
  ] },
  { label: "Labeling", contextual: true, groups: [
    { label: "Layer", ids: ["pro.label-toggle", "pro.symbology"] },
  ] },
  { label: "Data", contextual: true, groups: [
    { label: "Table", ids: ["pro.attribute-table"] },
    { label: "Selection", ids: ["pro.select-attributes", "pro.select-location", "pro.clear-selection", "pro.zoom-selection"] },
  ] },
];

interface ProRibbonProps {
  commands: readonly Command[];
  onSearch: () => void;
  title: ReactNode;
  menusVisible: boolean;
  projectMenu?: ReactNode;
  onToggleMenus: () => void;
}

/** A desktop ribbon over the same commands used by the palette and shortcuts.
 * Unavailable commands are omitted; disabled commands retain their reason.
 * The original menu bar remains available for commands not promoted here.
 */
export function ProRibbon({ commands, onSearch, title, menusVisible, onToggleMenus, projectMenu }: ProRibbonProps) {
  const { t } = useTranslation();
  const [active, setActive] = useState("Map");
  const [collapsed, setCollapsed] = useState(false);
  const commandById = new Map(commands.map((command) => [command.id, command]));
  const tabOrder = ["Project", "Map", "Insert", "Analysis", "View", "Edit", "Imagery", "Share", "Help", "Feature Layer", "Labeling", "Data"];
  const orderedTabs = [...tabs].sort((a, b) => tabOrder.indexOf(a.label) - tabOrder.indexOf(b.label));
  const visibleTabs = orderedTabs.filter((tab) =>
    !(projectMenu && tab.label === "Project") &&
    (!tab.contextual || (tab.label === "Feature Layer" ? commandById.has("pro.symbology") : tab.label === "Labeling" ? commandById.has("pro.label-toggle") : commandById.has("pro.attribute-table"))) &&
    tab.groups.some((group) => group.ids.some((id) => commandById.has(id))),
  );
  const selected = visibleTabs.find((tab) => tab.label === active) ?? visibleTabs[0];
  const CollapseIcon = collapsed ? ChevronDown : ChevronUp;

  return (
    <section className="pro-ribbon hidden shrink-0 border-b bg-card md:block" aria-label={t("proRibbon.label", { defaultValue: "Workspace ribbon" })}>
      <div className="pro-quick-access flex h-8 min-w-0 items-center gap-1 border-b bg-muted/40 px-2">
        {["project.new", "project.open-file", "project.save", "pro.undo", "pro.redo"].map((id) => {
          const command = commandById.get(id);
          if (!command) return null;
          const Icon = command.icon ?? Wrench;
          return (
            <button key={id} type="button" title={command.disabledReason ?? command.title} aria-label={command.title} disabled={Boolean(command.disabledReason)} onClick={command.run} className="flex h-6 w-7 shrink-0 items-center justify-center rounded-sm hover:bg-accent focus-visible:outline focus-visible:outline-primary disabled:opacity-40">
              <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
            </button>
          );
        })}
        <div className="min-w-0 flex-1 truncate px-3 text-start text-xs">{title}</div>
        <button type="button" className="pro-command-search flex h-6 w-[210px] shrink-0 items-center gap-1.5 border bg-background px-2 text-start text-xs text-muted-foreground hover:border-primary focus-visible:outline focus-visible:outline-primary" onClick={onSearch} aria-label={t("proRibbon.search", { defaultValue: "Find tools" })}>
          <span className="flex-1 truncate">{t("proRibbon.commandSearch", { defaultValue: "Command Search" })}</span><kbd className="text-[10px]">Ctrl+K</kbd><Search className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <div className="flex-1" />
        <button type="button" className="flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-xs hover:bg-accent focus-visible:outline focus-visible:outline-primary" aria-expanded={menusVisible} onClick={onToggleMenus}>
          <Menu className="h-3.5 w-3.5" aria-hidden="true" />
          {t("proRibbon.menus", { defaultValue: "All menus" })}
        </button>
      </div>
      <div className="pro-ribbon-tabs flex min-w-0 items-center border-b bg-muted/30">
        {projectMenu && <div className="pro-project-tab shrink-0">{projectMenu}</div>}
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto" role="group" aria-label={t("proRibbon.tabs", { defaultValue: "Ribbon tabs" })} onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
          const index = buttons.findIndex((button) => button === event.target);
          if (index < 0 || buttons.length === 0) return;
          const rtl = getComputedStyle(event.currentTarget).direction === "rtl" || event.currentTarget.closest("[dir]")?.getAttribute("dir") === "rtl";
          let next: number;
          switch (event.key) {
            case "Home": next = 0; break;
            case "End": next = buttons.length - 1; break;
            case "ArrowRight": next = (index + (rtl ? -1 : 1) + buttons.length) % buttons.length; break;
            case "ArrowLeft": next = (index + (rtl ? 1 : -1) + buttons.length) % buttons.length; break;
            default: return;
          }
          event.preventDefault();
          buttons[next].focus();
          buttons[next].click();
        }}>
          {visibleTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              data-contextual={tab.contextual || undefined}
              aria-pressed={selected?.label === tab.label}
              onClick={() => {
                setActive(tab.label);
                setCollapsed(false);
              }}
              onDoubleClick={() => setCollapsed(true)}
              className={`shrink-0 border-b-2 px-4 py-1.5 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${selected?.label === tab.label ? "border-primary bg-card text-primary" : tab.contextual ? "border-transparent bg-primary/5 text-primary hover:bg-accent" : "border-transparent text-foreground hover:bg-accent"}`}
            >
              {t(`proRibbon.tab.${tab.label}`, { defaultValue: tab.label })}
            </button>
          ))}
        </div>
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
        <div className="pro-ribbon-groups flex min-w-0 items-stretch overflow-x-auto px-1 py-1">
          {selected.groups.map((group) => {
            const items = group.ids.flatMap((id) => {
              const command = commandById.get(id);
              return command ? [command] : [];
            });
            if (!items.length) return null;
            return (
              <div key={group.label} className="flex shrink-0 flex-col justify-between border-e px-1.5" role="group" aria-label={t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}>
                <div className="flex items-stretch gap-0.5">
                  {(() => {
                    const big = items.filter((command) => primaryCommands.has(command.id));
                    const small = items.filter((command) => !primaryCommands.has(command.id));
                    // Keep primary commands in the original order and stack the
                    // remaining commands in columns of three.
                    const large = big.length ? big : items.length <= 3 ? items : [];
                    const compact = big.length ? small : items.length <= 3 ? [] : items;
                    const renderCommand = (command: Command, large: boolean) => {
                      const alternatives = large && command.id === "add.vector" ? ["add.raster","add.geoparquet","add.flatgeobuf","add.pmtiles","add.stac"].flatMap(id => commandById.has(id) ? [commandById.get(id)!] : []) : [];
                      const action = (
                        <button key={command.id} type="button" disabled={Boolean(command.disabledReason)}
                          data-ribbon-size={large ? "large" : "small"}
                          title={command.disabledReason ?? command.detail ?? command.title} onClick={command.run}
                          className={`pro-ribbon-command flex shrink-0 items-center border border-transparent text-[11px] leading-tight text-foreground hover:border-primary/30 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${large ? "h-[72px] w-[64px] flex-col justify-start gap-1 px-1 py-1.5 text-center" : "h-[23px] max-w-[144px] justify-start gap-1 px-1 text-start"}`}>
                          <ProGisIcon command={command} large={large} />
                          <span className={large ? "line-clamp-2" : "truncate"}>{command.title}</span>
                        </button>
                      );
                      if (!alternatives.length) return action;
                      return <div key={command.id} className="flex h-[72px] flex-col border border-transparent hover:border-primary/30 [&>button:first-child]:h-[51px] [&>button:first-child]:py-0.5"><div className="contents">{action}</div><DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="flex h-5 w-full items-center justify-center hover:bg-accent" aria-label={t("proRibbon.addDataOptions",{defaultValue:"More add data options"})}><ChevronDown className="h-3.5 w-3.5"/></button></DropdownMenuTrigger><DropdownMenuContent align="start">{alternatives.map(item=><DropdownMenuItem key={item.id} disabled={Boolean(item.disabledReason)} onSelect={()=>item.run()}><ProGisIcon command={item}/>{item.title}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div>;
                    };
                    return <>{large.map((command) => renderCommand(command, true))}{compact.length > 0 && <div className="grid grid-flow-col auto-cols-max grid-rows-3 gap-x-1 gap-y-0.5">{compact.map((command) => renderCommand(command, false))}</div>}</>;
                  })()}
                </div>
                <div className="border-t pt-0.5 text-center text-[10px] leading-4 text-muted-foreground">
                  {t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}
                </div>
              </div>
            );
          })}
          {selected.label === "Labeling" && <ProLabelingControls />}
        </div>
      ) : null}
    </section>
  );
}
