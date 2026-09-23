// Legacy public-file URLs minted by the platform's older API point at
// base44.app/api/apps/<app>/files/mp/public/<app>/<file> — that path now
// 404s. The same files live on the media CDN. Every audio consumer
// normalizes through here so old records keep playing.
const LEGACY_FILES =
  /^https:\/\/base44\.app\/api\/apps\/[^/]+\/files\/mp\/public\/([^/]+)\/(.+)$/;

export function normalizeStorageUrl(url) {
  if (typeof url !== 'string' || !LEGACY_FILES.test(url)) return url;
  const m = url.match(LEGACY_FILES);
  return `https://media.base44.com/files/public/${m[1]}/${m[2]}`;
}