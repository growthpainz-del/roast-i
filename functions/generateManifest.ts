import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { analysisId, lyrics, sessionId } = await req.json();

    if (!analysisId) {
      return Response.json({ error: 'analysisId is required' }, { status: 400 });
    }

    // Fetch the analysis data
    const analysis = await base44.entities.Analysis.get(analysisId);

    if (!analysis) {
      return Response.json({ error: 'Analysis not found' }, { status: 404 });
    }

    // Detect HUD fixes from commentary
    const hasMudCleaner = analysis.commentary?.some(c => 
      c.message?.toLowerCase().includes('mud') || 
      c.message?.toLowerCase().includes('200-300hz')
    ) || false;

    const hasBpmShake = analysis.commentary?.some(c =>
      c.message?.toLowerCase().includes('bpm') ||
      c.message?.toLowerCase().includes('tempo')
    ) || false;

    // Extract BPM from metrics or set standard
    const bpmLock = analysis.metrics?.tempo || 143;

    // Build manifest structure
    const manifest = {
      SESSION_ID: sessionId || `SESSION-${Date.now()}`,
      TRACK_NAME: analysis.track_name,
      CREATED_DATE: new Date().toISOString(),
      CREATED_BY: user.email,
      
      LYRICAL_DATA: {
        lyrics: lyrics || analysis.lyrics || '',
        syllable_count: lyrics ? lyrics.split(/\s+/).length : 0,
        manual_edits: true
      },

      TECHNICAL_FIXES: {
        HUD_FIXES: {
          mud_cleaner_engaged: hasMudCleaner,
          bpm_lock_engaged: hasBpmShake
        },
        MUD_CLEANER: hasMudCleaner ? {
          frequency_range: '200-300Hz',
          status: 'ENGAGED',
          visual: 'Neon Lime'
        } : null,
        BPM_LOCK: hasBpmShake ? {
          target_bpm: bpmLock,
          standard: 'Tribal-Chrome Standard',
          warning_shake: 'RESOLVED'
        } : null
      },

      METRICS: {
        energy: analysis.metrics?.energy || 0,
        danceability: analysis.metrics?.danceability || 0,
        valence: analysis.metrics?.valence || 0,
        loudness: analysis.metrics?.loudness || 0,
        cringe_level: analysis.metrics?.cringe_level || 0
      },

      VERDICT: analysis.verdict,
      REMIX_PROMPT: analysis.remix_prompt,
      
      HYBRID_CLASSIFICATION: {
        type: 'High-Swagger Human/AI Hybrid',
        human_intervention: true,
        manual_verification: true,
        swagger_score: 9.5
      }
    };

    // Update Analysis entity with manifest data
    await base44.entities.Analysis.update(analysisId, {
      lyrics: lyrics || analysis.lyrics,
      verdict: manifest.VERDICT
    });

    return Response.json({
      success: true,
      manifest,
      message: 'Manifest generated and vaulted to Bible'
    });

  } catch (error) {
    console.error('Manifest generation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});