import {describe,expect,it} from "vitest";
import {diagramFocus,diagramConnectionsWithinFocus} from "./graph-presentation";

const nodes=["a","b","c","d","e","isolated"];
const edges=[
  {predecessor_id:"a",successor_id:"b"},
  {predecessor_id:"b",successor_id:"c"},
  {predecessor_id:"a",successor_id:"d"},
  {predecessor_id:"d",successor_id:"e"},
];
const asArray=(items:Set<string>)=>[...items].sort();

describe("dependency diagram presentation (read-only)",()=>{
 it("keeps all tasks visible by default",()=>{
  expect(asArray(diagramFocus(nodes,edges,[],"b","all"))).toEqual([...nodes].sort());
 });
 it("shows risk source and its downstream impact only",()=>{
  const links=structuredClone(edges);
  const focused=diagramFocus(nodes,edges,["b"],null,"risks");
  expect(asArray(focused)).toEqual(["b","c"]);
  expect(diagramConnectionsWithinFocus(edges,focused)).toBe(1);
  expect(edges).toEqual(links);
 });
 it("shows both prerequisites and downstream tasks for selected chain",()=>{
  expect(asArray(diagramFocus(nodes,edges,[],"b","chain"))).toEqual(["a","b","c"]);
 });
 it("does not hide the graph without a selected task or active risks",()=>{
  expect(diagramFocus(nodes,edges,[],"", "chain").size).toBe(nodes.length);
  expect(diagramFocus(nodes,edges,[],"b","risks").size).toBe(nodes.length);
 });
 it("ignores invalid links and safely terminates for historic cyclic data",()=>{
  const withCycle=[...edges,{predecessor_id:"c",successor_id:"a"},{predecessor_id:"missing",successor_id:"e"}];
  expect(asArray(diagramFocus(nodes,withCycle,["b"],null,"risks"))).toEqual(["a","b","c","d","e"]);
 });
 it("ignores evidence for tasks outside the workspace",()=>{
  expect(diagramFocus(nodes,edges,["outsider"],null,"risks").size).toBe(nodes.length);
 });
});
