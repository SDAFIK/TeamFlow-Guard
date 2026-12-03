import {describe,expect,it} from "vitest";
import {impactRows,impactSummary,type ImpactRisk} from "./risk-impact";
const tasks=[{id:"a",key:"A",title:"Build",status:"blocked"},{id:"b",key:"B",title:"Review",status:"in_progress"},{id:"c",key:"C",title:"Ship",status:"todo"},{id:"d",key:"D",title:"Done",status:"done"},{id:"x",key:"X",title:"Unrelated",status:"todo"}];
const edges=[{predecessor_id:"a",successor_id:"b"},{predecessor_id:"b",successor_id:"c"},{predecessor_id:"a",successor_id:"d"}];
function risk(override:Partial<ImpactRisk>={}):ImpactRisk{return {id:"r",active:true,stale_evidence:false,severity:"high",reason:"CI failed",affected_task_ids:["b","c","d"],evidence:{id:"e",task_id:"a",title:"CI",kind:"ci_failure",origin:"github",observed_at:"2026-12-01T10:00:00Z",active:true},...override};}
describe("risk impact presentation",()=>{
 it("traces actual downstream paths and excludes completed work",()=>{
  const rows=impactRows(tasks,edges,[risk()]);expect(rows).toHaveLength(1);
  expect(rows[0].impacted.map(t=>t.id)).toEqual(["b","c"]);
  expect(rows[0].paths.c).toEqual(["a","b","c"]);
  expect(impactSummary(rows)).toEqual({sources:1,fresh:1,stale:0,uniqueAffected:2});
 });
 it("reports missing references separately from known unfinished exposure",()=>{
  const [row] = impactRows(tasks, edges, [risk({affected_task_ids:["a","b","d","missing","missing"]})]);
  expect(row.missingTasks).toBe(1);
  expect(row.reportedCount).toBe(1);
  expect(impactSummary([row]).uniqueAffected).toBe(1);
  expect(row.paths).toEqual({b:["a","b"]});
 });
 it("keeps stale signals visible but clearly separated",()=>{
  const rows=impactRows(tasks,edges,[risk({stale_evidence:true})]);
  expect(rows[0].stale).toBe(true);expect(impactSummary(rows).fresh).toBe(0);
 });
 it("ignores inactive, unknown and foreign workspace evidence",()=>{
  expect(impactRows(tasks,edges,[risk({active:false}),risk({evidence:{...risk().evidence,task_id:"outside"}})])).toEqual([]);
 });
 it("does not mutate saved tasks, edges, risks or invent paths",()=>{
  const input=risk({affected_task_ids:["x","b"]});const snapshot=structuredClone([tasks,edges,input]);
  const row=impactRows(tasks,edges,[input])[0];expect(row.reportedCount).toBe(2);expect(row.paths.x).toBeUndefined();expect(row.unresolved).toBe(true);
  expect([tasks,edges,input]).toEqual(snapshot);
 });
 it("terminates on cyclic historical links and deduplicates overlapping impact",()=>{
  const rows=impactRows(tasks,[...edges,{predecessor_id:"c",successor_id:"a"}],[risk(),risk({id:"other"})]);
  expect(rows).toHaveLength(2);expect(impactSummary(rows).uniqueAffected).toBe(2);
 });
});
