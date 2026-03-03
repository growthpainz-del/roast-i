import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { url } = await req.json();

    if (!url) {
      return Response.json({ error: 'No URL provided' }, { status: 400 });
    }

    // Follow redirects to get final URL
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; bot/1.0)',
      },
    });

    const finalUrl = response.url;

    // Extract UUID from final URL
    const songMatch = finalUrl.match(/suno\.com\/song\/([a-f0-9-]{36})/i);
    if (songMatch) {
      const id = songMatch[1];
      return Response.json({ id, audioUrl: `https://cdn1.suno.ai/${id}.mp3`, finalUrl });
    }

    // Try extracting from CDN url
    const cdnMatch = finalUrl.match(/cdn\d*\.suno\.ai\/([a-f0-9-]{36})(?:\.mp3|\.wav)?/i);
    if (cdnMatch) {
      const id = cdnMatch[1];
      return Response.json({ id, audioUrl: `https://cdn1.suno.ai/${id}.mp3`, finalUrl });
    }

    return Response.json({ error: 'Could not resolve Suno song ID from: ' + finalUrl }, { status: 422 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});