import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { entries } = await req.json();
    // entries: array of { input_word, phonetic_override, source_type, source_name, sonic_effect, bpm_context, project_name, use_case, score }

    if (!entries?.length) return Response.json({ synced: 0 });

    // Fetch existing entries to avoid duplicates (match on phonetic_override)
    const existing = await base44.asServiceRole.entities.MasterPhoneticLibrary.list();
    const existingKeys = new Set(existing.map(e => e.phonetic_override?.toLowerCase().trim()));

    const toCreate = entries.filter(e =>
      e.phonetic_override?.trim() &&
      !existingKeys.has(e.phonetic_override.toLowerCase().trim())
    );

    if (toCreate.length === 0) return Response.json({ synced: 0, skipped: entries.length });

    await base44.asServiceRole.entities.MasterPhoneticLibrary.bulkCreate(
      toCreate.map(e => ({
        input_word: e.input_word || '(staccato lock)',
        phonetic_override: e.phonetic_override.trim(),
        source_type: e.source_type || 'custom',
        source_name: e.source_name || '',
        sonic_effect: e.sonic_effect || '',
        use_case: e.use_case || '',
        score: e.score || null,
        bpm_context: e.bpm_context || null,
        project_name: e.project_name || '',
      }))
    );

    return Response.json({ synced: toCreate.length, skipped: entries.length - toCreate.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});