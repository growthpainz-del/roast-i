import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { assertSafeSunoUrl } from '../../shared/sunoUrlGuard.ts';

// Server-side proxy that fetches a Suno CDN MP3 and streams the bytes back to
// the browser as base64. Server-to-server fetches are NOT subject to CORS, so
// this bypasses browser CORS blocks on Suno's CDN. The browser then decodes
// the returned bytes through the existing client-side autoSample pipeline
// (no server-side decode needed). This is the CORS-fallback rescue path used
// when the browser's direct fetch of a Suno link fails.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { suno_url } = body;
    // SSRF guard: allowlist Suno domains, block internal IPs / cloud metadata.
    const guard = assertSafeSunoUrl(suno_url);
    if (!guard.ok) {
      return Response.json({ error: guard.error }, { status: 400 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let response;
    try {
      response = await fetch(guard.url, { signal: controller.signal });
    } catch (fetchErr) {
      clearTimeout(timeout);
      const msg = fetchErr.name === 'AbortError'
        ? 'Suno audio fetch timed out after 25s'
        : `Suno audio fetch error: ${fetchErr.message}`;
      return Response.json({ error: msg }, { status: 502 });
    }
    clearTimeout(timeout);

    if (!response.ok) {
      return Response.json({ error: `Suno fetch failed: HTTP ${response.status}` }, { status: 502 });
    }

    const contentType = response.headers.get('content-type') || 'audio/mpeg';
    const buf = await response.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length === 0) {
      return Response.json({ error: 'Suno returned an empty body' }, { status: 502 });
    }
    // Reject HTML responses. Suno page links (suno.com/s/…), expired CDN links,
    // and auth/error walls can return HTTP 200 with an HTML body — without this
    // check the proxy reports success and ships the HTML page as audio_base64,
    // the browser then fails to decode it, and the roast falls back to LLM-only
    // with a misleading "proxy couldn't fetch it" message. Sniff both the
    // content-type and the leading bytes (the CDN sometimes serves HTML with an
    // audio content-type on bad links).
    const sniff = bytes.slice(0, 64);
    const sniffStr = String.fromCharCode(...sniff).toLowerCase();
    const looksLikeHtml = /html/i.test(contentType)
      || sniffStr.includes('<!doctype') || sniffStr.includes('<html') || sniffStr.startsWith('<');
    if (looksLikeHtml) {
      return Response.json(
        { error: 'Suno returned an HTML page, not audio — the link is a page URL or an expired/blocked CDN link, not a playable audio file.' },
        { status: 502 }
      );
    }
    // Cap at 30MB to stay within the response budget — Suno MP3s are typically
    // 3-8MB, so this only rejects abnormally large payloads.
    if (bytes.length > 30 * 1024 * 1024) {
      return Response.json({ error: `Suno audio too large to proxy (${bytes.length} bytes)` }, { status: 413 });
    }

    // Base64-encode in 32KB chunks to avoid call-stack overflow on large buffers.
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    const audio_base64 = btoa(binary);

    return Response.json({
      success: true,
      audio_base64,
      content_type: contentType,
      byte_length: bytes.length,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}