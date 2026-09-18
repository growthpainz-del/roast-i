import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // ArchitectureManifest is admin-governed (admin-only update RLS); the
    // asServiceRole write below must not let a non-admin bypass that rule.
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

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