import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { escapeHtml } from '../../shared/htmlEscape.ts';

const ADMIN_EMAIL = 'GrowthpAInz@protonmail.com';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { projectName, styleBox, lyrics, projectJson, archId } = await req.json();

    // Subject lines are plain text — strip line breaks/control chars so the
    // caller can't spoof a multiline subject. Body values are HTML-escaped
    // below (CWE-79) since they render in the recipient's email client.
    const safeSubjectName = String(projectName || 'Untitled Project')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 120) || 'Untitled Project';

    // Pull latest revision data from ArchitectProject if archId provided
    let liveProjectData = projectJson;
    if (archId) {
      const records = await base44.asServiceRole.entities.ArchitectProject.filter({ arch_id: archId });
      if (records.length > 0) {
        const saved = records[0];
        liveProjectData = {
          ...projectJson,
          revision_number: saved.project_data?.revision_number || projectJson?.revision_number || 1,
          project_completion_percentage: saved.project_data?.project_completion_percentage || projectJson?.project_completion_percentage || null,
          improvement_rating: saved.project_data?.improvement_rating || projectJson?.improvement_rating || null,
          status: saved.project_data?.status || projectJson?.status || null,
        };
      }
    }

    const emailBody = `
<!DOCTYPE html>
<html>
<body style="background:#0a0a0a;color:#fff;font-family:monospace;padding:32px">
  <div style="max-width:680px;margin:0 auto;border:1px solid #00ff0033;border-radius:8px;overflow:hidden">
    <div style="background:#000;padding:20px;border-bottom:1px solid #00ff0033">
      <h1 style="color:#00ff00;margin:0;font-size:18px;letter-spacing:4px">[ PROJECT BLUEPRINT ]</h1>
      <p style="color:#00ff0060;margin:4px 0 0;font-size:12px">${new Date().toLocaleString('en-CA', { timeZone: 'America/Toronto' })} EST — sent by ${escapeHtml(user.full_name || user.email)}</p>
    </div>

    <div style="padding:24px;background:#0a0a0a;space-y:20px">

      <div style="background:#000;border:1px solid #00ff0020;border-radius:6px;padding:16px;margin-bottom:20px">
        <p style="color:#00ff0080;font-size:11px;letter-spacing:2px;margin:0 0 8px">PROJECT</p>
        <p style="color:#fff;font-size:16px;font-weight:bold;margin:0">${escapeHtml(projectName || 'Untitled')}</p>
      </div>

      ${styleBox ? `
      <div style="background:#000;border:1px solid #9333ea40;border-radius:6px;padding:16px;margin-bottom:20px">
        <p style="color:#9333ea80;font-size:11px;letter-spacing:2px;margin:0 0 8px">STYLE / GENRE BOX</p>
        <p style="color:#fff;font-size:12px;margin:0;line-height:1.8;white-space:pre-wrap">${escapeHtml(styleBox)}</p>
      </div>` : ''}

      ${lyrics ? `
      <div style="background:#000;border:1px solid #00ffff30;border-radius:6px;padding:16px;margin-bottom:20px">
        <p style="color:#00ffff80;font-size:11px;letter-spacing:2px;margin:0 0 8px">LYRICS / MASTER LOGIC</p>
        <pre style="color:#fff;font-size:11px;margin:0;line-height:1.8;white-space:pre-wrap;font-family:monospace">${escapeHtml(lyrics)}</pre>
      </div>` : ''}

      ${projectJson ? `
      <div style="background:#000;border:1px solid #ffff0030;border-radius:6px;padding:16px">
        <p style="color:#ffff0080;font-size:11px;letter-spacing:2px;margin:0 0 8px">PROJECT STATUS (JSON)</p>
        <pre style="color:#ffff00;font-size:11px;margin:0;line-height:1.6;white-space:pre-wrap;font-family:monospace">${escapeHtml(JSON.stringify(liveProjectData, null, 2))}</pre>
      </div>` : ''}

    </div>

    <div style="padding:12px 24px;background:#000;border-top:1px solid #00ff0020">
      <p style="color:#00ff0040;font-size:11px;margin:0">RoAst.It • Arrangement Architect</p>
    </div>
  </div>
</body>
</html>`;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: ADMIN_EMAIL,
      from_name: 'RoAst.It Architect',
      subject: `[Blueprint] ${safeSubjectName}`,
      body: emailBody
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});