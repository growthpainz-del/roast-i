import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import RoastDisplay from '@/components/roast/RoastDisplay';
import AnnotatedListenPanel from '@/components/roast/AnnotatedListenPanel';
import SpectralBadge from '@/components/spectral/SpectralBadge';
import ConvergenceBanner from '@/components/roast/ConvergenceBanner';
import ShareButtons from '@/components/roast/ShareButtons';
import DeltaScorePanel from '@/components/roast/DeltaScorePanel';
import RoastFeedbackForm from '@/components/roast/RoastFeedbackForm';

export default function SharedRoast() {
  const { id } = useParams();
  const [roast, setRoast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const res = await base44.functions.invoke('getSharedRoast', { analysis_id: id, share_token: urlParams.get('t') });
        if (cancelled) return;
        if (res.data?.error) { setError(res.data.error); }
        else {
          setRoast(res.data);
          base44.analytics.track({ eventName: 'shared_roast_viewed' });
        }
      } catch (e) {
        if (!cancelled) setError(e.message || 'Failed to load roast');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#00ff00]/20 border-t-[#00ff00] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !roast) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-red-500 font-mono text-sm mb-4">⚠ {error || 'Roast not found'}</p>
          <Link to="/" className="text-[#00ff00] font-mono text-xs underline">← Back to Roast-I</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      <div className="fixed inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: `linear-gradient(rgba(0,255,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,0,0.1) 1px, transparent 1px)`, backgroundSize: '50px 50px' }} />
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-3xl">
        {/* Header */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-block">
            <h1 className="text-3xl md:text-5xl font-mono font-black tracking-tight">
              <span className="text-[#00ff00]">ROAST</span><span className="text-white">-I</span>
            </h1>
          </Link>
          <div className="mt-3 inline-block px-3 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded font-mono text-[10px] text-[#00ff00]/60 tracking-wider">
            SHARED ROAST
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-4">
          <SpectralBadge analysisData={roast} size="sm" />
          <RoastDisplay data={roast} currentTime={0} />
          <AnnotatedListenPanel commentary={roast.commentary || []} currentTime={0} onSeek={null} onAmendPrompt={null} />
          <ConvergenceBanner roastData={roast} />
          {roast.delta && <DeltaScorePanel delta={roast.delta} detection={roast.detection} trackName={roast.track_name} />}

          {/* Metrics */}
          {roast.metrics && Object.keys(roast.metrics).length > 0 && (
            <div className="border border-[#00ff00]/20 rounded-lg p-4 bg-black/40">
              <p className="text-[#00ff00]/60 font-mono text-xs mb-3 tracking-wider">[ METRICS ]</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Detected BPM', value: roast.metrics.detected_bpm },
                  { label: 'Energy', value: roast.metrics.energy_level != null ? `${Math.round(roast.metrics.energy_level > 1 ? roast.metrics.energy_level / 10 : roast.metrics.energy_level * 100)}%` : null },
                  { label: 'Danceability', value: roast.metrics.danceability != null ? `${Math.round(roast.metrics.danceability > 1 ? roast.metrics.danceability / 10 : roast.metrics.danceability * 100)}%` : null },
                  { label: 'Valence', value: roast.metrics.valence != null ? `${Math.round(roast.metrics.valence > 1 ? roast.metrics.valence / 10 : roast.metrics.valence * 100)}%` : null },
                  { label: 'Loudness', value: roast.metrics.loudness != null ? `${roast.metrics.loudness} dB` : null },
                ].filter(r => r.value != null).map(r => (
                  <div key={r.label} className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded">
                    <div className="text-[#00ff00]/50 font-mono text-[10px] uppercase">{r.label}</div>
                    <div className="text-white font-mono text-base">{r.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Remix prompt */}
          {roast.remix_prompt && (
            <div className="border border-[#00ff00]/20 rounded-lg p-4 bg-black/40">
              <p className="text-[#00ff00]/60 font-mono text-xs mb-2 tracking-wider">[ REMIX PROMPT ]</p>
              <p className="font-mono text-xs text-white/80 leading-relaxed whitespace-pre-wrap">{roast.remix_prompt}</p>
            </div>
          )}

          {/* Feedback */}
          <RoastFeedbackForm analysisId={id} trackName={roast.track_name} />

          {/* Share */}
          <ShareButtons trackName={roast.track_name} verdict={roast.verdict} analysisId={id} />

          <div className="text-center pt-4">
            <Link to="/" className="inline-block px-6 py-3 bg-[#00ff00] text-black font-mono font-bold text-sm rounded-lg hover:bg-white transition-colors">
              ▶ ROAST YOUR OWN TRACK
            </Link>
          </div>
        </motion.div>

        <p className="mt-10 text-center text-[#00ff00]/30 font-mono text-[10px]">[ NO FEELINGS WERE SPARED IN THE MAKING OF THIS ROAST ]</p>
      </div>
    </div>
  );
}