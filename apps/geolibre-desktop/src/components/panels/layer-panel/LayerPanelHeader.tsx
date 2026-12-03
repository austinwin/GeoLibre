import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { IDENTIFY_ALL_LAYERS_ID, PLANET_SWITCHER_OPTIONS, useAppStore } from "@geolibre/core";
import type { EllipsoidId } from "@geolibre/core";
import { BASEMAP_CONTROL_PLUGIN_ID, GEO_EDITOR_PLUGIN_ID } from "@geolibre/plugins/plugin-ids";
import type { MapEngine } from "@geolibre/map";
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  cn,
} from "@geolibre/ui";
import {
  Eye,
  EyeOff,
  FolderPlus,
  Map as MapIcon,
  MoreHorizontal,
  MousePointerClick,
  PanelLeftClose,
} from "lucide-react";
import { createAppAPI, usePluginRegistry } from "../../../hooks/usePlugins";
import { useTouchUi } from "../../../hooks/useTouchUi";
import { PLANET_SWITCHER_LABEL_KEYS } from "../../../lib/planet-labels";

type PluginRegistry = ReturnType<typeof usePluginRegistry>;

interface LayerPanelHeaderProps {
  mapControllerRef: RefObject<MapEngine | null>;
  /** The celestial body the active basemap belongs to, if any. */
  selectedPlanet: EllipsoidId | undefined;
  togglePlanet: (body: EllipsoidId, selected: boolean) => void;
  isPluginActive: PluginRegistry["isActive"];
  togglePlugin: PluginRegistry["toggle"];
  onCreateGroup: () => void;
  allLayersVisible: boolean;
  onToggleAllLayers: () => void;
  /** Id of the layer in a geometry-edit session, which disables Identify. */
  geometryEditLayerId: string | null;
  identifyLayerId: string | null;
  compactLayerList: boolean;
  onSetCompactLayerList: (compact: boolean) => void;
  onCollapse: () => void;
}

