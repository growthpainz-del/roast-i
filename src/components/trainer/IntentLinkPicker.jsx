import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Link2 } from 'lucide-react';

// Shown when audio has loaded but the filename didn't match any intent —
// lists recent locked DeclaredIntents so the artist can link one manually
// instead of re-uploading with a matching name.
export default function IntentLinkPicker({ onLink }) {
  const [intents, setIntents] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [linkingId, setLinkingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.DeclaredIntent.filter({}, '-created_date', 15);
        if (!cancelled) setIntents((list || []).filter(d => !d.is_draft));
      } catch (_) {
        if (!cancelled) setErr('Could not load recent intents — check connection and retry.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleLink = async (intent) => {
    setLinkingId(intent.id);
    try {
      await onLink(intent);
    } finally {
      setLinkingId(null);
    }
  };

  return (
    <div className="mt-3">
      <p className="font-mono text-[11px] text-amber-300/60 flex items-center gap-1.5 mb-2">
        <Link2 className="w-3.5 h-3.5" /> LINK AN INTENT TO THIS AUDIO
      </p>
      {loading && (
        <p className="font-mono text-[11px] text-white/40 py-2">Loading recent intents…</p>
      )}
      {err && <p className="font-mono text-[11px] text-red-400/80 py-2">{err}</p>}
      {intents && intents.length === 0 && (
        <p className="font-mono text-[11px] text-white/40 py-2">No locked intents found — declare one first.</p>
      )}
      {intents && intents.length > 0 && (
        <div className="max-h-56 overflow-y-auto rounded border border-white/10 divide-y divide-white/5">
          {intents.map(d => (
            <button
              key={d.id}
              onClick={() => handleLink(d)}
              disabled={linkingId !== null}
              className="w-full text-left px-3 py-2 hover:bg-white/5 disabled:opacity-50 transition-colors"
            >
              <span className="font-mono text-[11px] text-white/80">
                {linkingId === d.id ? 'Linking…' : d.track_name}
              </span>
              <span className="font-mono text-[10px] text-white/35 ml-2">
                {d.version ? `v${d.version}` : ''}{d.created_date ? ` · ${new Date(d.created_date).toLocaleDateString()}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}