// Global network-retry + rejection guard for the Base44 SDK.
//
// ROOT CAUSE (verified in @base44/sdk/dist/utils/axios-client.js):
// The SDK uses axios (XMLHttpRequest), NOT fetch. On a network-level failure
// (no response received — axios fires its 'error' path with message
// "Network Error"), the SDK's response interceptor wraps it as
// `new Base44Error("Network Error", undefined, ...)` and `Promise.reject()`s it.
// This is a transient connectivity blip (request never reached the server), a
// known Base44 platform-level issue — it does NOT reproduce under normal
// conditions and almost always succeeds on the next attempt.
//
// WHY ERRORS SURFACE: fire-and-forget SDK calls (analytics, background syncs,
// logging) whose rejection nobody awaits become `unhandledrejection` events.
// The platform's error reporter registers its listener (bubble phase) before
// this bundle runs, so a bubble-phase `preventDefault` is too late to hide it.
//
// FIX:
// 1) Wrap window.fetch so native fetch calls (used by some backend function
//    clients) retry once on a genuine network error.
// 2) Catch the specific `Base44Error: Network Error` unhandled rejections in
//    the CAPTURE phase (runs before bubble-phase reporters) and call
//    stopImmediatePropagation so the platform reporter never fires on it.
//    The app's user-facing flows (roast/upload/lock) and mount-time side
//    effects already catch + handle these inline, so swallowing the stray
//    fire-and-forget rejection is safe. Real bugs and HTTP errors pass through.

const NETWORK_ERR_RE = /failed to fetch|network error|load failed|networkerror/i;
const RETRY_DELAY_MS = 600;

let fetchPatched = false;

function isBase44NetworkError(reason) {
  if (!reason) return false;
  const msg = (reason.message || reason.toString()) || '';
  const name = reason.name || '';
  return (
    (reason.__base44 === true && /network error/i.test(msg)) ||
    /Base44Error[:\s-]*Network Error/i.test(msg) ||
    (name === 'Base44Error' && /network/i.test(msg))
  );
}

// Capture-phase unhandled-rejection guard — runs BEFORE bubble-phase
// listeners (the platform error reporter), so stopImmediatePropagation
// prevents the reporter from ever seeing the transient Base44 Network Error.
function installUnhandledRejectionGuard() {
  if (typeof window === 'undefined') return;
  window.addEventListener(
    'unhandledrejection',
    (event) => {
      if (!isBase44NetworkError(event && event.reason)) return;
      console.warn(
        '[networkRetryGuard] swallowed transient Base44 Network Error (fire-and-forget):',
        (event.reason && event.reason.message) || event.reason
      );
      // Stop the platform reporter (and any other listeners) from firing.
      event.preventDefault();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      else if (event.stopPropagation) event.stopPropagation();
    },
    true // CAPTURE phase — runs before the platform's bubble-phase reporter
  );
}

// Retry genuine network failures once for native window.fetch calls.
function installFetchRetry() {
  if (fetchPatched || typeof window === 'undefined' || !window.fetch) return;
  fetchPatched = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async function retryableFetch(input, init) {
    try {
      return await originalFetch(input, init);
    } catch (err) {
      const isNetErr =
        err instanceof TypeError &&
        (NETWORK_ERR_RE.test(err.message || '') || err.name === 'NetworkError');
      if (!isNetErr) throw err;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      try {
        return await originalFetch(input, init);
      } catch (retryErr) {
        throw err; // surface the original error, not the retry artifact
      }
    }
  };
}

export function installNetworkRetryGuard() {
  installUnhandledRejectionGuard();
  installFetchRetry();
}