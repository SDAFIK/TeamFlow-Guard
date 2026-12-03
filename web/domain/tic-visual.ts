/** Read-only, evidence-backed visualization of the existing TIC project report.
 * "Bottleneck" is a navigation label for observable constraints, not a predicted failure.
 */
export type VisualTask={
 task_id:string;key:string;title:string;
 dependency_effort_hours:number;deadline_slack_proxy_hours:number|null;
 unfinished_predecessors:string[];on_critical_effort_path:boolean;
 evidence:{id:string;reason:string;affected_task_ids:string[]}[];
 summary:string[];
};
export type VisualReport={plan_version:number;as_of:string;critical_effort_path:string[];critical_effort_hours:number|undefined;tasks:VisualTask[]};
export type VisualRow={task:VisualTask;directEvidence:number;waitingOn:number;critical:boolean;deadlineEffortWarning:boolean;reasonTags:string[]};
export function ticVisualRows(report:VisualReport):VisualRow[]{
 const indexed=report.tasks.map(task=>{
  const directEvidence=task.evidence.length,waitingOn=task.unfinished_predecessors.length;
  const deadlineEffortWarning=task.deadline_slack_proxy_hours!==null&&Number.isFinite(task.deadline_slack_proxy_hours)&&task.deadline_slack_proxy_hours<0;
  const reasonTags=[...(directEvidence?[`Active evidence (${directEvidence})`]:[]),...(waitingOn?[`Unfinished prerequisites (${waitingOn})`]:[]),...(task.on_critical_effort_path?["On longest effort path"]:[]),...(deadlineEffortWarning?["Effort exceeds time to deadline"]:[])];
  return {task,directEvidence,waitingOn,critical:task.on_critical_effort_path,deadlineEffortWarning,reasonTags};
 });
 return indexed.filter(row=>row.reasonTags.length>0).sort((a,b)=>Number(b.directEvidence>0)-Number(a.directEvidence>0)||Number(b.critical)-Number(a.critical)||b.waitingOn-a.waitingOn||a.task.key.localeCompare(b.task.key));
}
export function ticVisualSummary(report:VisualReport){
 const rows=ticVisualRows(report);
 return {unfinished:report.tasks.length,evidenceTasks:rows.filter(r=>r.directEvidence>0).length,waitingTasks:rows.filter(r=>r.waitingOn>0).length,criticalTasks:report.tasks.filter(t=>t.on_critical_effort_path).length};
}
export function effortPath(report:VisualReport){
 const tasks=new Map(report.tasks.map(task=>[task.task_id,task]));
 return report.critical_effort_path.map(id=>tasks.get(id)).filter((task):task is VisualTask=>Boolean(task));
}
