import { FiBookmark, FiCpu, FiEdit2, FiFileText, FiTrash2 } from "react-icons/fi"

export default function ConversationItem({ conversation, active, pinned, title, onOpen, onPin, onRename, onDelete }) {
  const resume = /resume|ats|cv/i.test(title)
  const time = conversation.updatedAt || conversation.createdAt || conversation.messages?.at(-1)?.createdAt
  const label = time ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(time)) : ""
  return <button className={`new-ai-conversation ${active ? "is-active" : ""}`} onClick={onOpen}><span className="new-ai-conversation-icon">{resume ? <FiFileText/> : <FiCpu/>}</span><span className="new-ai-conversation-copy"><b>{title}</b><small>{label}</small></span><span className="new-ai-conversation-actions"><span role="button" tabIndex={0} title={pinned ? "Unpin" : "Pin"} onClick={(event) => { event.stopPropagation(); onPin() }}><FiBookmark className={pinned ? "fill-current" : ""}/></span><span role="button" tabIndex={0} title="Rename" onClick={(event) => { event.stopPropagation(); onRename() }}><FiEdit2/></span><span role="button" tabIndex={0} title="Delete" onClick={(event) => { event.stopPropagation(); onDelete() }}><FiTrash2/></span></span></button>
}
