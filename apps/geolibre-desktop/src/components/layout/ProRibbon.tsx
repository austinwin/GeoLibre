import { ChevronDown, ChevronUp, Menu, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatShortcut, isMacPlatform, type Command } from "../../lib/commands";
import { ProLabelingControls } from "./ProLabelingControls";
import { ProGisIcon } from "./ProGisIcon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@geolibre/ui";

type RibbonGroup = { label: string; ids: readonly string[]; menu?: string };
type RibbonTab = { label: string; contextual?: boolean; groups: readonly RibbonGroup[] };

/** Presentation only: IDs refer to the existing, permission-filtered registry. */
const primaryCommands = new Set([
  "pro.explore", "plugin.maplibre-gl-basemap-control", "add.vector",
  "pro.select-attributes", "pro.geoprocessing", "pro.symbology",
  "pro.attribute-table", "pro.label-toggle", "project.print-layout", "layout.open-workspace", "layout.frame", "layout.page", "layout.export",
  "plugin.maplibre-gl-geo-editor", "project.share", "pro.catalog",
  "control.measure", "project.new", "project.save", "pro.contents", "pro.create-features", "pro.modify-features", "pro.attributes",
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
      { label: "Layout", ids: ["layout.open-workspace", "project.print-layout", "add.comment"] },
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
      { label: "Windows", ids: ["pro.contents", "pro.catalog", "pro.geoprocessing", "pro.attribute-table", "settings.style-manager"] },
      { label: "Pane Sets", menu: "Pane Sets", ids: ["pro.pane-set.mapping", "pro.pane-set.editing", "pro.pane-set.geoprocessing"] },
      { label: "Display", ids: ["project.print-layout", "control.legend", "control.minimap", "control.view-state", "view.theme"] },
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
  { label: "Layout", contextual: true, groups: [
    { label: "Page", ids: ["layout.page", "layout.frame", "layout.elements"] },
    { label: "Arrange", ids: ["layout.arrange", "layout.refresh"] },
    { label: "Output", ids: ["layout.export", "layout.return-map"] },
  ] },
  { label: "Feature Layer", contextual: true, groups: [
    { label: "Drawing", ids: ["pro.symbology", "pro.label-toggle"] },
    { label: "Selection", ids: ["pro.select-attributes", "pro.select-location", "pro.clear-selection", "pro.zoom-selection"] },
  ] },
  { label: "Labeling", contextual: true, groups: [
    { label: "Layer", ids: ["pro.label-toggle", "pro.symbology"] },
  ] },
  { label: "Table", contextual: true, groups: [
    { label: "Selection", ids: ["pro.table-select-attributes", "pro.table-zoom-selection", "pro.table-clear-selection"] },
    { label: "View", ids: ["pro.close-table"] },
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
  layoutContext?: boolean;
  onToggleMenus: () => void;
}

/** A desktop ribbon over the same commands used by the palette and shortcuts.
 * Unavailable commands are omitted; disabled commands retain their reason.
 * The original menu bar remains available for commands not promoted here.
 */
export function ProRibbon({ commands, onSearch, title, menusVisible, onToggleMenus, projectMenu, layoutContext = false }: ProRibbonProps) {
  const { t } = useTranslation();
  const ribbonId = useId();
  const [mapTab, setMapTab] = useState<string | null>(null);
  const [layoutTab, setLayoutTab] = useState<string | null>(null);
  const active = layoutContext ? layoutTab : mapTab;
  const setActive = layoutContext ? setLayoutTab : setMapTab;
  const [collapsed, setCollapsed] = useState(false);
  const commandById = new Map(commands.map((command) => [command.id, command]));
  const tabOrder = ["Project", "Map", "Layout", "Insert", "Analysis", "View", "Edit", "Imagery", "Share", "Help", "Feature Layer", "Labeling", "Data", "Table"];
  const orderedTabs = [...tabs].sort((a, b) => tabOrder.indexOf(a.label) - tabOrder.indexOf(b.label));
  const visibleTabs = orderedTabs.filter((tab) =>
    !(projectMenu && tab.label === "Project") &&
    (layoutContext ? ["Layout", "Project", "View", "Help"].includes(tab.label) : tab.label !== "Layout") &&
    (!tab.contextual || (tab.label === "Layout" ? layoutContext : tab.label === "Feature Layer" ? commandById.has("pro.symbology") : tab.label === "Labeling" ? commandById.has("pro.label-toggle") : tab.label === "Table" ? commandById.has("pro.close-table") : commandById.has("pro.attribute-table"))) &&
    tab.groups.some((group) => group.ids.some((id) => commandById.has(id))),
  );
  const activeTab = visibleTabs.find((tab) => tab.label === active);
  // A contextual tab belongs to the current selection; do not reactivate it
  // unexpectedly when a later layer exposes the same contextual commands.
  if (active !== null && !activeTab) setActive(null);
  const selected = activeTab ?? visibleTabs.find((tab) => tab.label === (layoutContext ? "Layout" : "Map")) ?? visibleTabs[0];
  const tabId = (label: string) => `${ribbonId}-${label.replaceAll(" ", "-")}`;
  const groupPanelId = `${ribbonId}-commands`;
  const CollapseIcon = collapsed ? ChevronDown : ChevronUp;

  return (
    <section className="pro-ribbon hidden shrink-0 border-b bg-card md:block" aria-label={t("proRibbon.workspace", { defaultValue: "Workspace ribbon" })}>
      <div className="pro-quick-access grid h-9 min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b bg-muted/40 px-2">
        <div className="flex min-w-0 items-center gap-0.5">
          <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={t("proRibbon.quickAccess", { defaultValue: "Quick Access" })}>
            {["project.new", "project.open-file", "project.save", "pro.undo", "pro.redo"].map((id) => {
              const command = commandById.get(id);
              if (!command) return null;
              return (
                <button key={id} type="button" title={command.disabledReason ?? command.title} aria-label={command.title} disabled={Boolean(command.disabledReason)} onClick={command.run} className="flex h-6 w-7 shrink-0 items-center justify-center rounded-sm hover:bg-accent focus-visible:outline focus-visible:outline-primary disabled:opacity-40">
                  <ProGisIcon command={command} />
                </button>
              );
            })}
          </div>
          <div className="min-w-0 truncate px-2 text-start text-xs">{title}</div>
        </div>
        <button type="button" className="pro-command-search flex h-7 w-[clamp(9rem,20vw,19rem)] items-center gap-1.5 border bg-background px-2 text-start text-xs text-muted-foreground hover:border-primary focus-visible:outline focus-visible:outline-primary" onClick={onSearch} aria-label={t("proRibbon.search", { defaultValue: "Find tools" })}>
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="flex-1 truncate">{t("proRibbon.commandSearch", { defaultValue: "Command Search" })}</span>
          <kbd className="text-[10px]">{formatShortcut({ key: "k", mod: true }, isMacPlatform())}</kbd>
        </button>
        <button type="button" className="flex items-center gap-1 justify-self-end rounded-sm px-2 py-1 text-xs hover:bg-accent focus-visible:outline focus-visible:outline-primary" aria-expanded={menusVisible} onClick={onToggleMenus}>
          <Menu className="h-3.5 w-3.5" aria-hidden="true" />
          {t("proRibbon.menus", { defaultValue: "All menus" })}
        </button>
      </div>
      <div className="pro-ribbon-tabs flex min-w-0 items-center border-b bg-muted/30">
        {projectMenu && <div className="pro-project-tab shrink-0">{projectMenu}</div>}
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto" role="tablist" aria-label={t("proRibbon.tabs", { defaultValue: "Ribbon tabs" })} onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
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
          setActive(visibleTabs[next].label);
        }}>
          {visibleTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              data-contextual={tab.contextual || undefined}
              role="tab"
              id={tabId(tab.label)}
              aria-selected={selected?.label === tab.label}
              aria-controls={selected?.label === tab.label ? groupPanelId : undefined}
              tabIndex={selected?.label === tab.label ? 0 : -1}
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
          aria-controls={selected ? groupPanelId : undefined}
          aria-label={collapsed ? t("proRibbon.expand", { defaultValue: "Expand ribbon" }) : t("proRibbon.collapse", { defaultValue: "Collapse ribbon" })}
          onClick={() => setCollapsed((value) => !value)}
        >
          <CollapseIcon className="h-4 w-4" />
        </button>
      </div>
      {selected && (
        <div id={groupPanelId} role="tabpanel" aria-labelledby={tabId(selected.label)} hidden={collapsed}>
          {!collapsed && <div className="pro-ribbon-groups flex min-w-0 items-stretch overflow-x-auto px-1 py-1">
          {selected.groups.map((group) => {
            const items = group.ids.flatMap((id) => {
              const command = commandById.get(id);
              return command ? [command] : [];
            });
            if (!items.length) return null;
            return (
              <div key={group.label} className="pro-tool-group flex shrink-0 flex-col justify-between border-e px-1.5" role="group" aria-label={t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}>
                <div className="flex items-stretch gap-0.5">
                  {(() => {
                    if (group.menu) {
                      const label = t("proRibbon.paneSets", { defaultValue: group.menu });
                      return <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" className="pro-ribbon-command flex h-[72px] w-[64px] flex-col items-center gap-1 border border-transparent px-1 py-1.5 text-[11px] leading-tight hover:border-primary/30 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                            <ProGisIcon command={items[0]} large />
                            <span>{label}</span>
                            <ChevronDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="pro-pane-sets-menu min-w-40">
                          {items.map((item) => <DropdownMenuItem key={item.id} disabled={Boolean(item.disabledReason)} title={item.disabledReason} onSelect={() => item.run()}>
                            <ProGisIcon command={item} />{item.title}
                          </DropdownMenuItem>)}
                        </DropdownMenuContent>
                      </DropdownMenu>;
                    }
                    const big = items.filter((command) => primaryCommands.has(command.id));
                    const small = items.filter((command) => !primaryCommands.has(command.id));
                    // Keep primary commands in the original order and stack the
                    // remaining commands in columns of three.
                    const large = big.length ? big : items.length <= 3 ? items : [];
                    const compact = big.length ? small : items.length <= 3 ? [] : items;
                    const renderCommand = (command: Command, large: boolean) => {
                      const label = command.id === "pro.table-clear-selection"
                        ? t("proRibbon.clearSelectionShort", { defaultValue: "Clear selection" })
                        : command.id === "pro.close-table"
                          ? t("proRibbon.closeTableShort", { defaultValue: "Close table" })
                          : command.title;
                      const alternatives = large && command.id === "add.vector"
                        ? ["add.raster", "add.geoparquet", "add.flatgeobuf", "add.pmtiles", "add.stac"]
                          .filter((id) => !group.ids.includes(id))
                          .flatMap((id) => {
                            const entry = commandById.get(id);
                            return entry ? [entry] : [];
                          })
                        : [];
                      const action = (
                        <button key={command.id} type="button" disabled={Boolean(command.disabledReason)}
                          data-ribbon-size={large ? "large" : "small"} aria-label={label !== command.title ? command.title : undefined}
                          title={command.disabledReason ?? command.detail ?? command.title} onClick={command.run}
                          className={`pro-ribbon-command flex shrink-0 items-center border border-transparent text-[11px] leading-tight text-foreground hover:border-primary/30 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${large ? "h-[72px] w-[64px] flex-col justify-start gap-1 px-1 py-1.5 text-center" : "h-[23px] max-w-[144px] justify-start gap-1 px-1 text-start"}`}>
                          <ProGisIcon command={command} large={large} />
                          <span className={large ? "line-clamp-2" : "truncate"}>{label}</span>
                        </button>
                      );
                      if (!alternatives.length) return action;
                      return <div key={command.id} className="flex h-[72px] flex-col border border-transparent hover:border-primary/30 [&>button:first-child]:h-[51px] [&>button:first-child]:py-0.5">{action}<DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="flex h-5 w-full items-center justify-center hover:bg-accent" aria-label={t("proRibbon.addDataOptions",{defaultValue:"More add data options"})}><ChevronDown className="h-3.5 w-3.5"/></button></DropdownMenuTrigger><DropdownMenuContent align="start">{alternatives.map(item=><DropdownMenuItem key={item.id} disabled={Boolean(item.disabledReason)} onSelect={()=>item.run()}><ProGisIcon command={item}/>{item.title}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div>;
                    };
                    return <>{large.map((command) => renderCommand(command, true))}{compact.length > 0 && <div className="grid grid-flow-col auto-cols-max grid-rows-3 gap-x-1 gap-y-0.5">{compact.map((command) => renderCommand(command, false))}</div>}</>;
                  })()}
                </div>
                <div className="pro-tool-caption pt-0.5 text-center text-[10px] leading-4 text-muted-foreground">
                  {t(`proRibbon.group.${group.label}`, { defaultValue: group.label })}
                </div>
              </div>
            );
          })}
          {selected.label === "Labeling" && <ProLabelingControls />}
          </div>}
        </div>
      )}
    </section>
  );
}
