import React, { useState, useEffect, useCallback } from 'react';
import { Shield, X, Loader2, AlertCircle, Gavel } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Pending Ruling Card — the confirmation gate between artist argument and
// sanctioned_collisions. Nothing is written anywhere until a button is tapped.
//
// DESIGN PRINCIPLE: no interpretation, ever. The flag_ref carries the structure
// (collision_type, element, measured values). The artist's words are stored
// verbatim as the rationale. The tap provides the authority. No LLM detects,
// extracts, or paraphrases.

// Extract [Amendment at MM:SS]: text patterns from a remix_prompt string.
// Returns [{ timestamp_str, text }] for each amendment found.
function extractAmendmentsFromPrompt(prompt) {
  if (!prompt || typeof prompt !== 'string') return [];
  const regex = /\[Amendment at (\d+:\d+)\]:\s*(.+?)(?=\s*\[Amendment at|\s*$)/gs;
  const results = [];
  let match;
  while ((match = regex.exec(prompt)) !== null) {
    results.push({ timestamp_str: match[1], text: match[2].trim() });
  }
  return results;
}

// Parse "MM:SS" → seconds (number). Returns null if unparseable.
function parseTimestampStr(ts) {
  const parts = ts.split(':');
  if (parts.length !== 2) return null;
  const m = parseInt(parts[0], 10);
  const s = parseInt(parts[1], 10);
  if (isNaN(m) || isNaN(s)) return null;
  return m * 60 + s;
}

// Try to match an amendment to a flag from the commentary by timestamp, then
// by element keyword. Returns the flag object or null.
function matchFlagToAmendment(amendment, commentary) {
  if (!Array.isArray(commentary)) return null;

  // 1. Try exact timestamp match
  const tsSeconds = parseTimestampStr(amendment.timestamp_str);
  if (tsSeconds !== null) {
    const byTs = commentary.find(c => c.timestamp === tsSeconds);
    if (byTs) return byTs;
  }

  // 2. Try keyword match — does the amendment text reference any element
  // mentioned in a flag's spectral_element or message?
  const textLower = amendment.text.toLowerCase();
  const flagged = commentary.filter(c => c.flag_type && c.flag_type !== 'praise');
  for (const flag of flagged) {
    const element = (flag.spectral_element || flag.element || '').toLowerCase();
    if (element && textLower.includes(element.split(/[_\s-]+/)[0])) return flag;
  }

  // 3. Fallback: first non-praise flag
  if (flagged.length > 0) return flagged[0];

  return null;
}

// Remove [Amendment at ...] patterns from a prompt string.
function cleanAmendmentsFromPrompt(prompt) {
  if (!prompt || typeof prompt !== 'string') return prompt;
  return prompt.replace(/\s*\[Amendment at \d+:\d+\]:\s*.+?(?=\s*\[Amendment at|\s*$)/gs, '').trim();
}

// Retroactive scan: find [Amendment at] patterns in the analysis record's
// remix_prompt, create pending rulings for each (if a flag can be matched)
// or route to notes (if not). Cleans the remix_prompt on the record.
async function runRetroactiveScan(analysisData) {
  if (!analysisData?.id || !analysisData?.remix_prompt) return { created: 0, notes: 0 };

  const amendments = extractAmendmentsFromPrompt(analysisData.remix_prompt);
  if (amendments.length === 0) return { created: 0, notes: 0 };

  const commentary = analysisData.commentary || [];
  let created = 0;
  let notesCount = 0;
  const notesToAdd = [];

  for (const amendment of amendments) {
    const matchedFlag = matchFlagToAmendment(amendment, commentary);

    if (matchedFlag) {
      // Create a pending ruling with origin="retroactive"
      try {
        await base44.entities.PendingRuling.create({
          analysis_id: analysisData.id,
          track_name: analysisData.track_name,
          flag_ref: matchedFlag,
          artist_text: amendment.text,
          captured_at: new Date().toISOString(),
          render_id: analysisData.spectral_analysis?.suno_link || analysisData.id,
          status: 'pending',
          origin: 'retroactive',
        });
        created++;
      } catch (err) {
        console.error('[catalyst] retroactive ruling create failed:', err);
      }
    } else {
      // No flag matched — route to notes
      notesToAdd.push({
        text: `[${amendment.timestamp_str}] ${amendment.text}`,
        added_at: new Date().toISOString(),
        source: 'retroactive',
      });
      notesCount++;
    }
  }

  // Clean the remix_prompt on the Analysis record
  const cleanedPrompt = cleanAmendmentsFromPrompt(analysisData.remix_prompt);
  const updateData = { remix_prompt: cleanedPrompt };
  if (notesToAdd.length > 0) {
    const existingNotes = Array.isArray(analysisData.notes) ? analysisData.notes : [];
    updateData.notes = [...existingNotes, ...notesToAdd];
  }

  try {
    await base44.entities.Analysis.update(analysisData.id, updateData);
    // Patch local state so the UI reflects the cleaned prompt immediately
    analysisData.remix_prompt = cleanedPrompt;
    if (notesToAdd.length > 0) {
      analysisData.notes = updateData.notes;
    }
  } catch (err) {
    console.error('[catalyst] retroactive prompt clean failed:', err);
  }

  return { created, notes: notesCount };
}

export default function PendingRulingCard({ analysisData, onSanctionApplied }) {
  const [pendingRulings, setPendingRulings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actioningId, setActioningId] = useState(null);
  const [error, setError] = useState(null);
  const [retroactiveDone, setRetroactiveDone] = useState(false);

  const analysisId = analysisData?.id;

  // Fetch pending rulings for this analysis
  const fetchPending = useCallback(async () => {
    if (!analysisId) { setLoading(false); return; }
    try {
      const rulings = await base44.entities.PendingRuling.filter({
        analysis_id: analysisId,
        status: 'pending',
      }, '-captured_at', 50);
      setPendingRulings(rulings || []);
    } catch (err) {
      console.error('[catalyst] fetch pending rulings failed:', err);
    } finally {
      setLoading(false);
    }
  }, [analysisId]);

  // On mount: run retroactive scan, then fetch pending rulings
  useEffect(() => {
    if (!analysisId) { setLoading(false); return; }
    let cancelled = false;

    (async () => {
      // Run retroactive scan once per analysis
      if (!retroactiveDone && analysisData?.remix_prompt?.includes('[Amendment at')) {
        const result = await runRetroactiveScan(analysisData);
        if (!cancelled && (result.created > 0 || result.notes > 0)) {
          console.log(`[catalyst] retroactive scan: ${result.created} pending ruling(s) created, ${result.notes} note(s) moved`);
        }
        if (!cancelled) setRetroactiveDone(true);
      } else {
        if (!cancelled) setRetroactiveDone(true);
      }

      if (!cancelled) await fetchPending();
    })();

    return () => { cancelled = true; };
  }, [analysisId]);

  // CONFIRM: write sanction to DeclaredIntent, mark ruling as confirmed
  const handleConfirm = async (ruling) => {
    setActioningId(ruling.id);
    setError(null);
    try {
      const flagRef = ruling.flag_ref || {};
      const intentTrackName = ruling.track_name || analysisData?.track_name;

      // Find the DeclaredIntent for this track (same logic as CollisionSanctionPanel)
      let intent = null;
      const exact = await base44.entities.DeclaredIntent.filter({
        track_name: intentTrackName,
        is_current: true,
      });
      intent = exact?.[0];

      if (!intent) {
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

      // Build sanction entry — every field copied verbatim from flag_ref,
      // artist_text stored as rationale. No inference.
      // collision_type is kept verbatim — vocal_burial and buried_element are distinct
      // legitimate types. The gate matches on either during the transition window.
      const sanctionEntry = {
        collision_type: flagRef.flag_type || flagRef.collision_type || 'production_issue',
        element: flagRef.spectral_element || flagRef.element || null,
        zone: flagRef.zone || null,
        rationale: ruling.artist_text,
        ruled_by: 'artist',
        ruled_at: new Date().toISOString(),
        ruled_on_render: ruling.render_id || analysisData?.spectral_analysis?.suno_link || analysisData?.id,
        ruled_via: 'catalyst',
      };

      const currentSanctions = Array.isArray(intent.sanctioned_collisions)
        ? intent.sanctioned_collisions
        : [];
      await base44.entities.DeclaredIntent.update(intent.id, {
        sanctioned_collisions: [...currentSanctions, sanctionEntry],
      });

      // Patch embedded declared_intent in-place for immediate effect
      if (analysisData?.declared_intent) {
        if (!Array.isArray(analysisData.declared_intent.sanctioned_collisions)) {
          analysisData.declared_intent.sanctioned_collisions = [];
        }
        analysisData.declared_intent.sanctioned_collisions.push(sanctionEntry);
      }

      // Mark the pending ruling as confirmed
      await base44.entities.PendingRuling.update(ruling.id, {
        status: 'confirmed',
        resolved_at: new Date().toISOString(),
      });

      setPendingRulings(prev => prev.filter(r => r.id !== ruling.id));
      if (onSanctionApplied) onSanctionApplied();
    } catch (err) {
      setError(err?.message || 'Failed to confirm ruling');
    } finally {
      setActioningId(null);
    }
  };

  // GENERALIZE: promote a confirmed ruling into a global RoasterCorrection so
  // it changes future judgment on EVERY track, not just the one it was argued
  // on. sanctioned_collisions (handleConfirm above) is deliberately per-render
  // only — this is the other half, for when the artist's point is "the roaster
  // should learn this generally," not "exempt this one collision on this one
  // track." Confirms the underlying ruling too, since a generalized correction
  // implies the specific instance is also resolved.
  const handleConfirmAndGeneralize = async (ruling) => {
    setActioningId(ruling.id);
    setError(null);
    try {
      const flagRef = ruling.flag_ref || {};
      const collisionType = flagRef.flag_type || flagRef.collision_type || 'tone';
      const element = flagRef.spectral_element || flagRef.element || null;

      await base44.entities.RoasterCorrection.create({
        collision_type: collisionType,
        element,
        // rule_text is the artist's own correction, stated as a standing
        // instruction. We don't paraphrase it into a new sentence — the
        // verbatim artist_text IS the rule, framed as a directive.
        rule_text: ruling.artist_text,
        rationale: ruling.artist_text,
        source_pending_ruling_id: ruling.id,
        source_track_name: ruling.track_name || analysisData?.track_name || null,
        status: 'active',
        ruled_by: 'artist',
        confirmed_at: new Date().toISOString(),
      });

      await base44.entities.PendingRuling.update(ruling.id, {
        status: 'confirmed',
        resolved_at: new Date().toISOString(),
      });

      setPendingRulings(prev => prev.filter(r => r.id !== ruling.id));
      if (onSanctionApplied) onSanctionApplied();
    } catch (err) {
      setError(err?.message || 'Failed to generalize ruling');
    } finally {
      setActioningId(null);
    }
  };

  // DISCARD: mark ruling as discarded, log one line
  const handleDiscard = async (ruling) => {
    setActioningId(ruling.id);
    try {
      await base44.entities.PendingRuling.update(ruling.id, {
        status: 'discarded',
        resolved_at: new Date().toISOString(),
      });
      console.log(`[catalyst] ruling discarded, flag_ref:`, ruling.flag_ref?.flag_type, ruling.flag_ref?.spectral_element);
      setPendingRulings(prev => prev.filter(r => r.id !== ruling.id));
    } catch (err) {
      setError(err?.message || 'Failed to discard ruling');
    } finally {
      setActioningId(null);
    }
  };

  if (loading) return null;
  if (pendingRulings.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Gavel className="w-3.5 h-3.5" style={{ color: '#ffb400' }} />
        <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#ffb400' }}>
          PENDING RULINGS — CONFIRM OR DISCARD
        </span>
      </div>

      {pendingRulings.map((ruling) => {
        const flag = ruling.flag_ref || {};
        const flagLabel = flag.flag_type
          ? `[${flag.flag_type}]`
          : '[flag]';
        const elementLabel = flag.spectral_element || flag.element || '—';
        const flagMessage = flag.message || '—';

        return (
          <div
            key={ruling.id}
            className="px-3 py-2 rounded space-y-2"
            style={{
              background: 'rgba(255,180,0,0.06)',
              border: '1px solid rgba(255,180,0,0.3)',
            }}
          >
            {/* Flag reference */}
            <div className="space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: '#ffb400' }}>
                FLAG: {elementLabel}
              </span>
              <p className="font-mono text-[9px]" style={{ color: 'rgba(255,255,255,0.4)' }}>
                {flagLabel} {flagMessage}
              </p>
            </div>

            {/* Artist's verbatim words */}
            <div className="px-2 py-1.5 rounded" style={{ background: 'rgba(255,255,255,0.03)' }}>
              <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.3)' }}>
                YOUR WORDS:
              </span>
              <p className="font-mono text-xs italic mt-0.5" style={{ color: 'rgba(255,255,255,0.7)' }}>
                "{ruling.artist_text}"
              </p>
            </div>

            {/* Origin badge */}
            {ruling.origin === 'retroactive' && (
              <span className="font-mono text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.25)' }}>
                ↑ RETROACTIVE — extracted from remix_prompt
              </span>
            )}

            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => handleConfirm(ruling)}
                disabled={actioningId === ruling.id}
                className="flex-1 px-3 py-1.5 border rounded font-mono text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                style={{ borderColor: '#CCFF00', color: '#CCFF00', background: 'transparent' }}
              >
                {actioningId === ruling.id ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Shield className="w-3 h-3" />
                )}
                {actioningId === ruling.id ? 'SAVING' : 'CONFIRM RULING'}
              </button>
              <button
                onClick={() => handleConfirmAndGeneralize(ruling)}
                disabled={actioningId === ruling.id}
                title="Applies to every future track, not just this one"
                className="flex-1 px-3 py-1.5 border rounded font-mono text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                style={{ borderColor: '#4fd1ff', color: '#4fd1ff', background: 'transparent' }}
              >
                {actioningId === ruling.id ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Gavel className="w-3 h-3" />
                )}
                {actioningId === ruling.id ? 'SAVING' : 'APPLY TO ALL TRACKS'}
              </button>
              <button
                onClick={() => handleDiscard(ruling)}
                disabled={actioningId === ruling.id}
                className="px-3 py-1.5 border rounded font-mono text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5"
                style={{ borderColor: 'rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.4)', background: 'transparent' }}
              >
                <X className="w-3 h-3" />
                DISCARD
              </button>
            </div>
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
        Confirming writes a sanctioned_collisions entry — the flag will not fire on future roasts of this render. Your words, verbatim, as the rationale.
      </p>
    </div>
  );
}