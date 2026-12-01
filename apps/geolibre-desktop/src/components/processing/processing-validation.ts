import type { AlgorithmParameter } from "@geolibre/processing";

/** Common validation for declared, visible algorithm parameters. Engines still
 * enforce domain-specific constraints and handle file/geometry input checks. */
export function validateParameterValue(param:AlgorithmParameter,value:unknown):string|null {
  const empty=value==null||value===""||(typeof value==="string"&&!value.trim())||(Array.isArray(value)&&!value.length);
  if(empty) return param.required ? `"${param.label}" is required.` : null;
  if(param.type==="number"){
    const n=typeof value==="number"?value:typeof value==="string"?Number(value):NaN;
    if(!Number.isFinite(n))return `"${param.label}" must be a finite number.`;
    if(param.min!==undefined&&n<param.min)return `"${param.label}" must be at least ${param.min}.`;
    if(param.max!==undefined&&n>param.max)return `"${param.label}" must be at most ${param.max}.`;
  }
  if(param.type==="select"&&param.options?.length&&!param.options.some(o=>o.value===String(value)))return `"${param.label}" has an unsupported option.`;
  return null;
}
export function validateToolParameters(parameters:readonly AlgorithmParameter[],values:Record<string,unknown>,visible:(p:AlgorithmParameter)=>boolean):string|null {
  for(const param of parameters){
    if(!visible(param))continue;
    const error=validateParameterValue(param,values[param.id]);
    if(error)return error;
  }
  // The catalog's manual bounds use WGS84. Do not accept inverted extents.
  const keys=["west","south","east","north"];
  if(keys.every(id=>parameters.some(p=>p.id===id&&visible(p)))){
    const [w,s,e,n]=keys.map(id=>Number(values[id]));
    if([w,s,e,n].every(Number.isFinite)&&(w>=e||s>=n))return "Extent must have west < east and south < north.";
  }
  return null;
}
