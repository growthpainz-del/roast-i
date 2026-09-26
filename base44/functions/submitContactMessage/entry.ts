import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Public contact-form receiver — the About/Contact trust pages are anonymous
// (no login), so the message is written service-side like the fan submission
// flow, with validation and length caps to keep junk out.
export default async function (req) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Invalid request' }, { status: 400 });
    }
    const name = String(body?.name || '').trim().slice(0, 100);
    const email = String(body?.email || '').trim().toLowerCase().slice(0, 254);
    const message = String(body?.message || '').trim().slice(0, 2000);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!message) {
      return Response.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    await base44.asServiceRole.entities.ContactMessage.create({ name, email, message });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}