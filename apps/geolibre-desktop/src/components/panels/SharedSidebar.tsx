import { collapseRightPanel, getRightPanel, openRightPanel } from "@geolibre/plugins/runtime";
import { cn } from "@geolibre/ui";
import { PanelRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRightPanelState } from "../../hooks/useRightPanels";
import { isImageSource } from "../../lib/icon-source";
import { PluginRightPanel } from "./PluginRightPanel";

/** Which built-in sidebar the plugin panel shares its rail with. */
type SharedSide = "layers" | "style";

interface SharedSidebarProps {
  /** Layers (left) or Style (right) sidebar surface. */
  side: SharedSide;
  /** Desktop authoring uses tabs below the expanded pane. */
  professionalDock?: boolean;
  /** Id of the active plugin panel docked with `replace-layers`/`replace-style`. */
  pluginId: string;
  /** Other enabled panels merged into this same shared rail. */
  additionalPanelIds?: string[];
  /** The active panel's shared content host (see {@link PluginRightPanel}). */
  pluginContentEl: HTMLElement;
  /** Shared plugin-panel width in px, owned by the shell. */
  pluginWidth: number;
  /** Update the shared plugin-panel width. */
  onPluginWidthChange: (width: number) => void;
  /** Whether the built-in panel (Layers/Style) is part of this layout. */
  builtinVisible: boolean;
  /** A shell-level request to reveal the built-in pane, if available. */
  builtinOpenRequest?: number;
  /** Rail-entry title for the built-in panel (e.g. "Layers", "Style"). */
  builtinTitle: string;
  /** Rail-entry icon for the built-in panel. */
  builtinIcon: ReactNode;
  /**
   * Force the built-in panel collapsed regardless of the user's opt-in,
   * mirroring its standalone `autoCollapse` triggers (the notebook or a story-map
   * presentation claiming the workspace). The panel restores to its opted-in
   * state when this clears, matching the standalone panel's behavior.
   */
  forceBuiltinCollapsed: boolean;
  /**
   * Start with the built-in panel expanded (and the plugin panel a collapsed
   * rail entry) instead of the default "plugin is the active workspace" layout.
   * Used for the Browser panel, which docks here on by default but should not
   * bury the Layers panel — it starts as a collapsed entry beside expanded
   * Layers. Only sets the initial state; the user's later toggles win.
   */
  initialBuiltinExpanded?: boolean;
  /** Render the built-in panel with controlled collapse. */
  renderBuiltin: (args: {
    collapsed: boolean;
    onCollapsedChange: (collapsed: boolean) => void;
  }) => ReactNode;
}

interface RailEntry {
  id: string;
  title: string;
  icon: ReactNode;
  /** Whether this entry's panel is currently expanded. */
  active: boolean;
  /** Toggle the entry: expand it, or collapse it when already expanded. */
  onToggle: () => void;
}

/**
 * The shared-sidebar surface for the `replace-layers` / `replace-style` docking
 * modes.
 *
 * When a plugin panel docks with `dock: "replace-layers"` (or `"replace-style"`)
 * it shares the Layers (left) or Style (right) sidebar area instead of appearing
 * as a separate rail beside it. This renders a single rail on that edge listing
 * both the plugin panel and the built-in panel; selecting one expands it while
 * the other stays as a rail entry. The two are mutually exclusive, so the user
 * never sees two adjacent rails (issue #765).
 *
 * The built-in panel starts collapsed so the plugin reads as the active
 * workspace; the user can expand it at any time (which collapses the plugin) and
 * vice versa. Both child panels stay mounted while collapsed (they render nothing
 * via their `hideOwnRail`/shared-rail modes) so their state survives toggling.
 */
