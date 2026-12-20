"use client";
import {ArrowRight,GitCompareArrows,GitBranch,Users,AlertTriangle} from "lucide-react";
import type {Overview,Proposal} from "@/lib/api";
import {compareRecovery} from "@/domain/recovery-comparison";
import "./recovery-comparison.css";
const labels={owner_id:"Owner",reviewer_id:"Reviewer",priority:"Priority",position:"Sequence",due_at:"Deadline",dependency:"Prerequisite"};
export default function RecoveryComparison({proposal,data}:{proposal:Proposal;data:Overview}){
 const result=compareRecovery(data.tasks,null,proposal.actions,proposal.base_plan_version,data.plan_version);
 // Dependency links are not part of Overview's task snapshot. Do not claim graph validation.
 const render=(field:typeof proposal.actions[number]["field"],v:string|number|null)=>{
  if(v===null)return "Not assigned";
  if(field==="owner_id"||field==="reviewer_id")return data.members.find(m=>m.id===v)?.name??"Member unavailable";
  if(field==="dependency")return data.tasks.find(t=>t.id===v)?.title??"Task unavailable";
  if(field==="position")return "Position "+(Number(v)+1);
  if(field==="due_at"){const d=new Date(String(v));return Number.isFinite(d.getTime())?d.toLocaleString():String(v);}
  return String(v);
 };
 return <section className="recovery-compare" aria-label="Current versus proposed plan">
  <header><div><span className="section-kicker">VERSIONED PLAN COMPARISON</span><h3>Current vs proposed</h3><p>Snapshot-based preview of the requested changes. Approval still requires authoritative server validation.</p></div><GitCompareArrows size={23} aria-hidden="true"/></header>
  <div className="recovery-compare-metrics"><div><strong>{result.changedTasks}</strong><small>Tasks referenced</small></div><div><strong>{result.assignmentChanges}</strong><small>Assignment changes</small></div><div><strong>{result.dependencyChanges}</strong><small>Dependency changes</small></div></div>
  <div className="recovery-compare-version"><span>Current plan v{data.plan_version}</span><ArrowRight size={16} aria-hidden="true"/><span>Proposal based on v{proposal.base_plan_version}</span></div>
  {(result.versionMismatch||proposal.stale)&&<p className="recovery-compare-warning"><AlertTriangle size={16}/>Version mismatch or stale proposal. Refresh and regenerate before relying on the preview.</p>}
  <ol>{result.items.map((item)=><li key={item.index}>
   <div className="recovery-compare-item-head"><strong>{item.taskLabel}</strong><span>{item.field==="dependency"?<GitBranch size={15}/>:<Users size={15}/>} {labels[item.field]}</span></div>
   <div className="recovery-compare-beforeafter"><div><small>ORIGINAL VALUE</small><span>{render(item.field,item.before)}</span></div><ArrowRight size={18} aria-hidden="true"/><div><small>PROPOSED VALUE</small><strong>{render(item.field,item.after)}</strong></div></div>
   {item.matchesCurrent===false&&item.field!=="dependency"&&<p className="recovery-compare-warning">Saved now · <strong>{item.current === undefined ? "Unavailable" : render(item.field, item.current)}</strong>. This differs from the original value.</p>}
   {item.duplicate&&<p className="recovery-compare-warning">Multiple changes target this same task field.</p>}
   {item.matchesCurrent===null&&item.field!=="dependency"&&<p className="recovery-compare-warning">Task was not found in the current snapshot.</p>}
   {item.field==="dependency"&&<p className="recovery-compare-hint">Dependency change is a proposal only. Existing edges and cycles are checked by the server at approval.</p>}
  </li>)}</ol>
  <p className="recovery-compare-footer">Read-only visual comparison. No forecast of saved time, no task modification and no automatic approval.</p>
 </section>;
}
