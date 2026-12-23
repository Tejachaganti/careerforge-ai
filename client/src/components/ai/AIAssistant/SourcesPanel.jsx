import { useState } from "react"
import { FiChevronDown, FiFileText } from "react-icons/fi"

export default function SourcesPanel({ sources }) {
  const [open, setOpen] = useState(false); const items = [...new Map((sources || []).map((source, index) => [source.metadata?.documentId || index, source.metadata || {}])).values()]
  if (!items.length) return null
  return <div className="new-ai-sources"><button onClick={() => setOpen((value) => !value)} aria-expanded={open}><FiChevronDown className={open ? "rotate-180" : ""}/> Sources · {items.length}</button>{open && <div>{items.map((source, index) => <p key={source.documentId || index}><FiFileText/><span><b>{source.title || source.type || "Retrieved document"}</b><small>{source.type ? `${source.type} document` : "Retrieved document"}</small></span></p>)}</div>}</div>
}
