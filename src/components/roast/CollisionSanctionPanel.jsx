import React, { useState, useMemo } from 'react';
import { Shield, Loader2, AlertCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import {
  runSpectralCollisionVerification,
  getDetectedCollisions,
  isSanctionedCollision,
} from '@/utils/spectralCollisionAnalysis';

// Displays each detected spectral collision with a "Rule Intentional" action.
// Sanctions are written to the DeclaredIntent entity — the artist's ruling,
// not the tool's. The embedded declared_intent on analysisData is also patched
// in-place so the next prompt generation reflects the sanction immediately.
export default function CollisionSanctionPanel({ analysisData, onSanctionApplied }) {
  const [sanctioningId, setSanctioningId] = useState(null);
  const [localSanctions, setLocalSanctions] = useState([]);
  const [error, setError] = useState(null);

  const verificationResult = useMemo(() => {
    if (!analysisData?.spectral_analysis?.elements?.length) return null;
    return runSpectralCollisionVerification(analysisData);
  }, [analysisData?.id, analysisData?.track_name]);

  const detectedCollisions = useMemo(
    () => getDetectedCollisions(verificationResult),
    [verificationResult],
  );

  if (!verificationResult?.hasSpectralData) return null;
  if (detectedCollisions.length === 0) return null;

  const existingSanctions = analysisData?.declared_intent?.sanctioned_collisions || [];
  const allSanctions = [...existingSanctions, ...localSanctions];

  const handleSanction = async (collision) => {
    setSanctioningId(collision.id);
    setError(null);
    try {
      const intentTrackName = analysisData?.declared_intent?.track_name || analysisData?.track_name;
      const intents = await base44.entities.DeclaredIntent.filter({
        track_name: intentTrackName,
        is_current: true,
      });

      let intent = intents?.[0];
      if (!intent) {
        // Fallback: regex match on track name (handles mix-suffix mismatches)
        const baseName = (intentTrackName || '').replace(/\s*\([^)]*\)/g, '').trim();
        const fuzzy = await base44.entities.DeclaredIntent.filter({
          track_name: { $regex: baseName, $options: 'i' },
          is_current: true,
        });
        intent = fuzzy?.[0];
      }

      if (!intent) {
        setError(`No locked intent found for "${intentTrackName}" — lock the intent first.`);
        return;
      }

      const currentSanctions = Array.isArray(intent.sanctioned_collisions)
        ? intent.sanctioned_collisions
        : [];
      const entryWithProvenance = {
        ...collision.sanctionEntry,
        ruled_by: 'artist',
        ruled_at: new Date().toISOString(),
        ruled_on_render: analysisData?.spectral_analysis?.suno_link || analysisData?.id,
      };
      const updatedSanctions = [...currentSanctions, entryWithProvenance];

      await base44.entities.DeclaredIntent.update(intent.id, {
        sanctioned_collisions: updatedSanctions,
      });

      // Patch the embedded declared_intent in-place so generatePrompt picks it up
      if (analysisData?.declared_intent) {
        if (!Array.isArray(analysisData.declared_intent.sanctioned_collisions)) {
          analysisData.declared_intent.sanctioned_collisions = [];
        }
        analysisData.declared_intent.sanctioned_collisions.push(entryWithProvenance);
      }

      setLocalSanctions((prev) => [...prev, entryWithProvenance]);

      if (onSanctionApplied) onSanctionApplied();
    } catch (err) {
      setError(err?.message || 'Failed to save ruling');
    } finally {
      setSanctioningId(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Shield className="w-3.5 h-3.5" style={{ color: 'rgba(204,255,0,0.6)' }} />
        <span
          className="font-mono text-[10px] uppercase tracking-widest"
          style={{ color: 'rgba(204,255,0,0.5)' }}
        >
          SPECTRAL COLLISIONS — RULE INTENTIONAL?
        </span>
      </div>

      {detectedCollisions.map((c) => {
        const sanctioned = isSanctionedCollision(allSanctions, {
          collision_type: c.collision_type,
          element: c.element,
          zone: c.zone,
          involved_elements: c.element ? [c.element] : [],
        });
        return (
          <div
            key={c.id}
            className="px-3 py-2 rounded space-y-1"
            style={{
              background: sanctioned ? 'rgba(0,255,0,0.04)' : 'rgba(255,100,0,0.06)',
              border: `1px solid ${sanctioned ? 'rgba(0,255,0,0.2)' : 'rgba(255,100,0,0.3)'}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-mono text-[10px] uppercase tracking-wider"
                style={{ color: sanctioned ? 'rgba(0,255,0,0.6)' : '#ff6400' }}
              >
                {sanctioned ? '✓ RULED INTENTIONAL' : c.label}
              </span>
              {!sanctioned && (
                <button
                  onClick={() => handleSanction(c)}
                  disabled={sanctioningId === c.id}
                  className="px-2 py-0.5 border rounded font-mono text-[10px] transition-all flex items-center gap-1"
                  style={{ borderColor: '#CCFF00', color: '#CCFF00', background: 'transparent' }}
                >
                  {sanctioningId === c.id ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <Shield className="w-2.5 h-2.5" />
                  )}
                  {sanctioningId === c.id ? 'SAVING' : 'RULE INTENTIONAL'}
                </button>
              )}
            </div>
            <p className="font-mono text-[9px]" style={{ color: 'rgba(255,255,255,0.4)' }}>
              {c.detail}
            </p>
          </div>
        );
      })}

      {error && (
        <div className="flex items-start gap-2 px-3 py-2 rounded" style={{ background: 'rgba(255,0,0,0.08)', border: '1px solid rgba(255,0,0,0.3)' }}>
          <AlertCircle className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />
          <span className="font-mono text-[9px] text-red-400">{error}</span>
        </div>
      )}

      <p className="font-mono text-[9px]" style={{ color: 'rgba(255,255,255,0.25)' }}>
        Ruling a collision intentional exempts it from corrective prompt generation. Your ruling — not the tool's.
      </p>
    </div>
  );
}