/** The Layers panel title bar and its toolbar buttons. */
export function LayerPanelHeader({
  mapControllerRef,
  selectedPlanet,
  togglePlanet,
  isPluginActive,
  togglePlugin,
  onCreateGroup,
  allLayersVisible,
  onToggleAllLayers,
  geometryEditLayerId,
  identifyLayerId,
  compactLayerList,
  onSetCompactLayerList,
  onCollapse,
}: LayerPanelHeaderProps) {
  const { t } = useTranslation();
  const setIdentifyLayer = useAppStore((s) => s.setIdentifyLayer);
  const { touchUi } = useTouchUi();

  if (touchUi) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b px-3 py-1">
        <span className="min-w-0 truncate text-sm font-semibold">{t("sharedRail.layers")}</span>
        <div className="ms-auto flex flex-wrap items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            title={t("layers.basemaps")}
            aria-label={t("layers.basemaps")}
            aria-pressed={isPluginActive(BASEMAP_CONTROL_PLUGIN_ID)}
            onClick={() => togglePlugin(BASEMAP_CONTROL_PLUGIN_ID, createAppAPI(mapControllerRef))}
          >
            <MapIcon
              className={cn("h-4 w-4", isPluginActive(BASEMAP_CONTROL_PLUGIN_ID) && "text-primary")}
            />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            title={t("layers.identifyVisibleLayersHint")}
            aria-label={t("layers.identifyVisibleLayers")}
            aria-pressed={identifyLayerId === IDENTIFY_ALL_LAYERS_ID}
            disabled={geometryEditLayerId !== null}
            onClick={() =>
              setIdentifyLayer(
                identifyLayerId === IDENTIFY_ALL_LAYERS_ID ? null : IDENTIFY_ALL_LAYERS_ID,
              )
            }
          >
            <MousePointerClick
              className={cn(
                "h-4 w-4",
                identifyLayerId === IDENTIFY_ALL_LAYERS_ID && "text-primary",
              )}
            />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11"
                title={t("mobileShell.tabs.more")}
                aria-label={t("mobileShell.tabs.more")}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onCreateGroup}>
                <FolderPlus className="me-2 h-4 w-4" />
                {t("layers.newGroup")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onToggleAllLayers}>
                {allLayersVisible ? (
                  <EyeOff className="me-2 h-4 w-4" />
                ) : (
                  <Eye className="me-2 h-4 w-4" />
                )}
                {allLayersVisible ? t("layers.hideAllLayers") : t("layers.showAllLayers")}
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem
                checked={isPluginActive(GEO_EDITOR_PLUGIN_ID)}
                onCheckedChange={() =>
                  togglePlugin(GEO_EDITOR_PLUGIN_ID, createAppAPI(mapControllerRef))
                }
              >
                {t("layers.geoEditor")}
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={compactLayerList}
                onCheckedChange={(checked) => onSetCompactLayerList(Boolean(checked))}
              >
                {t("layers.compactView")}
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t("planetSwitcher.label")}</DropdownMenuLabel>
              {PLANET_SWITCHER_OPTIONS.map((option) => (
                <DropdownMenuCheckboxItem
                  key={option.ellipsoidId}
                  checked={selectedPlanet === option.ellipsoidId}
                  onCheckedChange={(checked) => togglePlanet(option.ellipsoidId, checked)}
                >
                  {t(PLANET_SWITCHER_LABEL_KEYS[option.ellipsoidId])}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            title={t("layers.collapse")}
            aria-label={t("layers.collapse")}
            onClick={onCollapse}
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }
  // The header row wraps (flex-wrap) instead of overflowing, since the panel
  // can be resized down to MIN_SIDE_PANEL_WIDTH (usePanelResize.ts).
  return (
    <div className="pro-contents-title flex flex-wrap items-center justify-between gap-x-2 border-b px-3 py-1.5">
      <span className="text-sm font-semibold">{t("proRibbon.contents", { defaultValue: "Contents" })}</span>
      <div className="ms-auto flex flex-wrap items-center justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7"
              title={t("proContents.options", { defaultValue: "Contents options" })}
              aria-label={t("proContents.options", { defaultValue: "Contents options" })}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onCreateGroup}>
              <FolderPlus className="me-2 size-4" />
              {t("proContents.newGroup", { defaultValue: "New Group Layer" })}
            </DropdownMenuItem>
            <DropdownMenuCheckboxItem checked={compactLayerList} onCheckedChange={(value) => onSetCompactLayerList(value === true)}>
              {t("layers.compactView")}
            </DropdownMenuCheckboxItem>
            <DropdownMenuItem onSelect={onToggleAllLayers}>
              {allLayersVisible ? <EyeOff className="me-2 size-4" /> : <Eye className="me-2 size-4" />}
              {allLayersVisible ? t("layers.hideAllLayers") : t("layers.showAllLayers")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={isPluginActive(BASEMAP_CONTROL_PLUGIN_ID)}
              onCheckedChange={() => togglePlugin(BASEMAP_CONTROL_PLUGIN_ID, createAppAPI(mapControllerRef))}>
              {t("layers.basemaps")}
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={isPluginActive(GEO_EDITOR_PLUGIN_ID)}
              onCheckedChange={() => togglePlugin(GEO_EDITOR_PLUGIN_ID, createAppAPI(mapControllerRef))}>
              {t("layers.geoEditor")}
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={identifyLayerId === IDENTIFY_ALL_LAYERS_ID} disabled={geometryEditLayerId !== null}
              onCheckedChange={(value) => setIdentifyLayer(value ? IDENTIFY_ALL_LAYERS_ID : null)}>
              {t("layers.identifyVisibleLayers")}
            </DropdownMenuCheckboxItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>{t("planetSwitcher.label")}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {PLANET_SWITCHER_OPTIONS.map((option) => (
                  <DropdownMenuCheckboxItem
                    key={option.ellipsoidId}
                    checked={selectedPlanet === option.ellipsoidId}
                    onCheckedChange={(checked) => togglePlanet(option.ellipsoidId, checked)}
                  >
                    {t(PLANET_SWITCHER_LABEL_KEYS[option.ellipsoidId])}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          title={t("layers.collapse")}
          aria-label={t("layers.collapse")}
          onClick={onCollapse}
        >
          <PanelLeftClose className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
