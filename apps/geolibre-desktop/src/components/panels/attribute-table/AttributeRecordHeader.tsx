import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { DropdownMenuItem } from "@geolibre/ui";
import { Copy, Crosshair, MousePointerSquareDashed } from "lucide-react";
import { ContentsContextMenu, useContentsContextMenu } from "../layer-panel/ContentsContextMenu";

interface AttributeRecordHeaderProps {
  number: number;
  current: boolean;
  selected: boolean;
  reviewingSelection: boolean;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  onToggleSelection: () => void;
  onToggleHighlight: () => void;
  onZoom?: () => void;
  onCopy: () => void;
}

/** A row selector is separate from attribute cells, including while editing. */
export function AttributeRecordHeader({ number, current, selected, reviewingSelection,
  onSelect, onToggleSelection, onToggleHighlight, onZoom, onCopy }: AttributeRecordHeaderProps) {
  const { t } = useTranslation();
  const menu = useContentsContextMenu();
  return (
    <th scope="row" className="pro-record-header sticky start-0 z-[1] p-0" data-current={current || undefined}>
      <button
        type="button"
        className="pro-record-number flex min-h-5 w-full items-center justify-end pe-1.5 font-normal tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        aria-label={t("proTable.recordNumber", { defaultValue: "Record {{number}}", number })}
        aria-pressed={selected}
        aria-current={current ? "true" : undefined}
        onClick={(event) => { event.stopPropagation(); onSelect(event); }}
        onContextMenu={menu.onContextMenu}
        onKeyDown={menu.onKeyDown}
      >
        {number}
      </button>
      <ContentsContextMenu menu={menu} label={t("proTable.recordActions", { defaultValue: "Record actions" })} anchorOnly>
        <DropdownMenuItem onSelect={onToggleSelection}>
          <MousePointerSquareDashed className="me-2 size-3.5" />
          {selected ? t("proTable.unselectRecord", { defaultValue: "Unselect" }) : t("proTable.selectRecord", { defaultValue: "Select" })}
        </DropdownMenuItem>
        {reviewingSelection && <DropdownMenuItem onSelect={onToggleHighlight}>
          {t("proTable.highlightRecord", { defaultValue: "Toggle highlight" })}
        </DropdownMenuItem>}
        {onZoom && <DropdownMenuItem onSelect={onZoom}>
          <Crosshair className="me-2 size-3.5" />{t("proTable.zoomRecord", { defaultValue: "Zoom To Record" })}
        </DropdownMenuItem>}
        <DropdownMenuItem onSelect={onCopy}>
          <Copy className="me-2 size-3.5" />{t("proTable.copyRecord", { defaultValue: "Copy Record" })}
        </DropdownMenuItem>
      </ContentsContextMenu>
    </th>
  );
}
