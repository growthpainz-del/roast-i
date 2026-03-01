import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { archId, swaggerRating } = await req.json();
    if (!archId || swaggerRating == null) {
      return Response.json({ error: 'Missing archId or swaggerRating' }, { status: 400 });
    }

    const records = await base44.asServiceRole.entities.ArchitectureManifest.filter({ arch_id: archId });

    if (records.length > 0) {
      await base44.asServiceRole.entities.ArchitectureManifest.update(records[0].id, {
        swagger_rating: swaggerRating,
        last_sync: new Date().toISOString(),
      });
      return Response.json({ status: 'SUCCESS', message: `${archId} vaulted at ${swaggerRating}` });
    } else {
      return Response.json({ error: `Architecture '${archId}' not found in cloud registry.` }, { status: 404 });
    }
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});