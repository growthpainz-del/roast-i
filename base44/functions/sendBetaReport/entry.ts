import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const ADMIN_EMAIL = 'GrowthpAInz@protonmail.com';

// HTML-encode untrusted text before interpolating into the email body to
// prevent HTML/script injection (CWE-79). Coerces non-strings to string.
function escapeHtml(input) {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Require authentication — this endpoint mutates a BetaSession record and
    // triggers an email; must not be callable by unauthenticated users.
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { sessionId, feedbackNotes, feedbackRating, surveyAnswers } = await req.json();

    // Fetch the beta session
    const session = await base44.asServiceRole.entities.BetaSession.get(sessionId);
    if (!session) {
      return Response.json({ error: 'Session not found' }, { status: 404 });
    }

    // Update session with feedback if provided
    if (feedbackNotes !== undefined || feedbackRating !== undefined) {
      await base44.asServiceRole.entities.BetaSession.update(sessionId, {
        ...(feedbackNotes !== undefined && { feedback_notes: feedbackNotes }),
        ...(feedbackRating !== undefined && { feedback_rating: feedbackRating }),
        report_sent: true
      });
    }

    const surveyHtml = surveyAnswers && Object.keys(surveyAnswers).length > 0
      ? `<div style="background:#000;border:1px solid #00ffff30;border-radius:6px;padding:16px;margin-bottom:20px">
           <p style="color:#00ffff80;font-size:11px;letter-spacing:2px;margin:0 0 12px">QUESTIONNAIRE</p>
           <table style="width:100%;border-collapse:collapse">
             ${Object.entries(surveyAnswers).map(([k, v]) => `
               <tr>
                 <td style="padding:5px 10px;color:#888;font-size:11px;font-family:monospace;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td>
                 <td style="padding:5px 10px;color:#fff;font-size:11px;font-family:monospace">${escapeHtml(v)}</td>
               </tr>`).join('')}
           </table>
         </div>`
      : '';

    const metrics = session.metrics || {};
    const metricsHtml = Object.entries(metrics)
      .map(([k, v]) => `<tr><td style="padding:4px 12px;color:#aaa;font-family:monospace">${escapeHtml(k)}</td><td style="padding:4px 12px;font-family:monospace;color:#00ff88">${typeof v === 'number' ? (v <= 1 ? (v * 100).toFixed(0) + '%' : v) : escapeHtml(v)}</td></tr>`)
      .join('');

    const ratingStars = feedbackRating ? '⭐'.repeat(feedbackRating) : 'N/A';

    const emailBody = `
<!DOCTYPE html>
<html>
<body style="background:#0a0a0a;color:#fff;font-family:monospace;padding:32px">
  <div style="max-width:600px;margin:0 auto;border:1px solid #00ff0033;border-radius:8px;overflow:hidden">
    <div style="background:#000;padding:20px;border-bottom:1px solid #00ff0033">
      <h1 style="color:#00ff00;margin:0;font-size:18px;letter-spacing:4px">[ BETA SESSION REPORT ]</h1>
      <p style="color:#00ff0060;margin:4px 0 0;font-size:12px">${new Date().toLocaleString('en-CA', { timeZone: 'America/Toronto' })} EST</p>
    </div>
    <div style="padding:24px;background:#0a0a0a">
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        <tr>
          <td style="padding:6px 12px;color:#888;font-size:12px">TESTER</td>
          <td style="padding:6px 12px;color:#fff;font-size:12px">${escapeHtml(session.tester_name || 'Anonymous')} &lt;${escapeHtml(session.tester_email || 'unknown')}&gt;</td>
        </tr>
        <tr style="background:#ffffff08">
          <td style="padding:6px 12px;color:#888;font-size:12px">TRACK</td>
          <td style="padding:6px 12px;color:#fff;font-size:12px">${escapeHtml(session.track_name)}</td>
        </tr>
        <tr>
          <td style="padding:6px 12px;color:#888;font-size:12px">RATING</td>
          <td style="padding:6px 12px;font-size:12px">${ratingStars}</td>
        </tr>
      </table>

      <div style="background:#000;border:1px solid #00ff0020;border-radius:6px;padding:16px;margin-bottom:20px">
        <p style="color:#00ff0080;font-size:11px;letter-spacing:2px;margin:0 0 8px">AI VERDICT</p>
        <p style="color:#fff;font-size:13px;margin:0;line-height:1.6">${escapeHtml(session.verdict || 'No verdict recorded')}</p>
      </div>

      ${metricsHtml ? `
      <div style="background:#000;border:1px solid #00ff0020;border-radius:6px;padding:16px;margin-bottom:20px">
        <p style="color:#00ff0080;font-size:11px;letter-spacing:2px;margin:0 0 8px">AUDIO METRICS</p>
        <table style="width:100%;border-collapse:collapse">${metricsHtml}</table>
      </div>` : ''}

      ${surveyHtml}

      ${feedbackNotes ? `
      <div style="background:#000;border:1px solid #ffff0030;border-radius:6px;padding:16px">
        <p style="color:#ffff0080;font-size:11px;letter-spacing:2px;margin:0 0 8px">OPEN FEEDBACK</p>
        <p style="color:#fff;font-size:13px;margin:0;line-height:1.6;white-space:pre-wrap">${escapeHtml(feedbackNotes)}</p>
      </div>` : ''}
    </div>
    <div style="padding:12px 24px;background:#000;border-top:1px solid #00ff0020">
      <p style="color:#00ff0040;font-size:11px;margin:0">RoAst.It Beta Program • AI Roaster</p>
    </div>
  </div>
</body>
</html>`;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: ADMIN_EMAIL,
      from_name: 'RoAst.It Beta',
      subject: `[Beta Report] ${session.track_name} — ${ratingStars}`,
      body: emailBody
    });

    await base44.asServiceRole.entities.BetaSession.update(sessionId, { report_sent: true });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});