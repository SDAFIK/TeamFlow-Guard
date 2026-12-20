"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useUpdateNodeInternals,
  useStore,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
  type Edge,
  type Connection,
} from "@xyflow/react";
import { GitBranch, ArrowUpRight, Maximize2, RotateCcw, ArrowRight, ArrowDown, Link2, Focus, ShieldAlert, Layers3, Network } from "lucide-react";
import type { Graph, Risk, Task, Person } from "@/lib/api";
import { downstream, validateGraph } from "@/domain/graph";
import { layoutDependencyGraph } from "@/domain/graph-layout";
import {diagramFocus, type DiagramLens} from "@/domain/graph-presentation";
import { Badge, statusLabels } from "./ui";
import RiskImpactVisualizer from "./risk-impact-visualizer";
import "@xyflow/react/dist/style.css";

type TaskNode = Node<{ task: Task; flag: string; risky: boolean; owner: string; dimmed: boolean; vertical:boolean; connectable:boolean }, "task">;
function TaskCard({ id,data }: NodeProps<TaskNode>) {
  // The entire canvas scales, including text. Compensate within the fixed node bounds.
  const labelSize = useStore(state => {
    const zoom = state.transform[2];
    return zoom < 0.78 ? Math.min(62, Math.ceil(14 / zoom)) : 0;
  });
  const compact = labelSize > 0;
  const update=useUpdateNodeInternals();
  useEffect(()=>{update(id);},[id,data.vertical,data.connectable,update]);
  return (
    <div className={`graph-task ${compact ? "compact-label" : ""} ${data.flag} ${data.risky ? "has-risk" : ""} ${data.dimmed?"dimmed":""}`}>
      <Handle type="target" position={data.vertical?Position.Top:Position.Left} isConnectable={data.connectable} />
      <div className="graph-v4-card-head"><small style={compact ? {fontSize: labelSize} : undefined}>{data.task.key}</small><span className="graph-v4-task-type" aria-hidden="true">{data.risky?"● Attention":data.flag==="selected"?"● Focus":"Task"}</span></div>
      <strong>{data.task.title}</strong>
      <span className="graph-owner">{data.owner} · {data.task.estimate_hours}h estimated</span>
      <Badge value={data.flag === "risk" ? "at risk" : data.task.status} />
      <Handle type="source" position={data.vertical?Position.Bottom:Position.Right} isConnectable={data.connectable} />
    </div>
  );
}
const nodeTypes = { task: TaskCard };
const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function downstreamIds(graph:Graph,id:string){return downstream(graph.nodes.map(t=>t.id),graph.edges,id); }
export default function DependencyMap({
  graph,
  risks,
  onSelect,
  onOpen,
  expanded = false,
  members = [],
  onOpenTask,
  onConnectProposal,
}: {
  graph: Graph;
  risks: Risk[];
  onSelect: (id: string) => void;
  onOpen?: () => void;
  expanded?: boolean;
  members?: Person[];
  onOpenTask?: (id:string)=>void;
  onConnectProposal?: (source:string,target:string)=>void;
}) {
  const [vertical,setVertical]=useState(false);
  const [lens,setLens]=useState<DiagramLens>("all");

  const [linkMode,setLinkMode]=useState(false);
  const [linkSource,setLinkSource]=useState<string>("");
  const [linkError,setLinkError]=useState("");
  const [positions,setPositions]=useState<Record<string,{x:number;y:number}>>({});
  const canvas = useRef<HTMLDivElement>(null);
  const flow=useRef<ReactFlowInstance<TaskNode>|null>(null);
  const initFlow=(instance:ReactFlowInstance<TaskNode>)=>{flow.current=instance;};
  useEffect(()=>{const timer=window.setTimeout(()=>{if(window.matchMedia("(max-width: 680px)").matches)setVertical(true);},0);return()=>window.clearTimeout(timer);},[]);
  useEffect(()=>{const timer=window.setTimeout(()=>void flow.current?.fitView({padding:.16,maxZoom:1.15,duration:prefersReducedMotion()?0:350}),100);return()=>window.clearTimeout(timer);},[vertical]);
  const selected=graph.nodes.find(t=>t.id===graph.selected_task_id);
  const activeRiskTasks = new Set(risks.filter(r=>r.active&&!r.stale_evidence).map(r=>r.evidence.task_id).filter(id=>graph.nodes.some(t=>t.id===id)));
  const riskCount = activeRiskTasks.size;
  const fit=()=>void flow.current?.fitView({padding:.16,maxZoom:1.15,duration:prefersReducedMotion()?0:350});
  const reset=()=>{setPositions({});requestAnimationFrame(fit);};
  const clearSelection=()=>{onSelect("");setLens("all");fit();};
  const focus = (id: string) => {
    onSelect(id);
    const instance = flow.current;
    const viewport = canvas.current?.getBoundingClientRect();
    if (!id || !instance || !viewport) return;
    const bounds = instance.getNodesBounds([id]);
    const start = instance.flowToScreenPosition(bounds);
    const end = instance.flowToScreenPosition({x: bounds.x + bounds.width, y: bounds.y + bounds.height});
    if (start.x >= viewport.left && start.y >= viewport.top &&
        end.x <= viewport.right && end.y <= viewport.bottom) return;
    void instance.fitView({nodes: [{id}], padding: .3, maxZoom: 1.15, duration: prefersReducedMotion() ? 0 : 250});
  };
  function readCards() {
    const instance = flow.current;
    const target = selected ?? graph.nodes[0];
    if (!instance || !target) return;
    const bounds = instance.getNodesBounds([target.id]);
    void instance.setCenter(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, {
      zoom: 1.1, duration: prefersReducedMotion() ? 0 : 240,
    });
  }
  const changeDirection=()=>{setVertical(v=>!v);setPositions({});};
  const connect=(c:Pick<Connection,"source"|"target">)=>{if(!c.source||!c.target||!onConnectProposal)return;try{if(graph.edges.some(e=>e.predecessor_id===c.source&&e.successor_id===c.target))throw Error("This dependency already exists.");if(graph.nodes.find(t=>t.id===c.target)?.status==="done")throw Error("Completed tasks cannot receive a new dependency.");validateGraph(graph.nodes.map(t=>t.id),[...graph.edges,{predecessor_id:c.source,successor_id:c.target}]);setLinkError("");setLinkMode(false);setLinkSource("");onConnectProposal(c.source,c.target);}catch(e){setLinkError((e as Error).message);}};
  const { nodes, edges, invalid } = useMemo(() => {
    const layout = layoutDependencyGraph(graph.nodes, graph.edges);
    const known=new Set(graph.nodes.map(t=>t.id));
    const riskIds = new Set(risks.filter(r=>r.active&&!r.stale_evidence&&known.has(r.evidence.task_id)).map(r=>r.evidence.task_id));
    const propagated=new Set<string>();
    if(!layout.invalid)for(const id of riskIds)for(const affected of downstreamIds(graph,id))propagated.add(affected);
    const upstream = new Set(graph.upstream_ids);
    const downstream = new Set(graph.downstream_ids);
    const focused = diagramFocus(graph.nodes.map(t=>t.id),graph.edges,[...riskIds],graph.selected_task_id,lens);
    const nodes: TaskNode[] = graph.nodes.map((task) => {
      return {
        id: task.id,
        type: "task",
        position: positions[task.id]??(vertical?{x:layout.positions[task.id].y*1.65,y:layout.positions[task.id].depth*210}:layout.positions[task.id]),
        data: {
          task, vertical, connectable:expanded&&linkMode&&Boolean(onConnectProposal),
          owner: members.find(m=>m.id===task.owner_id)?.name??"Unassigned",
          dimmed: !focused.has(task.id) || (lens==="all"&&Boolean(graph.selected_task_id&&graph.selected_task_id!==task.id&&!upstream.has(task.id)&&!downstream.has(task.id)&&!riskIds.has(task.id))),
          risky: riskIds.has(task.id),
          flag: graph.selected_task_id === task.id ? "selected"
            : downstream.has(task.id) ? "affected"
            : upstream.has(task.id) ? "upstream"
            : riskIds.has(task.id) ? "risk" : propagated.has(task.id) ? "propagated" : "",
        },
        draggable: expanded&&!linkMode,
        ariaLabel: `${task.key}: ${task.title}. ${task.status}. Click to inspect dependencies.`,
      };
    });
    const edges: Edge[] = graph.edges.filter(e=>known.has(e.predecessor_id)&&known.has(e.successor_id)&&e.predecessor_id!==e.successor_id).map((edge) => {
      const onImpactPath = graph.selected_task_id &&
        (edge.predecessor_id === graph.selected_task_id || downstream.has(edge.predecessor_id)) &&
        downstream.has(edge.successor_id);
      const onPrerequisitePath = graph.selected_task_id &&
        upstream.has(edge.predecessor_id) &&
        (edge.successor_id === graph.selected_task_id || upstream.has(edge.successor_id));
      const riskPath=(riskIds.has(edge.predecessor_id)||propagated.has(edge.predecessor_id))&&propagated.has(edge.successor_id);
      const color = onImpactPath ? "#e0ad69" : onPrerequisitePath ? "#80aaf6" : riskPath ? "#fb8c9e" : "#7195b0";
      return {
      id: `${edge.predecessor_id}-${edge.successor_id}`,
      source: edge.predecessor_id,
      target: edge.successor_id,
      type: "smoothstep",
      animated: Boolean(onImpactPath||riskPath),
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: {
        stroke: color,
        strokeWidth: onImpactPath || onPrerequisitePath || riskPath ? 3 : 2,
        opacity: !focused.has(edge.predecessor_id)||!focused.has(edge.successor_id) ? .16 : graph.selected_task_id && lens==="all" && !onImpactPath && !onPrerequisitePath ? 0.48 : 1,
      },
    }; });
    return { nodes, edges, invalid: layout.invalid };
  }, [graph, risks, positions, members, expanded,vertical,linkMode,onConnectProposal,lens]);
  return (
    <section className={`panel graph-panel graph-v3 ${expanded ? "expanded" : ""}`}>
      <div className="panel-head">
        <div>
          <span className="section-kicker">CONNECTED WORK</span>
          <h2>Dependency map</h2>
          <p>{expanded?"Fit all shows the full network. Choose a task and use Read cards to zoom in. Drag cards to rearrange your view.":"Work flows left to right. Select a task to trace its dependencies."}</p>
        </div>
        {onOpen && (
          <button
            className="icon-button"
            aria-label="Open dependencies"
            onClick={onOpen}
          >
            <ArrowUpRight size={20} />
          </button>
        )}
      </div>
      {graph.nodes.length>0&&<div className="graph-v4-overview" aria-label="Dependency diagram overview">
        <div className="graph-v4-metrics">
          <div><Network size={17} aria-hidden="true"/><strong>{graph.nodes.length}</strong><span>Tasks mapped</span></div>
          <div><GitBranch size={17} aria-hidden="true"/><strong>{graph.edges.length}</strong><span>Dependencies</span></div>
          <div className={riskCount?"graph-v4-alert":""}><ShieldAlert size={17} aria-hidden="true"/><strong>{riskCount}</strong><span>Active risk sources</span></div>
        </div>
        <div className="graph-v4-lenses" role="group" aria-label="Dependency diagram focus">
          <button type="button" className={lens==="all"?"graph-v4-active":""} aria-pressed={lens==="all"} onClick={()=>setLens("all")}><Layers3 size={15}/> Full map</button>
          <button type="button" className={lens==="risks"?"graph-v4-active":""} aria-pressed={lens==="risks"} disabled={!riskCount} onClick={()=>setLens("risks")}><ShieldAlert size={15}/> Risk paths</button>
          <button type="button" className={lens==="chain"?"graph-v4-active":""} aria-pressed={lens==="chain"} disabled={!graph.selected_task_id} onClick={()=>setLens("chain")}><Focus size={15}/> Selected chain</button>
        </div>
        <p className="graph-v4-explainer">{lens==="risks"?"Risk sources and their downstream tasks are emphasized. Other tasks remain visible for context.":lens==="chain"&&graph.selected_task_id?"The selected task, its prerequisites and its downstream dependents are emphasized.":"Select a task to trace its prerequisites and downstream impact. Risk colours indicate active evidence, not predictions."}</p>
      </div>}
      {graph.nodes.length === 0 ? (
        <div className="graph-empty"><GitBranch size={30}/><h3>No tasks to connect yet</h3><p>Add your first task. The dependency map will show saved tasks and their connections.</p></div>
      ) : <>{expanded&&<div className="graph-tools"><label>Find a task<select aria-label="Find dependency task" value={graph.selected_task_id??""} onChange={e=>focus(e.target.value)}><option value="">All tasks</option>{graph.nodes.map(t=><option key={t.id} value={t.id}>{t.key} · {t.title}</option>)}</select></label><button className="secondary" onClick={changeDirection}>{vertical?<ArrowRight size={16}/>:<ArrowDown size={16}/>} {vertical?"Horizontal":"Vertical"}</button>{onConnectProposal&&<button className="secondary" aria-pressed={linkMode} onClick={()=>{setLinkMode(v=>!v);setLinkSource("");setLinkError("");}}><Link2 size={16}/> {linkMode?"Cancel linking":"Connect tasks"}</button>}<button className="secondary" onClick={fit}><Maximize2 size={15}/> Fit all</button><button className="secondary" onClick={readCards}>Read cards</button><button className="secondary" onClick={reset}><RotateCcw size={15}/> Reset layout</button></div>}<div className="graph-legend" aria-label="Map legend">
        <span><i className="legend-dot selected"/> Selected</span>
        <span><i className="legend-dot upstream"/> Prerequisite</span>
        <span><i className="legend-dot affected"/> Downstream</span>
        <span><i className="legend-dot risk"/> Risk</span><span><i className="legend-dot propagated"/> Risk impact</span>
      </div>
      {linkMode&&<p className="graph-link-hint">Choose the predecessor and then the dependent task, or drag between their connection handles. A connection creates a proposal, never an immediate plan change.</p>}{linkError&&<p role="alert" className="error">{linkError}</p>}
      {linkMode&&<div className="graph-link-picker"><label>Connection predecessor<select aria-label="Connection predecessor" value={linkSource} onChange={e=>{setLinkSource(e.target.value);setLinkError("");}}><option value="">Choose predecessor</option>{graph.nodes.map(t=><option key={t.id} value={t.id}>{t.key} · {t.title}</option>)}</select></label><label>Connection dependent<select aria-label="Connection dependent" value="" disabled={!linkSource} onChange={e=>{if(e.target.value)connect({source:linkSource,target:e.target.value});}}><option value="">Choose dependent</option>{graph.nodes.filter(t=>t.id!==linkSource&&t.status!=="done").map(t=><option key={t.id} value={t.id}>{t.key} · {t.title}</option>)}</select></label></div>}
      {invalid && <p role="alert" className="error">Some saved links are invalid or cyclic. The map is showing a safe fallback layout; ask a manager to review dependencies.</p>}
      <div ref={canvas} className="graph-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.12, maxZoom: 1.15 }}
          zoomOnScroll={false}
          zoomActivationKeyCode={null}
          preventScrolling={false}
          minZoom={0.05}
          maxZoom={1.8}
          nodesConnectable={expanded&&linkMode&&Boolean(onConnectProposal)}
          onConnect={connect}
          nodesDraggable={expanded&&!linkMode}
          onInit={initFlow}
          onNodeDrag={(_,node)=>setPositions(prev=>({...prev,[node.id]:node.position}))}
          onNodeDragStop={(_,node)=>setPositions(prev=>({...prev,[node.id]:node.position}))}
          onPaneClick={()=>{onSelect("");if(lens==="chain")setLens("all");}}
          onNodeClick={(_, node) => {if(linkMode){if(!linkSource){setLinkSource(node.id);setLinkError("");}else connect({source:linkSource,target:node.id});return;}onSelect(node.id);}}
          onNodeDoubleClick={(_,node)=>{if(!linkMode)focus(node.id);}}
          nodesFocusable
          colorMode="dark"
        >
          <Background color="#263849" gap={22} size={1} />
          <Controls showInteractive={false} fitViewOptions={{padding: .16, maxZoom: 1.15}} />
          {expanded&&<MiniMap pannable className="graph-minimap" nodeColor={node => {
            const flag = (node.data as TaskNode["data"]).flag;
            return flag === "selected" ? "#32d5b5" : flag === "affected" ? "#e0ad69" : flag === "upstream" ? "#80aaf6" : "#52718a";
          }}/>}
        </ReactFlow>
      </div></>}
      <div className="graph-caption">
        <span>
          <GitBranch size={15} />
          {graph.edges.length} connections · Plan v{graph.plan_version}
        </span>
        <span>
          {graph.selected_task_id
            ? `${graph.upstream_ids.length} prerequisites · ${graph.downstream_ids.length} downstream tasks`
            : graph.edges.length === 0 ? "No links yet — propose a dependency to begin" : "Select any task to explore"}
        </span>
      </div>
      {expanded && selected && <p className="map-selection" role="status">
        <strong>{selected.key} · {selected.title}</strong> · {statusLabels[selected.status]}
      </p>}
      {expanded&&<RiskImpactVisualizer graph={graph} risks={risks} onSelect={focus}/>}
      {expanded&&selected&&<div className="graph-inspector" aria-label="Selected task impact"><div className="graph-inspector-head"><div><span className="section-kicker">SELECTED TASK</span><h3>{selected.key} · {selected.title}</h3><p>{members.find(m=>m.id===selected.owner_id)?.name??"Unassigned"} · {statusLabels[selected.status]??selected.status}</p></div>{onOpenTask&&<button className="secondary" onClick={()=>onOpenTask(selected.id)}>Open task <ArrowUpRight size={16}/></button>}<button className="text-link" onClick={clearSelection}>Clear selection</button></div><div className="graph-impact-columns">{[{title:"Prerequisites",ids:graph.upstream_ids},{title:"Downstream impact",ids:graph.downstream_ids}].map(group=><div key={group.title}><h3>{group.title} · {group.ids.length}</h3>{group.ids.length?group.ids.map(id=>{const task=graph.nodes.find(t=>t.id===id);return task&&<button key={id} onClick={()=>focus(id)}>{task.key} · {task.title}</button>;}):<p>No linked tasks in this direction.</p>}</div>)}</div><p className="field-help">Dragging changes only your temporary visual arrangement, not approved dependencies. Use Propose dependency to change the plan.</p></div>}
      <details className="graph-alternative" open={expanded ? true : undefined}>
        <summary>Task list and impact details</summary>
        <div>
          {graph.nodes.map((t) => (
            <button
              key={t.id}
              onClick={() => focus(t.id)}
              aria-pressed={graph.selected_task_id === t.id}
            >
              {t.key} · {t.title} · {statusLabels[t.status] ?? t.status}
              {graph.selected_task_id === t.id ? " · selected" : graph.downstream_ids.includes(t.id) ? " · downstream" : ""}
            </button>
          ))}
        </div>
      </details>
    </section>
  );
}
