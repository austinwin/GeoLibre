import { fireEvent, render, screen, useAppStore } from "./helpers/dom";
import assert from "node:assert/strict";
import { it } from "node:test";
import { createElement } from "react";
import { renderHook } from "@testing-library/react";
import type { Command } from "../apps/geolibre-desktop/src/lib/commands";

const { ProRibbon } = await import("../apps/geolibre-desktop/src/components/layout/ProRibbon");
const { useProRibbonCommands } = await import("../apps/geolibre-desktop/src/components/layout/useProRibbonCommands");

it("switches ribbon groups, runs enabled commands and preserves disabled commands", () => {
  let calls = 0;
  let search = 0;
  let menus = 0;
  const commands: Command[] = [
    { id: "view.zoom-in", title: "Zoom In", group: "Navigate", run: () => { calls++; } },
    { id: "proc.vector.buffer", title: "Buffer", group: "Geoprocessing", run: () => { calls++; } },
    { id: "proc.vector.intersection", title: "Intersect", group: "Geoprocessing", disabledReason: "Needs data", run: () => { calls++; } },
  ];
  const view = render(createElement(ProRibbon, {
    commands,
    title: "Test project",
    menusVisible: false,
    onToggleMenus: () => { menus++; },
    onSearch: () => { search++; },
  }));
  try {
    fireEvent.click(screen.getByRole("button", { name: "Zoom In" }));
    assert.equal(calls, 1);
    fireEvent.click(screen.getByRole("tab", { name: "Analysis" }));
    fireEvent.click(screen.getByRole("button", { name: "Buffer" }));
    assert.equal(calls, 2);
    assert.equal((screen.getByRole("button", { name: "Intersect" }) as HTMLButtonElement).disabled, true);
    fireEvent.click(screen.getByRole("button", { name: "Find tools" }));
    fireEvent.click(screen.getByRole("button", { name: "All menus" }));
    assert.equal(search, 1);
    assert.equal(menus, 1);
    fireEvent.click(screen.getByRole("button", { name: "Collapse ribbon" }));
    assert.equal(screen.queryByRole("button", { name: "Buffer" }), null);
  } finally {
    view.unmount();
  }
});

it("omits professional ribbon actions outside the authoring layout and disables empty selections", () => {
  useAppStore.getState().newProject({ name: "Ribbon test" });
  const hook = renderHook(({ enabled }) => useProRibbonCommands({ current: null }, enabled), { initialProps: { enabled: false } });
  try {
    assert.deepEqual(hook.result.current, []);
    hook.rerender({ enabled: true });
    const select = hook.result.current.find((command) => command.id === "pro.select-attributes");
    assert.ok(select?.disabledReason);
    assert.ok(hook.result.current.some((command) => command.id === "pro.catalog"));
  } finally {
    hook.unmount();
  }
});

// Contextual tabs must not appear for an empty project or a disabled tool.
it("shows Data only when an attribute-table command is available", () => {
  const base: Command[] = [{ id: "view.zoom-in", title: "Zoom In", group: "Navigate", run: () => {} }];
  let opens = 0;
  const props = { title: "Test", menusVisible: false, onToggleMenus: () => {}, onSearch: () => {} };
  const view = render(createElement(ProRibbon, { ...props, commands: base }));
  try {
    assert.equal(screen.queryByRole("tab", { name: "Data" }), null);
    view.rerender(createElement(ProRibbon, { ...props, commands: [...base, { id: "pro.attribute-table", title: "Attribute Table", group: "Data", run: () => { opens++; } }] }));
    fireEvent.click(screen.getByRole("tab", { name: "Data" }));
    fireEvent.click(screen.getByRole("button", { name: "Attribute Table" }));
    assert.equal(opens, 1);
  } finally { view.unmount(); }
});

it("navigates visible ribbon tabs with arrows, Home and End", () => {
  const commands: Command[] = [
    { id: "view.zoom-in", title: "Zoom In", group: "Navigate", run: () => {} },
    { id: "proc.vector.buffer", title: "Buffer", group: "Geoprocessing", run: () => {} },
  ];
  const view = render(createElement(ProRibbon, {
    commands, title: "Keyboard test", menusVisible: false,
    onToggleMenus: () => {}, onSearch: () => {},
  }));
  try {
    const map = screen.getByRole("tab", { name: "Map", exact: true });
    const analysis = screen.getByRole("tab", { name: "Analysis", exact: true });
    map.focus();
    fireEvent.keyDown(map, { key: "ArrowRight" });
    assert.equal(document.activeElement, analysis);
    assert.equal(analysis.getAttribute("aria-selected"), "true");
    assert.ok(screen.getByRole("button", { name: "Buffer" }));
    fireEvent.keyDown(analysis, { key: "Home" });
    assert.equal(document.activeElement, map);
    fireEvent.keyDown(map, { key: "End" });
    assert.equal(document.activeElement, analysis);
    fireEvent.keyDown(analysis, { key: "ArrowRight" });
    assert.equal(document.activeElement, map);
  } finally { view.unmount(); }
});

