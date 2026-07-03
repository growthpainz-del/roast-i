import React, { useState, useEffect, useRef } from 'react';
import { Send, Cpu, Plus, Loader2, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import MessageBubble from '@/components/agent/MessageBubble';

const AGENT_NAME = 'archi_super';

export default function ArchiSuper() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [showList, setShowList] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { loadConversations(); }, []);
  useEffect(() => { if (activeId) subscribe(activeId); }, [activeId]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const loadConversations = async () => {
    try {
      const list = await base44.agents.listConversations({ agent_name: AGENT_NAME });
      setConversations(list || []);
      if (list && list.length > 0) {
        setActiveId(list[0].id);
        setMessages(list[0].messages || []);
      } else {
        startNewConversation();
      }
    } catch (e) {
      console.error('Failed to load conversations', e);
      startNewConversation();
    } finally {
      setLoadingList(false);
    }
  };

  const startNewConversation = async () => {
    try {
      const conv = await base44.agents.createConversation({
        agent_name: AGENT_NAME,
        metadata: { name: 'New Archi Session', description: 'Archi Super build session' }
      });
      setConversations(prev => [conv, ...prev]);
      setActiveId(conv.id);
      setMessages([]);
      setShowList(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (e) {
      console.error('Failed to create conversation', e);
    }
  };

  const selectConversation = async (conv) => {
    setActiveId(conv.id);
    try {
      const full = await base44.agents.getConversation(conv.id);
      setMessages(full.messages || []);
    } catch (e) {
      setMessages(conv.messages || []);
    }
    setShowList(false);
  };

  const subscribe = (convId) => {
    const unsubscribe = base44.agents.subscribeToConversation(convId, (data) => {
      setMessages(data.messages || []);
    });
    return unsubscribe;
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending || !activeId) return;
    setSending(true);
    setInput('');

    try {
      const conv = conversations.find(c => c.id === activeId) || { id: activeId };
      await base44.agents.addMessage(conv, { role: 'user', content: text });
    } catch (err) {
      console.error('Message failed', err);
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-7rem)] flex flex-col bg-[#0a0a0a] text-[#00ff00]">
      {/* Header */}
      <div className="sticky top-12 z-20 bg-black/90 backdrop-blur-sm border-b border-[#00ff00]/20 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#00ff00]" />
          <span className="font-mono font-bold text-sm tracking-widest">ARCHI SUPER</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowList(v => !v)}
            className="p-1.5 rounded border border-[#00ff00]/20 text-[#00ff00]/60 hover:text-[#00ff00] hover:border-[#00ff00]/50 transition-all"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={startNewConversation}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-[#00ff00]/30 text-[#00ff00]/80 hover:text-[#00ff00] hover:bg-[#00ff00]/10 font-mono text-xs transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> NEW
          </button>
        </div>
      </div>

      {/* Conversation list dropdown */}
      <AnimatePresence>
        {showList && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-black/95 border-b border-[#00ff00]/20 overflow-hidden"
          >
            <div className="max-h-64 overflow-y-auto">
              {loadingList ? (
                <div className="px-4 py-3 text-center font-mono text-xs text-[#00ff00]/40">Loading…</div>
              ) : conversations.length === 0 ? (
                <div className="px-4 py-3 text-center font-mono text-xs text-[#00ff00]/40">No sessions yet</div>
              ) : conversations.map(c => (
                <button
                  key={c.id}
                  onClick={() => selectConversation(c)}
                  className={`w-full text-left px-4 py-2.5 border-b border-[#00ff00]/5 hover:bg-[#00ff00]/5 transition-colors ${activeId === c.id ? 'bg-[#00ff00]/10' : ''}`}
                >
                  <div className="font-mono text-xs text-[#00ff00]/80 truncate">
                    {c.metadata?.name || 'Untitled session'}
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center px-6 py-16">
            <Cpu className="w-10 h-10 text-[#00ff00]/30 mb-3" />
            <p className="font-mono text-sm text-[#00ff00]/50 mb-1">ARCHI SUPER ONLINE</p>
            <p className="font-mono text-xs text-[#00ff00]/30 max-w-xs leading-relaxed">
              Your architecture build partner. Ask it to audit a project, inject phonetic DNA, run the AGTL loop, or drive the full autonomous pipeline.
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <MessageBubble key={i} message={m} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="sticky bottom-0 bg-black/95 backdrop-blur-sm border-t border-[#00ff00]/20 p-3 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center gap-2 max-w-3xl mx-auto">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tell Archi what to build, audit, or chase…"
            disabled={sending}
            className="flex-1 bg-black border border-[#00ff00]/30 rounded-lg px-3 py-2.5 text-[#00ff00] font-mono text-sm focus:border-[#00ff00] focus:outline-none transition-colors disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="flex items-center justify-center w-10 h-10 rounded-lg border border-[#00ff00]/40 bg-[#00ff00]/10 text-[#00ff00] hover:bg-[#00ff00]/20 transition-all disabled:opacity-40"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}