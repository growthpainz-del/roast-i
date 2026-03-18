import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { oldData, newData } = await req.json();

    if (!oldData || !newData) {
      return Response.json({ error: 'Missing oldData or newData' }, { status: 400 });
    }

    // Extract metrics
    const oldBpm = oldData.metrics?.tempo || 120;
    const newBpm = newData.metrics?.tempo || 120;
    const oldMud = oldData.metrics?.mud_level || 4.5;
    const newMud = newData.metrics?.mud_level || 0;
    const oldSwagger = oldData.metrics?.swagger_score || oldData.swagger_score || 4.2;
    const newSwagger = newData.metrics?.swagger_score || newData.swagger_score || 10;

    // Revision Success Checks
    const report = {
      bpm_locked: newBpm >= 142 && newBpm <= 144,
      bpm_delta: newBpm - oldBpm,
      mud_reduction: (oldMud - newMud) >= 3.5,
      mud_delta: oldMud - newMud,
      syllable_trim: !(newData.lyrics || '').includes('delivered'),
      swagger_boost: newSwagger > oldSwagger,
      swagger_delta: newSwagger - oldSwagger
    };

    const allChecksPassed = report.bpm_locked && report.mud_reduction && report.syllable_trim;

    return Response.json({
      status: allChecksPassed ? 'ARCHITECT_VERIFIED' : 'REVISION_REQUIRED',
      metrics: report,
      auto_audit_checks: {
        tempoLock: report.bpm_locked,
        mudCheck: report.mud_reduction,
        syllableMath: report.syllable_trim,
        swaggerCheck: report.swagger_boost
      },
      comparison: {
        old: {
          bpm: oldBpm,
          mud_level: oldMud,
          swagger_score: oldSwagger
        },
        new: {
          bpm: newBpm,
          mud_level: newMud,
          swagger_score: newSwagger
        }
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});