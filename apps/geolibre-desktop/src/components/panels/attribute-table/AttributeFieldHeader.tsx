import type { MouseEvent, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DropdownMenuItem, DropdownMenuSeparator } from "@geolibre/ui";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { ContentsContextMenu, useContentsContextMenu } from "../layer-panel/ContentsContextMenu";
import type { SortDirection } from "./table-layout";

export function AttributeFieldHeader({ caption, label, sortHint, hasSort, onSort, onSetSort, onClearSort, resizeHandle, management }: {
  caption: ReactNode;
  label: string;
  sortHint: string;
  hasSort: boolean;
  onSort: (event: MouseEvent<HTMLButtonElement>) => void;
  onSetSort: (direction: SortDirection) => void;
  onClearSort: () => void;
  resizeHandle: ReactNode;
  management?: ReactNode;
}) {
  const { t } = useTranslation();
  const menu = useContentsContextMenu();
  return (
    <div className="relative flex h-full min-h-6 items-center">
      <button type="button" data-pro-field-caption="" title={sortHint}
        className="flex h-full min-w-0 flex-1 items-center gap-1 pe-1 text-start font-medium"
        onClick={onSort} onContextMenu={menu.onContextMenu} onKeyDown={menu.onKeyDown}>{caption}</button>
      <ContentsContextMenu menu={menu} label={t("attributeTable.manageFieldAria", { name: label })} anchorOnly={!management}>
        <DropdownMenuItem onSelect={() => onSetSort("asc")}>
          <ArrowUp className="me-2 size-3.5" />{t("proTable.sortAscending", { defaultValue: "Sort Ascending" })}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onSetSort("desc")}>
          <ArrowDown className="me-2 size-3.5" />{t("proTable.sortDescending", { defaultValue: "Sort Descending" })}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasSort} onSelect={onClearSort}>
          <X className="me-2 size-3.5" />{t("proTable.clearFieldSort", { defaultValue: "Clear This Sort" })}
        </DropdownMenuItem>
        {management && <><DropdownMenuSeparator />{management}</>}
      </ContentsContextMenu>
      {resizeHandle}
    </div>
  );
}
