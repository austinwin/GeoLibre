import { type MouseEvent as ReactMouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@geolibre/core";
import type { LayerGroup } from "@geolibre/core";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@geolibre/ui";
import {
  ArrowDownAZ,
  ArrowDownZA,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Square,
  SquareCheck,
  Folder,
  FolderMinus,
  FolderPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { openAddData } from "../../layout/add-data/open-add-data";
import type { ADD_DATA_DIALOG_SOURCES } from "./layer-panel-utils";
import { ContentsContextMenu, useContentsContextMenu } from "./ContentsContextMenu";
import { LayerOpacitySlider } from "./LayerOpacitySlider";
import type { LayerRename } from "./useLayerRename";

interface LayerGroupHeaderProps {
  group: LayerGroup;
  compactLayerList: boolean;
  /** Search reveals matches without changing the saved collapse state. */
  forceExpanded?: boolean;
  /** Nesting depth of the group, in rem of inline-start indent. */
  depth: number;
  selected: boolean;
  onSelect: () => void;
  /** Whether a dragged layer is hovering this header. */
  isDropTarget: boolean;
  moveability: { up: boolean; down: boolean } | undefined;
  sortability: { asc: boolean; desc: boolean } | undefined;
  /** Groups this one can be moved into (not itself or a descendant). */
  moveTargets: LayerGroup[];
  /** The Add Data sources offered by "Add data to group". */
  addDataGroupSources: typeof ADD_DATA_DIALOG_SOURCES;
  rename: Pick<
    LayerRename,
    | "editingGroupId"
    | "editingGroupName"
    | "setEditingGroupName"
    | "beginGroupRename"
    | "commitGroupRename"
    | "cancelGroupRename"
  >;
}

/** A group (folder) header row in the layer list, with its actions menu. */
export function LayerGroupHeader({
  group,
  compactLayerList,
  forceExpanded = false,
  depth,
  selected,
  onSelect,
  isDropTarget,
  moveability,
  sortability,
  moveTargets,
  addDataGroupSources,
  rename,
}: LayerGroupHeaderProps) {
  const { i18n, t } = useTranslation();
  const removeLayerGroup = useAppStore((s) => s.removeLayerGroup);
  const setLayerGroupVisibility = useAppStore((s) => s.setLayerGroupVisibility);
  const setLayerGroupOpacity = useAppStore((s) => s.setLayerGroupOpacity);
  const toggleLayerGroupCollapsed = useAppStore((s) => s.toggleLayerGroupCollapsed);
  const moveLayerGroupToGroup = useAppStore((s) => s.moveLayerGroupToGroup);
  const reorderLayerGroup = useAppStore((s) => s.reorderLayerGroup);
  const sortLayerGroup = useAppStore((s) => s.sortLayerGroup);
  const {
    editingGroupId,
    editingGroupName,
    setEditingGroupName,
    beginGroupRename,
    commitGroupRename,
    cancelGroupRename,
  } = rename;
  const context = useContentsContextMenu(onSelect);
  const collapsed = group.collapsed && !forceExpanded;
  return (
    <div
      data-group-header=""
      data-pro-selected={selected || undefined}
      data-pro-drop-target={isDropTarget || undefined}
      onContextMenu={(event) => { if (editingGroupId !== group.id) context.onContextMenu(event, event.currentTarget.querySelector<HTMLElement>("[data-pro-group-select]")); }}
      data-testid="layer-group-header"
      data-group-name={group.name}
      data-group-id={group.id}
      // Its level in the layer list's hierarchy; the expanded state is on
      // the collapse toggle, which is where a listitem may carry it.
      role="listitem"
      aria-level={depth + 1}
      className={`w-full min-w-0 max-w-full rounded-md border transition-colors ${
        compactLayerList ? "px-2 py-0.5" : "p-2"
      } ${
        isDropTarget
          ? "border-primary bg-primary/10"
          : "border-border bg-muted/30 hover:border-muted-foreground/40"
      }`}
      style={{
        marginInlineStart: `${depth}rem`,
        width: `calc(100% - ${depth}rem)`,
      }}
    >
      <div className="pro-contents-row flex min-w-0 items-center gap-1">
        <button
          type="button"
          className="rounded p-0.5 text-muted-foreground hover:bg-muted"
          title={collapsed ? t("layers.expandGroup") : t("layers.collapseGroup")}
          aria-label={collapsed ? t("layers.expandGroup") : t("layers.collapseGroup")}
          aria-expanded={!collapsed}
          disabled={forceExpanded}
          onClick={(e) => {
            e.stopPropagation();
            toggleLayerGroupCollapsed(group.id);
          }}
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          className="rounded p-0.5 hover:bg-muted"
          title={group.visible ? t("layers.hideGroup") : t("layers.showGroup")}
          aria-label={group.visible ? t("layers.hideGroup") : t("layers.showGroup")}
          aria-pressed={group.visible}
          onClick={(e) => {
            e.stopPropagation();
            setLayerGroupVisibility(group.id, !group.visible);
          }}
        >
          {group.visible ? <SquareCheck className="size-3.5" /> : <Square className="size-3.5 text-muted-foreground" />}
        </button>
        {editingGroupId === group.id ? (
          <input
            autoFocus
            type="text"
            className="flex-1 min-w-0 rounded border border-input bg-background px-1 py-0.5 text-sm font-semibold outline-none focus:ring-1 focus:ring-ring"
            value={editingGroupName}
            aria-label={t("layers.renameNamed", { name: group.name })}
            onChange={(e) => setEditingGroupName(e.target.value)}
            onClick={(e: ReactMouseEvent) => e.stopPropagation()}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commitGroupRename}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") {
                e.preventDefault();
                commitGroupRename();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelGroupRename();
              }
            }}
          />
        ) : (
          <button
            type="button"
            data-pro-group-select=""
            aria-pressed={selected}
            onClick={onSelect}
            className="min-w-0 flex-1 truncate text-start text-sm font-normal"
            onKeyDown={(event) => {
              context.onKeyDown(event);
              if (event.key === "F2") { event.preventDefault(); beginGroupRename(group); }
            }}
            title={`${group.name}\n${t("layers.doubleClickToRename")}`}
            onDoubleClick={(e: ReactMouseEvent) => {
              e.stopPropagation();
              beginGroupRename(group);
            }}
          >
            {group.name}
          </button>
        )}
        <ContentsContextMenu menu={context} label={t("layers.groupActions")}>
            <DropdownMenuItem onSelect={() => {
              const state = useAppStore.getState();
              const id = state.addLayerGroup(undefined, undefined, group.id);
              if (group.collapsed) toggleLayerGroupCollapsed(group.id);
              const child = useAppStore.getState().layerGroups.find((item) => item.id === id);
              if (child) { context.skipRestoreFocus(); beginGroupRename(child); }
            }}>
              <FolderPlus className="me-2 size-3.5" />
              {t("proContents.newGroup", { defaultValue: "New Group Layer" })}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => { context.skipRestoreFocus(); beginGroupRename(group); }}
            >
              <Pencil className="me-2 h-3.5 w-3.5" />
              {t("layers.renameGroup")}
            </DropdownMenuItem>
            {addDataGroupSources.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FolderPlus className="h-3.5 w-3.5" />
                  {t("layers.addDataToGroup")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {addDataGroupSources.map((entry) => (
                    <DropdownMenuItem
                      key={entry.id}
                      onSelect={() => openAddData(entry.id, { groupId: group.id })}
                    >
                      {t(entry.labelKey)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {moveTargets.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Folder className="h-3.5 w-3.5" />
                  {t("layers.moveToGroup")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {moveTargets.map((target) => (
                    <DropdownMenuItem
                      key={target.id}
                      disabled={group.parentId === target.id}
                      onSelect={() => moveLayerGroupToGroup(group.id, target.id)}
                    >
                      {target.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {group.parentId && (
              <DropdownMenuItem onSelect={() => moveLayerGroupToGroup(group.id, null)}>
                <FolderMinus className="me-2 h-3.5 w-3.5" />
                {t("layers.removeFromGroup")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={!moveability?.up}
              onSelect={() => {
                reorderLayerGroup(group.id, "up");
              }}
            >
              <ChevronUp className="me-2 h-3.5 w-3.5" />
              {t("layers.moveGroupUp")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!moveability?.down}
              onSelect={() => {
                reorderLayerGroup(group.id, "down");
              }}
            >
              <ChevronDown className="me-2 h-3.5 w-3.5" />
              {t("layers.moveGroupDown")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!sortability?.asc}
              onSelect={() => {
                sortLayerGroup(group.id, "asc", i18n.language);
              }}
            >
              <ArrowDownAZ className="me-2 h-3.5 w-3.5" />
              {t("layers.sortGroupAscending")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!sortability?.desc}
              onSelect={() => {
                sortLayerGroup(group.id, "desc", i18n.language);
              }}
            >
              <ArrowDownZA className="me-2 h-3.5 w-3.5" />
              {t("layers.sortGroupDescending")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                removeLayerGroup(group.id);
              }}
            >
              <FolderMinus className="me-2 h-3.5 w-3.5" />
              {t("layers.ungroupKeepLayers")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onSelect={() => {
                removeLayerGroup(group.id, { removeChildren: true });
              }}
            >
              <Trash2 className="me-2 h-3.5 w-3.5" />
              {t("layers.deleteGroupAndLayers")}
            </DropdownMenuItem>
        </ContentsContextMenu>
      </div>
      {!collapsed && !compactLayerList && (
        <LayerOpacitySlider
          label={t("layers.groupOpacity")}
          ariaLabel={t("layers.groupOpacityAria", { name: group.name })}
          value={group.opacity}
          onChange={(v) => setLayerGroupOpacity(group.id, v)}
        />
      )}
    </div>
  );
}
