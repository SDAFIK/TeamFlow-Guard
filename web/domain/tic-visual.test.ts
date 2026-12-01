import {describe,expect,it} from "vitest";
import {ticVisualRows,ticVisualSummary,effortPath,type VisualReport} from "./tic-visual";
const report:VisualReport={plan_version:7,as_of:"2026-12-02T00:00:00Z",critical_effort_hours:20,critical_effort_path:["a","b"],tasks:[
 {task_id:"a",key:"A",title:"Build",dependency_effort_hours:9,deadline_slack_proxy_hours:-2,unfinished_predecessors:[],on_critical_effort_path:true,evidence:[{id:"risk",reason:"CI failed",affected_task_ids:["b"]}],summary:["CI failed"]},
 {task_id:"b",key:"B",title:"Deploy",dependency_effort_hours:20,deadline_slack_proxy_hours:null,unfinished_predecessors:["a"],on_critical_effort_path:true,evidence:[],summary:["Waiting"]},
 {task_id:"c",key:"C",title:"Independent",dependency_effort_hours:2,deadline_slack_proxy_hours:4,unfinished_predecessors:[],on_critical_effort_path:false,evidence:[],summary:[]},
]};
describe("TIC visual evidence projection",()=>{
 it("uses only server-reported evidence and longest effort path",()=>{
  const rows=ticVisualRows(report);expect(rows.map(r=>r.task.key)).toEqual(["A","B"]);
  expect(rows[0].reasonTags).toContain("Active evidence (1)");
  expect(rows[0].deadlineEffortWarning).toBe(true);
  expect(effortPath(report).map(t=>t.key)).toEqual(["A","B"]);
 });
 it("does not turn independent work or missing deadline into warnings",()=>{
  expect(ticVisualRows(report).some(r=>r.task.key==="C")).toBe(false);
  expect(ticVisualRows(report).find(r=>r.task.key==="B")?.deadlineEffortWarning).toBe(false);
 });
 it("deduplicates summary counts and does not change source report",()=>{
  const copy=structuredClone(report);
  expect(ticVisualSummary(report)).toEqual({unfinished:3,evidenceTasks:1,waitingTasks:1,criticalTasks:2});
  expect(report).toEqual(copy);
 });
 it("handles empty and historical invalid path IDs",()=>{
  const empty={...report,tasks:[],critical_effort_path:["missing"]};
  expect(ticVisualRows(empty)).toEqual([]);expect(effortPath(empty)).toEqual([]);
 });
});
