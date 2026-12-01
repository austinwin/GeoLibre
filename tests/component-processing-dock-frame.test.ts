import { fireEvent, render, screen, useAppStore } from "./helpers/dom";
import assert from "node:assert/strict";
import { it } from "node:test";
import { createElement, useState } from "react";
const { ProcessingDockFrame } = await import("../apps/geolibre-desktop/src/components/processing/ProcessingDockFrame");

it("preserves the parameter form when viewing environments and returns to the tool list", () => {
  const host = document.createElement("div");
  document.body.append(host);
  let backs = 0;
  const previous = useAppStore.getState().preferences;
  useAppStore.getState().setPreferences({...previous,map:{...previous.map,processingDistanceUnit:"feet",mapCrs:"EPSG:2278"}});
  function Form() {
    const [distance,setDistance] = useState("100");
    return createElement("input",{"aria-label":"Distance",value:distance,onChange:e=>setDistance(e.currentTarget.value)});
  }
  const view = render(createElement(ProcessingDockFrame,{host,title:"Buffer",onBack:()=>{backs++},children:createElement(Form)}));
  try {
    fireEvent.change(screen.getByRole("textbox",{name:"Distance"}),{target:{value:"150"}});
    fireEvent.click(screen.getByRole("button",{name:"Environments"}));
    assert.equal(screen.queryByRole("textbox",{name:"Distance"}),null);
    assert.ok(screen.getByText("EPSG:2278"));
    fireEvent.click(screen.getByRole("button",{name:"Parameters"}));
    assert.equal((screen.getByRole("textbox",{name:"Distance"}) as HTMLInputElement).value,"150");
    fireEvent.click(screen.getByRole("button",{name:"Back to tools"}));
    assert.equal(backs,1);
  } finally { view.unmount(); host.remove(); useAppStore.getState().setPreferences(previous); }
});
