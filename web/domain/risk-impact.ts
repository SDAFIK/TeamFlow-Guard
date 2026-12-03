/** Presentation-only projection of saved evidence and dependency links.
 * No new risk scores, graph mutations, or speculative edges.
 */
export type ImpactTask = {id:string;key:string;title:string;status:string};
export type ImpactEdge = {predecessor_id:string;successor_id:string};
export type ImpactRisk = {
 id:string;active:boolean;stale_evidence:boolean;severity:string;reason:string;
 affected_task_ids:string[];
 evidence:{id:string;task_id:string;title:string;kind:string;origin:string;observed_at:string;active:boolean};
};
export type ImpactRow = {
 id:string;source:ImpactTask;severity:string;reason:string;title:string;kind:string;origin:string;
 observedAt:string;stale:boolean;impacted:ImpactTask[];reportedCount:number;
 paths:Record<string,string[]>;unresolved:boolean;missingTasks:number;
};
export function impactRows(tasks:readonly ImpactTask[],edges:readonly ImpactEdge[],risks:readonly ImpactRisk[]):ImpactRow[]{
 const byId=new Map(tasks.map(t=>[t.id,t]));const adj=new Map(tasks.map(t=>[t.id,[] as string[]]));
 for(const edge of edges)if(byId.has(edge.predecessor_id)&&byId.has(edge.successor_id)&&edge.predecessor_id!==edge.successor_id)adj.get(edge.predecessor_id)!.push(edge.successor_id);
 const rows:ImpactRow[]=[];
 for(const r of risks){
  const source=byId.get(r.evidence.task_id);
  if(!source||!r.active||!r.evidence.active)continue;
  // Preserve engine-reported unfinished impact; never claim extra tasks as impacted.
  const downstreamIds = [...new Set(r.affected_task_ids)].filter(id => id !== source.id);
  const missingTasks = downstreamIds.filter(id => !byId.has(id)).length;
  const reported = downstreamIds.filter(id => byId.has(id) && byId.get(id)!.status !== "done");
  const paths:Record<string,string[]>={};const queue=[source.id];const seen=new Set(queue);const parent=new Map<string,string>();
  for(let i=0;i<queue.length;i++)for(const next of adj.get(queue[i])??[])if(!seen.has(next)){seen.add(next);parent.set(next,queue[i]);queue.push(next);}
  for(const id of reported){
   if(!seen.has(id))continue;const path=[id];let current=id;while(current!==source.id){current=parent.get(current)!;path.unshift(current);}paths[id]=path;
  }
  rows.push({id:r.id,source,severity:r.severity,reason:r.reason,title:r.evidence.title,kind:r.evidence.kind,origin:r.evidence.origin,observedAt:r.evidence.observed_at,stale:r.stale_evidence,impacted:reported.map(id=>byId.get(id)!),reportedCount:reported.length,paths,missingTasks,unresolved:reported.some(id=>!paths[id])});
 }
 return rows.sort((a,b)=>Number(a.stale)-Number(b.stale)||b.reportedCount-a.reportedCount||a.source.key.localeCompare(b.source.key));
}
export function impactSummary(rows:readonly ImpactRow[]){
 return {sources:rows.length,fresh:rows.filter(r=>!r.stale).length,stale:rows.filter(r=>r.stale).length,
  uniqueAffected:new Set(rows.flatMap(r=>r.impacted.map(t=>t.id))).size};
}
