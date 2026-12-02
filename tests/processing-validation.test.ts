import { it } from "node:test";
import assert from "node:assert/strict";
import { validateParameterValue, validateToolParameters } from "../apps/geolibre-desktop/src/components/processing/processing-validation";
it("rejects invalid numeric ranges, nonfinite values and unknown select options",()=>{
 const p={id:"distance",label:"Distance",type:"number" as const,min:0,max:100,required:true};
 assert.equal(validateParameterValue(p,25),null);
 assert.ok(validateParameterValue(p,-1));
 assert.ok(validateParameterValue(p,Infinity));
 assert.ok(validateParameterValue(p,101));
 assert.ok(validateParameterValue({...p,type:"select",options:[{value:"feet",label:"Feet"}]},"bad"));
 assert.equal(validateToolParameters([p],{distance:-1},()=>false),null);
});
it("rejects inverted manual extents",()=>{
 const parameters=["west","south","east","north"].map(id=>({id,label:id,type:"number" as const,required:true}));
 assert.ok(validateToolParameters(parameters,{west:10,south:0,east:5,north:20},()=>true));
 assert.equal(validateToolParameters(parameters,{west:0,south:0,east:5,north:20},()=>true),null);
});

it("validates optional manual WGS84 extents without coercing empty coordinates to zero",()=>{
 const parameters=["west","south","east","north"].map(id=>({id,label:id,type:"number" as const,required:false}));
 const validate=(values:Record<string,unknown>)=>validateToolParameters(parameters,values,()=>true);
 assert.equal(validate({}),null);
 assert.ok(validate({west:"",south:0,east:5,north:20}));
 assert.ok(validate({west:-181,south:0,east:5,north:20}));
 assert.ok(validate({west:0,south:-91,east:5,north:20}));
 assert.ok(validate({west:0,south:0,east:181,north:20}));
 assert.ok(validate({west:0,south:0,east:5,north:91}));
 assert.equal(validate({west:-180,south:-90,east:180,north:90}),null);
 assert.equal(validateToolParameters(parameters,{west:0,south:0,east:5,north:20},p=>p.id!=="north"),null);
});
