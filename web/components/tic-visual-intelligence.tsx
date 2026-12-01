"use client";
import {useState} from "react";
import {ArrowRight,GitBranch,Activity,ShieldCheck,AlertTriangle,Clock3} from "lucide-react";
import type {VisualReport,VisualRow} from "@/domain/tic-visual";
import {effortPath,ticVisualRows,ticVisualSummary} from "@/domain/tic-visual";
import "./tic-visual-intelligence.css";
export default function TicVisualIntelligence({report,onRisk,isDemo}:{report:VisualReport;onRisk:(id:string)=>void;isDemo:boolean}){
 const [filter,setFilter]=useState<"all"|"evidence"|"critical"|"waiting">("all");
 const summary=ticVisualSummary(report),path=effortPath(report),rows=ticVisualRows(report);
 const visible=rows.filter((r:VisualRow)=>filter==="all"||filter==="evidence"&&r.directEvidence>0||filter==="critical"&&r.critical||filter==="waiting"&&r.waitingOn>0);
 return <section className="tic-visual tic-card" aria-label="TIC visual intelligence">
  <header className="tic-visual-heading"><div><span className="section-kicker">TIC VISUAL INTELLIGENCE · V1</span><h3>Find the constrained work</h3><p>Explore current, server-derived evidence and unfinished dependencies. No model forecast is used here.</p></div><GitBranch size={24} aria-hidden="true"/></header>
  <div className="tic-visual-meta"><span>{isDemo?"Fictional demo workspace":"Real workspace evidence"}</span><span>Plan v{report.plan_version}</span><span>As of {Number.isFinite(Date.parse(report.as_of))?new Date(report.as_of).toLocaleString():"unavailable"}</span></div>
  <div className="tic-visual-summary"><div><strong>{summary.evidenceTasks}</strong><span>Tasks with active evidence</span></div><div><strong>{summary.waitingTasks}</strong><span>Waiting on unfinished prerequisites</span></div><div><strong>{summary.criticalTasks}</strong><span>On longest effort path</span></div></div>
  <div className="tic-visual-path"><div className="tic-visual-path-head"><GitBranch size={18}/><strong>Longest unfinished effort path</strong><span>{typeof report.critical_effort_hours==="number"?`${report.critical_effort_hours} estimated task-hours`:"Effort estimate unavailable"}</span></div><div className="tic-visual-nodes">{path.length?path.map((task,index)=><span key={task.task_id}>{index>0&&<ArrowRight size={15} aria-hidden="true"/>}<b>{task.key}</b><small>{task.title}</small></span>):<p>No unfinished path to display.</p>}</div><p>Uses the existing effort proxy, not a calendar deadline or completion forecast.</p></div>
  <div className="tic-visual-filters" role="group" aria-label="Filter visual intelligence">{([{id:"all",label:"All signals"},{id:"evidence",label:"Evidence"},{id:"critical",label:"Effort path"},{id:"waiting",label:"Dependencies"}] as const).map(option=><button key={option.id} type="button" aria-pressed={filter===option.id} className={filter===option.id?"active":""} onClick={()=>setFilter(option.id)}>{option.label}</button>)}</div>
  <div className="tic-visual-list" aria-live="polite">{visible.length?visible.map(row=><article key={row.task.task_id}>
   <div className="tic-visual-item-heading"><div><strong>{row.task.key} · {row.task.title}</strong><small>{row.task.dependency_effort_hours}h cumulative dependency effort proxy</small></div>{row.directEvidence>0?<span><Activity size={14}/> Evidence</span>:<span><Clock3 size={14}/> Dependency</span>}</div>
   <div className="tic-visual-reasons">{row.reasonTags.map(reason=><span key={reason}>{reason}</span>)}</div>
   {row.waitingOn>0&&<p>Unfinished prerequisites: {row.task.unfinished_predecessors.map(id=>report.tasks.find(t=>t.task_id===id)?.key??"Task not in current report").join(", ")}</p>}
   {row.deadlineEffortWarning&&<p className="tic-visual-warning"><AlertTriangle size={15}/> Estimated task effort exceeds time until deadline; this is not a schedule forecast.</p>}
   {row.task.evidence.length>0&&<div className="tic-visual-evidence">{row.task.evidence.map(e=><button type="button" key={e.id} className="secondary" onClick={()=>onRisk(e.id)}>Inspect evidence <ArrowRight size={14}/></button>)}</div>}
  </article>):<div className="tic-visual-empty"><ShieldCheck size={19}/><p>No items match this filter in the current report.</p></div>}</div>
  <footer>Observations only · No automated plan edits · Synthetic model outputs remain in the separate lab</footer>
 </section>;
}
