import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { assertSafeSunoUrl } from '../../shared/sunoUrlGuard.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Require authentication — this endpoint performs server-side fetches and
    // must not be callable by unauthenticated users (SSRF).
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { url } = await req.json();

    // SSRF guard: allowlist Suno domains, block internal IPs / cloud metadata.
    const guard = assertSafeSunoUrl(url);
    if (!guard.ok) {
      return Response.json({ error: guard.error }, { status: 400 });
    }

    // Follow redirects to get final URL
    const response = await fetch(guard.url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; bot/1.0)',
      },
    });

    const finalUrl = response.url;

    // Extract UUID from final URL or input
    const fromAny = (s: string) =>
      s.match(/suno\.com\/song\/([a-f0-9-]{36})/i) ||
      s.match(/cdn\d*\.suno\.ai\/([a-f0-9-]{36})(?:\.mp3|\.wav)?/i);

    const match = fromAny(finalUrl) || fromAny(url);
    if (!match) {
      return Response.json({ error: 'Could not resolve Suno song ID from: ' + finalUrl }, { status: 422 });
    }
    const id = match[1];

    // Pull the song's display title from the Suno song page (og:title).
    // For CDN links the first fetch returned the audio file, so we fetch the
    // page separately; for song/short links the first fetch already has it.
    const extractTitle = (html: string): string | null => {
      const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
      if (og && og[1] && !/^Suno\b/i.test(og[1])) return og[1].trim();
      const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (t && t[1]) {
        // "Song Title by Artist | Suno" → "Song Title"
        return t[1].replace(/\s*by\s.*\|\s*Suno.*$/i, '').replace(/\s*\|\s*Suno.*$/i, '').trim() || null;
      }
      return null;
    };

    let title: string | null = null;
    try {
      let pageText: string | null = null;
      if (finalUrl.includes('suno.com/song/')) {
        pageText = await response.text();
      } else {
        const pageRes = await fetch(`https://suno.com/song/${id}`, {
          method: 'GET', redirect: 'follow',
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bot/1.0)' },
        });
        if (pageRes.ok) pageText = await pageRes.text();
      }
      if (pageText) title = extractTitle(pageText);
    } catch (_) {
      // title is best-effort; never block resolution on it
    }

    return Response.json({
      id,
      audioUrl: `https://cdn1.suno.ai/${id}.mp3`,
      finalUrl,
      title,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});