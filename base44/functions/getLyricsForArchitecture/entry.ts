import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { architectureId } = await req.json();

    if (!architectureId) {
      return Response.json({ lyrics: null }, { status: 200 });
    }

    // Query ArchitectureManifest DB for dynamic lyric resolution
    const records = await base44.asServiceRole.entities.ArchitectureManifest.filter({ arch_id: architectureId });

    if (records.length > 0 && records[0].context_tag) {
      return Response.json({ lyrics: records[0].context_tag, source: 'database' });
    }

    // Also check ArchitectProject for saved project lyrics
    const projects = await base44.asServiceRole.entities.ArchitectProject.filter({ arch_id: architectureId });
    if (projects.length > 0 && projects[0].project_data?.lyrics) {
      return Response.json({ lyrics: projects[0].project_data.lyrics, source: 'project_vault' });
    }

    return Response.json({ lyrics: null }, { status: 200 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});