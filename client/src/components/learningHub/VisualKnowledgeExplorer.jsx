import { useState } from "react";
import { FiGitBranch, FiBookmark, FiMessageCircle, FiArrowRight } from "react-icons/fi";
import { Badge, Button } from "../ui/DesignSystem";

const DIAGRAM_TYPE_LABELS = {
  concept_map: "Concept Map",
  mind_map: "Mind Map",
  architecture: "Architecture",
  flowchart: "Flowchart",
  sequence: "Sequence",
  comparison: "Comparison",
};

const ROLE_STYLES = {
  start: "border-emerald-500/40 bg-emerald-950/50 text-emerald-200",
  root: "border-violet-500/50 bg-violet-950/60 text-violet-100",
  process: "border-sky-500/40 bg-sky-950/50 text-sky-100",
  storage: "border-amber-500/40 bg-amber-950/50 text-amber-100",
  output: "border-indigo-500/40 bg-indigo-950/50 text-indigo-100",
  option: "border-slate-700 bg-slate-900/90 text-slate-200",
  concept: "border-slate-700 bg-[#141923] text-slate-100",
};

export default function VisualKnowledgeExplorer({
  diagram,
  onSelectNodeTopic,
  onSaveDiagram,
  onChangeType,
  loading = false,
  compact = false,
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  if (!diagram) return null;

  const nodes = Array.isArray(diagram.nodes) ? diagram.nodes : [];
  const edges = Array.isArray(diagram.edges) ? diagram.edges : [];
  const rows = Array.isArray(diagram.rows) ? diagram.rows : [];
  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0] || null;
  const typeLabel = DIAGRAM_TYPE_LABELS[diagram.type] || "Visual Map";

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300">
            <FiGitBranch />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-black text-slate-100 truncate">
                {diagram.title || "Visual Knowledge Explorer"}
              </h4>
              <Badge tone="indigo" size="xs">
                {typeLabel}
              </Badge>
            </div>
            {diagram.summary && (
              <p className="text-xs text-slate-400 mt-0.5">{diagram.summary}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onChangeType && !compact && (
            <select
              aria-label="Diagram type"
              value={diagram.type || "concept_map"}
              disabled={loading}
              onChange={(e) => onChangeType(e.target.value)}
              className="text-[11px] font-semibold rounded-lg border border-slate-700 bg-[#141923] text-slate-200 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              {Object.entries(DIAGRAM_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          )}
          {onSaveDiagram && (
            <Button
              variant="outline"
              size="xs"
              className="!border-slate-700 !text-slate-200 hover:!bg-slate-800"
              onClick={() => onSaveDiagram(diagram)}
            >
              <FiBookmark className="mr-1" /> Save Visual
            </Button>
          )}
        </div>
      </div>

      {/* Comparison Matrix Visualization */}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#141923] text-slate-300 border-b border-slate-800">
                <th className="py-2.5 px-3 font-bold">Dimension</th>
                <th className="py-2.5 px-3 font-bold text-violet-300">Option A</th>
                <th className="py-2.5 px-3 font-bold text-sky-300">Option B</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {rows.map((r, i) => (
                <tr key={i} className="bg-[#10141d]">
                  <td className="py-2 px-3 font-semibold text-slate-100">{r.dimension}</td>
                  <td className="py-2 px-3">{r.optionA}</td>
                  <td className="py-2 px-3">{r.optionB}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Responsive Interactive Node-Flow Graph */}
      {nodes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {nodes.map((node, idx) => {
            const isSelected = activeNode?.id === node.id;
            const roleClass = ROLE_STYLES[node.role] || ROLE_STYLES.concept;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedNodeId(node.id)}
                className={`text-left rounded-xl p-3 border transition cursor-pointer flex flex-col justify-between gap-2 ${roleClass} ${
                  isSelected ? "ring-2 ring-violet-400/70 shadow-lg shadow-violet-950/30" : "hover:border-slate-500"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-80">
                  <span>Step {idx + 1} · {node.role || "concept"}</span>
                  {idx < nodes.length - 1 && <FiArrowRight className="hidden lg:inline text-slate-400" />}
                </div>
                <span className="text-xs font-bold leading-snug break-words">
                  {node.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Relationships Strip */}
      {edges.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {edges.map((edge, idx) => {
            const fromNode = nodes.find((n) => n.id === edge.from);
            const toNode = nodes.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            return (
              <span
                key={`${edge.from}-${edge.to}-${idx}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141923] border border-slate-800 text-slate-300"
              >
                <strong className="text-slate-100">{fromNode.label}</strong>
                <span className="text-violet-400">→{edge.label ? ` (${edge.label}) →` : ""}</span>
                <strong className="text-slate-100">{toNode.label}</strong>
              </span>
            );
          })}
        </div>
      )}

      {/* Selected Node Inspection & Deep-Dive Trigger */}
      {activeNode && (
        <div className="rounded-xl border border-slate-800 bg-[#141923] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
              Selected Node: {activeNode.label}
            </span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeNode.detail || "Click Explore Node to ask the AI Studio tutor about this component."}
            </p>
          </div>
          {onSelectNodeTopic && (
            <Button
              variant="secondary"
              size="xs"
              className="shrink-0"
              onClick={() => onSelectNodeTopic(activeNode.label)}
            >
              <FiMessageCircle className="mr-1" /> Explore Node
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
