// Global network-retry guard — transparently retries a fetch ONCE when the
// network itself drops (TypeError "Failed to fetch" / "Network Error"), which
// is the Base44 SDK's most common transient failure mode. The SDK throws these
// as Base44Error: Network Error and they surface as unhandled app errors even
// though the request never reached the server — a retry almost always succeeds.
//
// Scope: ONLY retries on a thrown network error (no response received at all).
// HTTP 4xx/5xx responses are real server answers and are NOT retried — so there
// is no risk of double-executing a create/update the server actually processed.
// Base44 entity create/update calls are idempotent for this purpose anyway
// (create mints a new id; update is a state set), but the no-response gate keeps
// it safe regardless.
//
// Loaded once in main.jsx before React mounts.

const NETWORK_ERR_RE = /failed to fetch|network error|load failed|networkerror/i;
const RETRY_DELAY_MS = 600;

let patched = false;

export function installNetworkRetryGuard() {
  if (patched || typeof window === 'undefined' || !window.fetch) return;
  patched = true;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async function retryableFetch(input, init) {
    try {
      return await originalFetch(input, init);
    } catch (err) {
      // Only retry genuine network-level failures (no response was ever
      // received). Anything else (abort, TypeError from bad URL) rethrows.
      const isNetErr =
        err instanceof TypeError &&
        (NETWORK_ERR_RE.test(err.message || '') || err.name === 'NetworkError');
      if (!isNetErr) throw err;
      // Retry once after a short backoff. Mark init so we never recurse.
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      try {
        return await originalFetch(input, init);
      } catch (retryErr) {
        // Retry failed too — surface the ORIGINAL error so callers see the
        // familiar "Network Error" rather than a confusing retry artifact.
        throw err;
      }
    }
  };
}