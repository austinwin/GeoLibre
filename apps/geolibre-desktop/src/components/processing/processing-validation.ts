import type { AlgorithmParameter } from "@geolibre/processing";

/** Common validation for declared, visible algorithm parameters. Engines still
 * enforce domain-specific constraints and handle file/geometry input checks. */
function isEmpty(value:unknown):boolean {
  return value==null||(typeof value==="string"&&!value.trim())||(Array.isArray(value)&&!value.length);
}
export function validateParameterValue(param:AlgorithmParameter,value:unknown):string|null {
  const empty=isEmpty(value);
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
    const supplied=keys.filter(id=>!isEmpty(values[id]));
    if(supplied.length===0)return null;
    if(supplied.length!==keys.length)return "Provide all four extent coordinates.";
    const [w,s,e,n]=keys.map(id=>typeof values[id]==="number"||typeof values[id]==="string"?Number(values[id]):NaN);
    if(![w,s,e,n].every(Number.isFinite))return "Extent coordinates must be finite numbers.";
    if(w < -180 || w > 180 || e < -180 || e > 180 || s < -90 || s > 90 || n < -90 || n > 90)return "Extent longitude must be between -180 and 180, and latitude between -90 and 90.";
    if(w>=e||s>=n)return "Extent must have west < east and south < north.";
  }
  return null;
}