export function SharedSidebar({
  side,
  professionalDock = false,
  pluginId,
  additionalPanelIds = [],
  pluginContentEl,
  pluginWidth,
  onPluginWidthChange,
  builtinVisible,
  builtinOpenRequest = 0,
  builtinTitle,
  builtinIcon,
  forceBuiltinCollapsed,
  initialBuiltinExpanded = false,
  renderBuiltin,
}: SharedSidebarProps) {
  const { t } = useTranslation();
  const { activeId, collapsed } = useRightPanelState();
  // The built-in panel is collapsed by default while the plugin is active; the
  // user opts it in. This resets when the sidebar unmounts (the plugin closes),
  // which is the desired "collapsed by default" behavior on reopen.
  const [builtinOptedIn, setBuiltinOptedIn] = useState(initialBuiltinExpanded);

  const panelIds = additionalPanelIds.includes(pluginId)
    ? additionalPanelIds
    : [...additionalPanelIds, pluginId];
  const activeSharedPanelId = activeId && panelIds.includes(activeId) ? activeId : null;
  const pluginExpanded = activeSharedPanelId !== null && !collapsed;
  const lastBuiltinOpenRequest = useRef(builtinOpenRequest);
  useEffect(() => {
    if (lastBuiltinOpenRequest.current === builtinOpenRequest) return;
    lastBuiltinOpenRequest.current = builtinOpenRequest;
    if (!builtinVisible || forceBuiltinCollapsed) return;
    setBuiltinOptedIn(true);
    if (activeSharedPanelId) collapseRightPanel(activeSharedPanelId);
  }, [activeSharedPanelId, builtinOpenRequest, builtinVisible, forceBuiltinCollapsed]);
  // The plugin displaces the built-in panel: one shared surface, one expanded
  // panel at a time. `forceBuiltinCollapsed` gates this too (it only gates, never
  // clears the opt-in, so the panel restores when the trigger lifts).
  const builtinExpanded =
    builtinVisible && !pluginExpanded && builtinOptedIn && !forceBuiltinCollapsed;

  // Switching back to the plugin forgets the built-in opt-in, so a later collapse
  // of the plugin lands on the shared rail (both collapsed) rather than
  // surprising the user by auto-expanding the built-in panel.
  const expandPlugin = (id: string) => {
    setBuiltinOptedIn(false);
    openRightPanel(id);
  };
  const collapsePlugin = () => {
    if (activeSharedPanelId) collapseRightPanel(activeSharedPanelId);
  };
  const expandBuiltin = () => {
    setBuiltinOptedIn(true);
    // Collapse the plugin so it yields the surface to the built-in panel.
    collapsePlugin();
  };
  const collapseBuiltin = () => setBuiltinOptedIn(false);

  const entries: RailEntry[] = panelIds.map((id) => {
    const panel = getRightPanel(id);
    const icon =
      panel?.icon && isImageSource(panel.icon) ? (
        <img src={panel.icon} alt="" className="h-4 w-4 object-contain" />
      ) : (
        <PanelRight className="h-4 w-4" />
      );
    const expanded = activeId === id && !collapsed;
    return {
      id,
      title: panel?.title ?? id,
      icon,
      active: expanded,
      onToggle: expanded ? collapsePlugin : () => expandPlugin(id),
    };
  });
  if (builtinVisible) {
    entries.push({
      // Namespaced so the built-in entry's React key cannot collide with a plugin
      // id (plugin ids are arbitrary strings).
      id: "__builtin__",
      title: builtinTitle,
      icon: builtinIcon,
      active: builtinExpanded,
      onToggle: builtinExpanded ? collapseBuiltin : expandBuiltin,
    });
  }

  const pluginPanel = (
    // Renders the plugin content when expanded, nothing (but stays mounted) when
    // collapsed.
    <PluginRightPanel
      dock={side === "layers" ? "replace-layers" : "replace-style"}
      contentEl={pluginContentEl}
      width={pluginWidth}
      onWidthChange={onPluginWidthChange}
    />
  );
  // The built-in panel stays mounted across toggles; `hideOwnRail` makes it
  // render nothing while collapsed so only the shared rail shows.
  const builtinPanel = builtinVisible
    ? renderBuiltin({
        collapsed: !builtinExpanded,
        onCollapsedChange: (next) => {
          if (next) collapseBuiltin();
          else expandBuiltin();
        },
      })
    : null;

  // The Layers rail sits on the far-left edge (border on its right); the Style
  // rail on the far-right edge (border on its left).
  const dockTabs = professionalDock && side === "style" && (pluginExpanded || builtinExpanded);
  const rail = (
    <aside
      aria-label={dockTabs ? t("proDock.openPanes", { defaultValue: "Docked panes" }) : t("sharedRail.label")}
      onKeyDown={dockTabs ? (event) => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const buttons = [...event.currentTarget.querySelectorAll("button")];
        const index = buttons.findIndex((button) => button === event.target);
        if (index < 0) return;
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const step = (event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
        let next: number;
        switch (event.key) {
          case "Home": next = 0; break;
          case "End": next = buttons.length - 1; break;
          case "ArrowLeft":
          case "ArrowRight": next = (index + step + buttons.length) % buttons.length; break;
          default: return;
        }
        event.preventDefault();
        buttons[next].focus();
      } : undefined}
      className={dockTabs ? "pro-dock-tabs" : cn(
        "flex w-full shrink-0 items-center gap-1 border-t bg-card px-2 py-1 md:h-auto md:w-11 md:flex-col md:border-t-0 md:px-0 md:py-2",
        side === "layers" ? "md:border-e" : "md:border-s",
      )}
    >
      {entries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          aria-pressed={entry.active}
          title={
            entry.active
              ? dockTabs ? entry.title : t("sharedRail.collapse", { title: entry.title })
              : t("sharedRail.expand", { title: entry.title })
          }
          aria-label={
            entry.active
              ? dockTabs ? entry.title : t("sharedRail.collapse", { title: entry.title })
              : t("sharedRail.expand", { title: entry.title })
          }
          onClick={dockTabs && entry.active ? undefined : entry.onToggle}
          className={dockTabs ? "pro-dock-tab" : cn(
            "flex items-center gap-2 rounded px-1.5 py-1.5 md:flex-col md:px-1 md:py-2",
            entry.active
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
          )}
        >
          {entry.icon}
          <span className={dockTabs ? "truncate" : "text-[10px] font-semibold uppercase tracking-wide md:[writing-mode:vertical-rl] md:rotate-180"}>
            {entry.title}
          </span>
        </button>
      ))}
    </aside>
  );

  // Layers side: rail on the far left, then the expanded panel toward the map.
  // Style side: expanded panel, then the rail on the far right.
  if (professionalDock && side === "style") {
    return (
      <div className="pro-dock-stack" data-dock-expanded={dockTabs || undefined}
        style={pluginExpanded ? { width: pluginWidth } : undefined}>
        {pluginPanel}
        {builtinPanel}
        {rail}
      </div>
    );
  }
  return side === "layers" ? (
    <>
      {rail}
      {pluginPanel}
      {builtinPanel}
    </>
  ) : (
    <>
      {pluginPanel}
      {builtinPanel}
      {rail}
    </>
  );
}