it("exposes gated imagery and help commands on dedicated tabs", () => {
  let called = "";
  const commands: Command[] = [
    {id:"view.zoom-in",title:"Zoom In",group:"Navigate",run:()=>{}},
    {id:"proc.georeferencer",title:"Georeference",group:"Imagery",run:()=>{called="imagery"}},
    {id:"help.website",title:"Documentation",group:"Help",run:()=>{called="help"}},
  ];
  const view = render(createElement(ProRibbon,{commands,title:"Test",menusVisible:false,onToggleMenus:()=>{},onSearch:()=>{}}));
  try {
    fireEvent.click(screen.getByRole("tab",{name:"Imagery",exact:true}));
    fireEvent.click(screen.getByRole("button",{name:"Georeference",exact:true}));
    assert.equal(called,"imagery");
    fireEvent.click(screen.getByRole("tab",{name:"Help",exact:true}));
    fireEvent.click(screen.getByRole("button",{name:"Documentation",exact:true}));
    assert.equal(called,"help");
  } finally { view.unmount(); }
});


it("uses one tab stop, labels the command panel, and falls back when context is lost", () => {
  const base: Command[] = [{ id: "view.zoom-in", title: "Zoom In", group: "Navigate", run: () => {} }];
  const contextual: Command[] = [...base, { id: "pro.attribute-table", title: "Attribute Table", group: "Data", run: () => {} }];
  const props = { title: "Test", menusVisible: false, onToggleMenus: () => {}, onSearch: () => {} };
  const view = render(createElement(ProRibbon, { ...props, commands: contextual }));
  try {
    const map = screen.getByRole("tab", { name: "Map", exact: true });
    const data = screen.getByRole("tab", { name: "Data", exact: true });
    assert.equal(map.tabIndex, 0);
    assert.equal(data.tabIndex, -1);
    map.focus();
    fireEvent.keyDown(map, { key: "End" });
    assert.equal(document.activeElement, data);
    assert.equal(data.tabIndex, 0);
    assert.equal(screen.getByRole("tabpanel", { name: "Data" }).id, data.getAttribute("aria-controls"));
    view.rerender(createElement(ProRibbon, { ...props, commands: base }));
    assert.equal(map.getAttribute("aria-selected"), "true");
    view.rerender(createElement(ProRibbon, { ...props, commands: contextual }));
    assert.equal(map.getAttribute("aria-selected"), "true");
    assert.equal(screen.getByRole("tab", { name: "Data", exact: true }).getAttribute("aria-selected"), "false");
  } finally { view.unmount(); }
});

it("only offers Contents when the shell can open it", () => {
  let opens = 0;
  const hook = renderHook(({ openContents }) => useProRibbonCommands({ current: null }, true, undefined, openContents), {
    initialProps: { openContents: undefined as (() => void) | undefined },
  });
  try {
    assert.ok(!hook.result.current.some((command) => command.id === "pro.contents"));
    hook.rerender({ openContents: () => { opens++; } });
    hook.result.current.find((command) => command.id === "pro.contents")?.run();
    assert.equal(opens, 1);
  } finally { hook.unmount(); }
});

it("uses a separate ribbon context for layouts and remembers the map tab", () => {
  let commandsRun = 0;
  const commands: Command[] = [
    { id: "view.zoom-in", title: "Zoom In", group: "Navigate", run: () => {} },
    { id: "pro.contents", title: "Contents", group: "Windows", run: () => {} },
    { id: "pro.symbology", title: "Symbology", group: "Feature Layer", run: () => {} },
    { id: "layout.page", title: "Page setup", group: "Layout", run: () => { commandsRun++; } },
  ];
  const props = { commands, title: "Test", menusVisible: false, onToggleMenus: () => {}, onSearch: () => {} };
  const view = render(createElement(ProRibbon, props));
  try {
    fireEvent.click(screen.getByRole("tab", { name: "View", exact: true }));
    assert.equal(screen.queryByRole("tab", { name: "Layout", exact: true }), null);
    view.rerender(createElement(ProRibbon, { ...props, layoutContext: true }));
    assert.equal(screen.getByRole("tab", { name: "Layout", exact: true }).getAttribute("aria-selected"), "true");
    assert.equal(screen.queryByRole("tab", { name: "Feature Layer", exact: true }), null);
    fireEvent.click(screen.getByRole("button", { name: "Page setup", exact: true }));
    assert.equal(commandsRun, 1);
    view.rerender(createElement(ProRibbon, props));
    assert.equal(screen.getByRole("tab", { name: "View", exact: true }).getAttribute("aria-selected"), "true");
  } finally { view.unmount(); }
});
