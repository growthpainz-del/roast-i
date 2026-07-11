import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Compare the last N roasts (default 3) and deliver a winner selection.
 * Fetches the most recent Analysis records, extracts the key scoring fields,
 * and sends them to an LLM for a head-to-head comparison.
 *
 * Can be called with:
 *   {} — compares the last 3 roasts
 *   { count: 5 } — compares the last 5
 *   { analysis_ids: ["id1", "id2", "id3"] } — compares specific roasts by ID
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const count = body.count || 3;
    const analysisIds = body.analysis_ids;

    // Fetch analyses — either by explicit IDs or the most recent N
    let analyses;
    if (analysisIds && Array.isArray(analysisIds) && analysisIds.length > 0) {
      analyses = [];
      for (const id of analysisIds) {
        try {
          const a = await base44.asServiceRole.entities.Analysis.get(id);
          if (a) analyses.push(a);
        } catch { /* skip missing */ }
      }
    } else {
      analyses = await base44.asServiceRole.entities.Analysis.list('-created_date', count);
    }

    if (!analyses || analyses.length < 2) {
      return Response.json({
        status: 'INSUFFICIENT_DATA',
        message: 'Need at least 2 roasts to compare.',
        roast_count: analyses?.length || 0,
      });
    }

    // Extract the scoring-relevant fields from each analysis
    const roasts = analyses.map((a, i) => {
      const delta = a.delta || {};
      const metrics = a.metrics || {};
      const intent = a.declared_intent || {};
      const spectral = a.spectral_analysis || {};

      return {
        index: i + 1,
        id: a.id,
        track_name: a.track_name || 'Unknown',
        created_date: a.created_date,
        verdict: a.verdict || '(no verdict)',
        delta_score: delta.delta_score ?? metrics.delta_score ?? null,
        deviation_classification: delta.deviation_classification || metrics.deviation_classification || null,
        has_spectral_data: a.has_spectral_data || delta.has_spectral_data || false,
        spectral_anchor_active: delta.SPECTRAL_ANCHOR_ACTIVE || false,
        phonetic_protect: delta.phonetic_protect || intent.phonetic_protect || false,
        spectral_flags: delta.spectral_flags || null,
        moody: delta.moody || false,
        variance_flag: delta.variance_flag || false,
        is_remix: a.is_remix || false,
        remix_chain_depth: a.remix_chain_depth || 0,
        genre: intent.genre || a.declared_intent?.genre || null,
        bpm: a.bpm || intent.bpm || metrics.detected_bpm || null,
        feel: intent.feel || null,
        emotional_target: intent.emotional_target || null,
        ending_type: intent.ending_type || a.declared_intent?.ending_type || null,
        remix_prompt: a.remix_prompt ? a.remix_prompt.slice(0, 200) : null,
        spectral_elements_count: spectral.elements ? spectral.elements.length : 0,
        spectral_within_lock_count: spectral.elements
          ? spectral.elements.filter(e => e.within_lock).length
          : 0,
      };
    });

    // Build the LLM comparison prompt
    const prompt = `You are ARCHI SUPER — the R'kZ Protocol build partner and roast comparator.
You are comparing ${roasts.length} roasts head-to-head. Your job is to deliver a brutal, precise, engineering-grade comparison and select a winner.

SCORING CONTEXT:
- delta_score: the primary quality metric (higher = closer to declared intent, 0-100 scale typically). This is the anchor.
- has_spectral_data / spectral_anchor_active: DSP-measured proof. A roast with spectral data outranks one without, all else equal.
- spectral_within_lock_count / spectral_elements_count: how many elements hit their declared frequency zones. Higher ratio = tighter production.
- deviation_classification: how the track deviated from genre norms (INTENTIONAL, MINOR, MAJOR, etc.)
- moody: true if the verdict was flagged as unstable/moody and discarded — a moody roast is weaker evidence.
- variance_flag: true if multiple passes diverged — indicates instability.
- is_remix / remix_chain_depth: remixes are scored relative to their chain root, not absolute.
- phonetic_protect: true if phonetic overrides were protected from roaster correction.

COMPARISON RULES:
1. Delta score is the primary anchor, but spectral grounding is the tiebreaker.
2. A roast with measured spectral data + high within-lock ratio beats a higher-delta roast with no spectral data.
3. Moody or variance-flagged roasts are downgraded — their verdicts are unreliable.
4. Remixes are judged on improvement over their chain root, not absolute score.
5. If two roasts are within 3 delta points, spectral grounding breaks the tie.
6. The winner must be declared — no ties. Pick the one that is the most production-ready, spectrally grounded, and stable.

ROASTS TO COMPARE:
${JSON.stringify(roasts, null, 2)}

Deliver your analysis as JSON with this structure:
{
  "comparison_table": [
    {
      "track_name": "...",
      "delta_score": number or null,
      "spectral_grounded": boolean,
      "within_lock_ratio": "X/Y" or null,
      "stability": "STABLE" | "MOODY" | "VARIANCE_FLAGGED",
      "is_remix": boolean,
      "one_line_verdict": "..."
    }
  ],
  "head_to_head": [
    "bullet comparing roast 1 vs roast 2...",
    "bullet comparing roast 2 vs roast 3...",
    ...
  ],
  "winner": {
    "track_name": "...",
    "index": 1-3,
    "reason": "2-3 sentences explaining why this roast wins — cite delta score, spectral grounding, and stability",
    "margin": "DECISIVE" | "CLEAR" | "NARROW"
  },
  "rankings": [
    { "rank": 1, "track_name": "...", "index": 1, "score_summary": "..." },
    { "rank": 2, "track_name": "...", "index": 2, "score_summary": "..." },
    ...
  ],
  "archi_summary": "One brutal line from ARCHI summarizing the comparison and winner."
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: "object",
        properties: {
          comparison_table: {
            type: "array",
            items: {
              type: "object",
              properties: {
                track_name: { type: "string" },
                delta_score: { type: "number" },
                spectral_grounded: { type: "boolean" },
                within_lock_ratio: { type: "string" },
                stability: { type: "string" },
                is_remix: { type: "boolean" },
                one_line_verdict: { type: "string" }
              }
            }
          },
          head_to_head: {
            type: "array",
            items: { type: "string" }
          },
          winner: {
            type: "object",
            properties: {
              track_name: { type: "string" },
              index: { type: "number" },
              reason: { type: "string" },
              margin: { type: "string" }
            }
          },
          rankings: {
            type: "array",
            items: {
              type: "object",
              properties: {
                rank: { type: "number" },
                track_name: { type: "string" },
                index: { type: "number" },
                score_summary: { type: "string" }
              }
            }
          },
          archi_summary: { type: "string" }
        }
      }
    });

    return Response.json({
      status: 'COMPARED',
      roast_count: roasts.length,
      roasts,
      comparison: result,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});