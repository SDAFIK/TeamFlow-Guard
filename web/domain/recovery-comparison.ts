/** Read-only proposal projection. Server remains sole authority for approval. */
export type ComparisonAction = {task_id:string;field:"owner_id"|"reviewer_id"|"priority"|"position"|"due_at"|"dependency";before:string|number|null;after:string|number};
export type ComparisonTask = {id:string;key:string;title:string;owner_id:string;reviewer_id:string|null;priority:string;position:number;due_at?:string|null};
export type ComparisonEdge = {predecessor_id:string;successor_id:string};
export type ComparisonItem = {index:number;taskId:string;taskLabel:string;field:ComparisonAction["field"];before:string|number|null;after:string|number;current:string|number|null|undefined;matchesCurrent:boolean|null;dependencyAlreadySaved:boolean;duplicate:boolean;note:string};
export function compareRecovery(tasks:readonly ComparisonTask[],edges:readonly ComparisonEdge[]|null,actions:readonly ComparisonAction[],baseVersion:number,currentVersion:number) {
 const byId=new Map(tasks.map(t=>[t.id,t]));const seen=new Set<string>();
 const items:ComparisonItem[]=actions.map((action,index)=>{
  const task=byId.get(action.task_id);const pair=action.task_id+":"+action.field;
  const duplicate=seen.has(pair);seen.add(pair);
  const existing=action.field==="dependency"&&edges!==null&&typeof action.after==="string"&&edges.some(e=>e.predecessor_id===action.after&&e.successor_id===action.task_id);
  let matchesCurrent:boolean|null=null;
  if(task){
   if(action.field==="dependency"){
    // Adding a dependency uses before=null; a current snapshot does not prove the historical base state.
    matchesCurrent=edges===null?null:action.before===null ? !existing : edges.some(e=>e.predecessor_id===action.before&&e.successor_id===action.task_id);
   }else{
    const saved=task[action.field];
    matchesCurrent=action.before===saved;
   }
  }
  const note=!task?"Task not found in current snapshot":duplicate?"Multiple actions target the same field":existing?"Dependency already exists":matchesCurrent===false?"Saved value differs from proposal before-value":"Review proposed change";
  const current = action.field === "dependency" ? undefined : task?.[action.field];
  return {current,index,taskId:action.task_id,taskLabel:task?task.key+" · "+task.title:"Task unavailable",field:action.field,before:action.before,after:action.after,matchesCurrent,dependencyAlreadySaved:Boolean(existing),duplicate,note};
 });
 return {items,versionMismatch:baseVersion!==currentVersion,needsReview:baseVersion!==currentVersion||items.some(i=>i.matchesCurrent!==true||i.duplicate||i.dependencyAlreadySaved),changedTasks:new Set(actions.map(a=>a.task_id)).size,dependencyChanges:items.filter(i=>i.field==="dependency").length,assignmentChanges:items.filter(i=>i.field==="owner_id"||i.field==="reviewer_id").length};
}
