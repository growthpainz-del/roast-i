import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const STATUS_ICON = {
  pending: '⏳', running: '⚙️', in_progress: '⚙️', completed: '✓', success: '✓', failed: '✗', error: '✗'
};

function ToolCall({ toolCall }) {
  const [expanded, setExpanded] = useState(false);
  const status = toolCall.status || 'pending';
  const isFailed = ['failed', 'error'].includes(status) || (typeof toolCall.results === 'string' && /error|failed/i.test(toolCall.results));
  const proj = toolCall.display_projection || {};
  const hideDetails = proj.hide_details && proj.details_redacted;

  let parsedArgs = toolCall.arguments_string;
  try { parsedArgs = JSON.parse(toolCall.arguments_string); } catch {}

  let parsedResults = toolCall.results;
  if (typeof parsedResults === 'string') {
    try { parsedResults = JSON.parse(parsedResults); } catch {}
  }
  const failedResults = parsedResults && typeof parsedResults === 'object' && parsedResults.success === false;

  const label = proj.active_label || (status === 'success' || status === 'completed' ? proj.label : `${toolCall.name || 'tool'}`);
  const statusLabel = isFailed || failedResults ? (proj.error_label || 'FAILED') : (['pending', 'running', 'in_progress'].includes(status) ? (proj.active_label || label) : (proj.label || label));

  return (
    <div className="mt-2 text-xs border border-purple-500/20 rounded bg-purple-500/5 overflow-hidden">
      <button onClick={() => !hideDetails && setExpanded(!expanded)} className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left">
        <span className="font-mono text-sm">{STATUS_ICON[status] || '•'}</span>
        <span className={`font-mono text-[11px] flex-1 ${isFailed || failedResults ? 'text-red-400' : 'text-purple-300'}`}>
          {statusLabel}
        </span>
        {!hideDetails && (
          expanded ? <ChevronUp className="w-3 h-3 text-white/30" /> : <ChevronDown className="w-3 h-3 text-white/30" />
        )}
      </button>
      {expanded && !hideDetails && (
        <div className="px-2.5 pb-2.5 space-y-2 border-t border-purple-500/10 pt-2">
          {parsedArgs && Object.keys(parsedArgs).length > 0 && (
            <div>
              <p className="font-mono text-[9px] text-white/30 mb-0.5">PARAMETERS</p>
              <pre className="font-mono text-[10px] text-white/60 overflow-x-auto whitespace-pre-wrap break-words">{JSON.stringify(parsedArgs, null, 2)}</pre>
            </div>
          )}
          {parsedResults !== undefined && parsedResults !== null && (
            <div>
              <p className="font-mono text-[9px] text-white/30 mb-0.5">RESULT</p>
              <pre className={`font-mono text-[10px] overflow-x-auto whitespace-pre-wrap break-words ${failedResults ? 'text-red-400/80' : 'text-white/60'}`}>{typeof parsedResults === 'string' ? parsedResults : JSON.stringify(parsedResults, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-lg px-3 py-2 ${isUser ? 'bg-[#00ff00]/15 border border-[#00ff00]/30' : 'bg-purple-500/10 border border-purple-500/25'}`}>
        {!isUser && (
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-purple-400 font-mono text-[10px] font-bold tracking-wider">🤖 ARCHI SUPER</span>
          </div>
        )}
        {message.content && (
          isUser
            ? <p className="font-mono text-sm text-[#00ff00]/90 whitespace-pre-wrap break-words">{message.content}</p>
            : <div className="prose prose-sm prose-invert max-w-none text-purple-100/90 text-sm"><ReactMarkdown>{message.content}</ReactMarkdown></div>
        )}
        {message.tool_calls?.map((tc, i) => <ToolCall key={i} toolCall={tc} />)}
      </div>
    </div>
  );
}