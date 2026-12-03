import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@geolibre/ui";
import { MoreHorizontal } from "lucide-react";

/** Keep the same accessible menu for the pointer, keyboard, and overflow button. */
export function useContentsContextMenu(onContextOpen?: () => void) {
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const autofocusHandled = useRef(false);
  const restoreFrame = useRef<number | null>(null);
  const openRef = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);

  function show(target: HTMLElement, x: number, y: number) {
    if (restoreFrame.current !== null) cancelAnimationFrame(restoreFrame.current);
    autofocusHandled.current = false;
    openRef.current = true;
    returnFocus.current = target;
    onContextOpen?.();
    setPoint({ x, y });
    setOpen(true);
  }

  return {
    open,
    point,
    onOpenChange(next: boolean) {
      openRef.current = next;
      setOpen(next);
      if (!next) setPoint(null);
    },
    onContextMenu(event: MouseEvent<HTMLElement>, focusTarget?: HTMLElement | null) {
      const target = focusTarget ?? event.currentTarget;
      const keyboard = event.clientX === 0 && event.clientY === 0;
      const rect = target.getBoundingClientRect();
      event.preventDefault();
      event.stopPropagation();
      show(target, keyboard ? rect.left + 4 : event.clientX, keyboard ? rect.bottom : event.clientY);
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = event.currentTarget.getBoundingClientRect();
      show(event.currentTarget, rect.left + 4, rect.bottom);
    },
    onCloseAutoFocus(event: Event) {
      // A delayed close from the previous menu must not steal focus after
      // the same row has already been reopened by the keyboard.
      if (openRef.current) { event.preventDefault(); return; }
      if (autofocusHandled.current) {
        autofocusHandled.current = false;
        event.preventDefault();
        return;
      }
      const target = returnFocus.current;
      if (!target) return;
      returnFocus.current = null;
      event.preventDefault();
      // Wait until the modal menu has torn down its focus scope and the
      // original row is interactive again (including animation on close).
      restoreFrame.current = requestAnimationFrame(() => {
        restoreFrame.current = null;
        if (!openRef.current && target.isConnected && !document.activeElement?.closest("input, textarea, select, [role=dialog], [role=alertdialog]")) {
          target.focus({ preventScroll: true });
        }
      });
    },
    skipRestoreFocus() { returnFocus.current = null; autofocusHandled.current = true; },
  };
}

export function ContentsContextMenu({ menu, label, children, anchorOnly = false }: {
  menu: ReturnType<typeof useContentsContextMenu>;
  label: string;
  children: ReactNode;
  /** For controls whose visible glyph already handles context-menu keys. */
  anchorOnly?: boolean;
}) {
  return (
    <DropdownMenu open={menu.open} onOpenChange={menu.onOpenChange}>
      <div className={anchorOnly ? "pointer-events-none absolute start-0 top-0 size-0" : "pro-contents-menu-slot relative ms-auto size-5 shrink-0"}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="pro-contents-overflow size-5 rounded-none"
            style={menu.point ? { position: "fixed", top: menu.point.y, left: menu.point.x, width: 0, height: 0, padding: 0, opacity: 0 } : anchorOnly ? { opacity: 0 } : undefined}
            tabIndex={anchorOnly ? -1 : undefined}
            title={label}
            aria-label={label}
            onClick={(event) => event.stopPropagation()}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
      </div>
      <DropdownMenuContent
        align={menu.point ? "start" : "end"}
        sideOffset={0}
        collisionPadding={6}
        className="pro-contents-context min-w-[12rem] rounded-none p-0.5"
        onCloseAutoFocus={menu.onCloseAutoFocus}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
