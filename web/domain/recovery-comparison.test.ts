import {describe,expect,it} from "vitest";
import {compareRecovery,type ComparisonTask,type ComparisonEdge,type ComparisonAction} from "./recovery-comparison";
const tasks:ComparisonTask[]=[{id:"a",key:"A",title:"Build",owner_id:"one",reviewer_id:null,priority:"high",position:0,due_at:null},{id:"b",key:"B",title:"Review",owner_id:"two",reviewer_id:"three",priority:"normal",position:1,due_at:null}];
const edges:ComparisonEdge[]=[{predecessor_id:"a",successor_id:"b"}];
const action=(field:ComparisonAction["field"],before:string|number|null,after:string|number,task_id="a"):ComparisonAction=>({task_id,field,before,after});
describe("recovery comparison view model",()=>{
 it("shows assignment changes without mutating plan",()=>{
  const snapshot=structuredClone([tasks,edges]);const result=compareRecovery(tasks,edges,[action("owner_id","one","two")],4,4);
  expect(result.items[0].matchesCurrent).toBe(true);expect(result.assignmentChanges).toBe(1);expect(result.needsReview).toBe(false);expect([tasks,edges]).toEqual(snapshot);
 });
 it("flags version mismatch and changed base value without claiming server validation",()=>{
  const result=compareRecovery(tasks,edges,[action("priority","low","critical")],4,5);
  expect(result.items[0].current).toBe("high");expect(result.versionMismatch).toBe(true);expect(result.items[0].matchesCurrent).toBe(false);expect(result.needsReview).toBe(true);
 });
 it("highlights dependency proposals and already saved edges",()=>{
  const result=compareRecovery(tasks,edges,[action("dependency",null,"a","b")],4,4);
  expect(result.dependencyChanges).toBe(1);expect(result.items[0].dependencyAlreadySaved).toBe(true);expect(result.needsReview).toBe(true);
 });
 it("identifies unknown tasks and duplicate target fields",()=>{
  const result=compareRecovery(tasks,edges,[action("position",0,1,"missing"),action("priority","high","critical"),action("priority","high","critical")],3,3);
  expect(result.items[0].matchesCurrent).toBeNull();expect(result.items[2].duplicate).toBe(true);
 });
 it("does not assert dependency validity when graph edges are unavailable",()=>{
  const result=compareRecovery(tasks,null,[action("dependency",null,"a","b")],4,4);
  expect(result.items[0].matchesCurrent).toBeNull();
  expect(result.items[0].dependencyAlreadySaved).toBe(false);
  expect(result.needsReview).toBe(true);
 });
 it("counts unique changed tasks and keeps independent sequence",()=>{
  const result=compareRecovery(tasks,edges,[action("position",0,2),action("reviewer_id",null,"three"),action("due_at",null,"2026-12-15")],5,5);
  expect(result.changedTasks).toBe(1);expect(result.items.map(x=>x.index)).toEqual([0,1,2]);
 });
});
