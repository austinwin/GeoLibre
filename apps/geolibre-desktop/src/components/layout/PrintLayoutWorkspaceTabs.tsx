import { FilePlus2, LayoutTemplate, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { usePrintLayoutWorkspace } from "./usePrintLayoutWorkspace";

export function PrintLayoutWorkspaceTabs({ workspace }: { workspace: ReturnType<typeof usePrintLayoutWorkspace> }) {
  const { t } = useTranslation();
  const currentLayout = t("proLayout.unnamed", { defaultValue: "Current layout" });
  return (
    <div role="group" aria-label={t("proLayout.workspaceTabs", { defaultValue: "Open layout tabs" })}
      className="pro-document-tabs flex min-w-0 items-stretch gap-0.5 overflow-x-auto">
      {workspace.tabs.map(({ id, name }) => {
        const label = name ?? currentLayout;
        const active = workspace.active && workspace.selected === id;
        return (
          <div key={id} data-pro-document-tab="" data-active={active} className={`flex shrink-0 items-center border-x border-b-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-transparent hover:bg-accent"}`}>
            <button type="button" aria-pressed={active} disabled={workspace.busy} onClick={() => workspace.open(id)}
              className="flex h-full max-w-44 items-center gap-1 px-2 text-xs">
              <LayoutTemplate className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
            <button type="button" disabled={workspace.busy} onClick={() => workspace.close(id)}
              aria-label={t("proLayout.closeTab", { defaultValue: "Close {{name}} layout tab", name: label })}
              className="p-1 hover:bg-foreground/15">
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        );
      })}
      <button type="button" disabled={workspace.busy} onClick={() => workspace.open()}
        className="flex shrink-0 items-center px-2 hover:bg-accent disabled:opacity-40"
        aria-label={t("proLayout.openWorkspace", { defaultValue: "Open print layout workspace" })}
        title={t("proLayout.openWorkspace", { defaultValue: "Open print layout workspace" })}>
        <FilePlus2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
