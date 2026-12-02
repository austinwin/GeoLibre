import { Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { Command } from "../../lib/commands";

/** Original glyphs for spatial operations. The imagery describes the operation
 * rather than reproducing proprietary Esri artwork. Other commands retain the
 * application's existing icon. */
export function ProGisIcon({command,large=false}:{command:Command;large?:boolean}) {
  const className = large ? "pro-command-icon h-7 w-7 shrink-0" : "pro-command-icon h-4 w-4 shrink-0";
  const glyphs: Record<string,ReactNode> = {
    "proc.vector.buffer": <><path d="M6 16 11 7l7 7" stroke="#77a9d3" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" opacity=".5"/><path d="M6 16 11 7l7 7" stroke="#28668c" strokeWidth="2" fill="none" strokeLinejoin="round"/><circle cx="11" cy="7" r="1.5" fill="#245785"/></>,
    "proc.vector.clip": <><path d="M3 4h15v14H3z" fill="#c8dce9" stroke="#467ba2"/><path d="M8 8h13v13H8z" fill="#b5d5a7" stroke="#547c48" strokeDasharray="2 1"/><path d="M8 8h10v10H8z" fill="#6ba661" stroke="#456f3b"/></>,
    "proc.vector.intersection": <><circle cx="9" cy="12" r="7" fill="#abcbe1" stroke="#447ca1"/><circle cx="15" cy="12" r="7" fill="#afd09f" fillOpacity=".75" stroke="#507d45"/><path d="M12 5.7a7 7 0 0 1 0 12.6 7 7 0 0 1 0-12.6z" fill="#4d957d" stroke="#39755f"/></>,
    "proc.vector.dissolve": <><path d="M3 4h9v6h9v10H3z" fill="#a6c99a" stroke="#48713f" strokeWidth="1.4"/><path d="M12 10v10M3 10h9" stroke="#f5faf4" strokeDasharray="2 2"/></>,
    "proc.vector.spatial-join": <><path d="M3 3h12v13H3z" fill="#b9d7aa" stroke="#638553"/><path d="M11 8h10v13H11z" fill="#c5daed" stroke="#4a7799"/><path d="m5 10 4 3 7-8" fill="none" stroke="#337592" strokeWidth="1.8"/><path d="M13 15h6m-6 3h6" stroke="#4a7799"/></>,
    "add.vector": <><path d="m2 8 10-5 10 5-10 5z" fill="#b6d4a6" stroke="#507c47"/><path d="m2 12 10 5 10-5M2 16l10 5 10-5" stroke="#547b9f" fill="none"/><path d="M18 14v8m-4-4h8" stroke="#337d42" strokeWidth="2"/></>,
    "plugin.maplibre-gl-basemap-control": <><rect x="2" y="3" width="20" height="18" rx="1" fill="#dce8cf" stroke="#78916c"/><path d="m2 10 7 2 4-4 9 4v9H2z" fill="#a5cde8"/><path d="m5 3 6 18M2 15l20-8" stroke="#fff" strokeWidth="1.6"/><path d="m5 3 6 18M2 15l20-8" stroke="#9ca7a0" strokeWidth=".6"/></>,
    "pro.contents": <><rect x="2.5" y="3.5" width="19" height="17" rx="1" fill="#e4eff6" stroke="#547b9f"/><path d="M2.5 7.5h19M8 8v12" stroke="#547b9f"/><path d="M11 11h7m-7 3h7m-7 3h5" stroke="#356989" strokeWidth="1.4"/><path d="M4.5 11h1.5m-1.5 3h1.5m-1.5 3h1.5" stroke="#49763d" strokeWidth="1.4"/></>,
    "pro.catalog": <><path d="M2.5 7V4.5h8l2 2.5h9v13h-19z" fill="#ecd4a0" stroke="#98712e"/><path d="M5 10h14v7.5H5z" fill="#f7ebcf" stroke="#98712e"/><path d="M7.5 12.5H17m-9.5 2.5H15" stroke="#98712e"/></>,
    "pro.attribute-table": <><rect x="2.5" y="4.5" width="19" height="15" rx="1" fill="#e7eff5" stroke="#547b9f"/><path d="M3 5h18v4H3z" fill="#81a9c8"/><path d="M3 9h18M3 14h18M9 9v10m6-10v10" stroke="#547b9f"/></>,
    "pro.create-features": <><path d="m3 18 2-11 9-3 6 12-8 5z" fill="#b6d6a9" stroke="#527b46"/><path d="M18 1v9m-4-4h9" stroke="#2f7944" strokeWidth="2"/></>,
    "pro.modify-features": <><path d="m4 18 2-12 10-2 5 14-9 3z" fill="#c2dbed" stroke="#507a9c"/><path d="m6 6 10-2 5 14" fill="none" stroke="#397d9e"/><g fill="white" stroke="#32688e"><rect x="4" y="4" width="4" height="4"/><rect x="14" y="2" width="4" height="4"/><rect x="19" y="16" width="4" height="4"/></g></>,
  };
  const glyph = glyphs[command.id];
  if (glyph) return <svg viewBox="0 0 24 24" aria-hidden="true" data-command={command.id} className={className}>{glyph}</svg>;
  const Icon = command.icon ?? Wrench;
  return <Icon aria-hidden="true" data-command={command.id} className={className}/>;
}
