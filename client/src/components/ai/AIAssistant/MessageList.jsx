import MessageItem from "./MessageItem"

export default function MessageList({ messages, loading, onRegenerate, onSpeak }) {
  return <div className="new-ai-messages">{messages.map((message, index) => <MessageItem key={message.id || message.messageId || `${message.role}:${message.createdAt}:${message.content}`} message={message} onSpeak={onSpeak} onRegenerate={() => onRegenerate(index)}/>)}{loading && <div className="new-ai-thinking"><span>CareerForge AI is thinking</span><i/><i/><i/></div>}</div>
}
