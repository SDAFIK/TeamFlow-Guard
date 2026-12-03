"use client";
import {useMemo,useState} from "react";
import {AlertTriangle,ArrowRight,Clock3,ShieldAlert} from "lucide-react";
import type {Graph,Risk} from "@/lib/api";
import {impactRows,impactSummary} from "@/domain/risk-impact";
import "./risk-impact-visualizer.css";

export default function RiskImpactVisualizer({graph,risks,onSelect}:{graph:Graph;risks:Risk[];onSelect:(id:string)=>void}){
 const rows=useMemo(()=>impactRows(graph.nodes,graph.edges,risks),[graph.nodes,graph.edges,risks]);
 const summary=useMemo(()=>impactSummary(rows),[rows]);
 const [chosen,setChosen]=useState<string>("");
 const chosenRow=rows.find(r=>r.id===chosen)??rows[0];
 return <section className="risk-impact-panel" aria-label="Risk impact visualizer">
  <header className="risk-impact-header"><div><span className="section-kicker">EVIDENCE TO IMPACT</span><h3>Risk impact visualizer</h3><p>Trace saved risk findings through actual dependencies. Exposure is not a prediction that downstream work will fail.</p></div><ShieldAlert aria-hidden="true" size={25}/></header>
  <div className="risk-impact-stats"><div><strong>{summary.fresh}</strong><span>Fresh active sources</span></div><div><strong>{summary.uniqueAffected}</strong><span>Unique unfinished tasks exposed</span></div><div><strong>{summary.stale}</strong><span>Stale sources to refresh</span></div></div>
  {!rows.length?<p className="risk-impact-empty">No active risk evidence is mapped to tasks in this workspace.</p>:<>
   <label className="risk-impact-label" htmlFor="risk-impact-source">Evidence source</label>
   <select id="risk-impact-source" value={chosenRow?.id??""} onChange={event=>setChosen(event.target.value)}>
    {rows.map(row=><option key={row.id} value={row.id}>{row.source.key} — {row.title}{row.stale?" (stale)":""}</option>)}
   </select>
   {chosenRow&&<div className="risk-impact-detail">
    <div className="risk-impact-source"><div><span className="risk-impact-eyebrow">DIRECT EVIDENCE · {chosenRow.kind.replaceAll("_"," ")}</span><h4>{chosenRow.source.key} · {chosenRow.source.title}</h4><p>{chosenRow.reason}</p><small>Source: {chosenRow.origin} · Observed: {Number.isFinite(Date.parse(chosenRow.observedAt))?new Date(chosenRow.observedAt).toLocaleString():"Time unavailable"}</small></div><span className={chosenRow.stale?"risk-impact-stale":"risk-impact-fresh"}>{chosenRow.stale?<><Clock3 size={14}/> Stale evidence</>:<><ShieldAlert size={14}/> Active evidence</>}</span></div>
    {chosenRow.stale&&<p className="risk-impact-advisory"><AlertTriangle size={16}/> Evidence is older than the existing freshness threshold. Refresh its source before relying on it.</p>}
    <div className="risk-impact-trace"><strong>Downstream exposure · {chosenRow.reportedCount} unfinished {chosenRow.reportedCount === 1 ? "task" : "tasks"} in current graph</strong><p>Derived from saved dependency links and the existing risk engine. Direct evidence applies to the source task only.</p>
    {chosenRow.impacted.length?<ul>{chosenRow.impacted.map(task=><li key={task.id}><div className="risk-impact-path"><span>{chosenRow.source.key}</span>{(chosenRow.paths[task.id]??[]).slice(1).map(id=><span key={id}><ArrowRight size={12} aria-hidden="true"/>{graph.nodes.find(t=>t.id===id)?.key??"Unknown"}</span>)}{!chosenRow.paths[task.id]&&<span>Path unavailable in current saved graph</span>}</div><button type="button" onClick={()=>onSelect(task.id)}>{task.key} · {task.title} <ArrowRight size={14}/></button></li>)}</ul>:!chosenRow.missingTasks && <p>No unfinished downstream tasks in the current graph.</p>}
    {chosenRow.missingTasks > 0 && <p className="risk-impact-advisory">The evidence references {chosenRow.missingTasks} downstream {chosenRow.missingTasks === 1 ? "task" : "tasks"} missing from the current graph. Completion status and dependency paths are unavailable for these references.</p>}
    {chosenRow.unresolved&&<p className="risk-impact-advisory">Some reported downstream tasks cannot be traced in the current saved graph. Review the source data.</p>}
    </div>
   </div>}
  </>}
  <footer>Read-only view · Plan v{graph.plan_version} · No automatic changes or approvals</footer>
 </section>;
}
