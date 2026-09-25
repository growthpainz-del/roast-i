// Concession persistence — shared by generateAIResponse (chat/call challenge
// concessions) and recordConcession (live-call client-tool concessions). A
// conceded issue is settled for the whole room and every later play: the
// roast engine blocks the fingerprint, and the live call agent is told the
// argument is over. Writers go through the service role — the conceding
// listener or winning challenger may not own the session record.
export async function recordConcededFingerprint(base44ServiceRole, sessionId, fingerprint) {
  const fp = String(fingerprint || '').trim();
  if (!fp) return false;
  const freshSession = await base44ServiceRole.entities.Session.get(sessionId);
  const existing = freshSession.conceded_fingerprints || [];
  if (existing.includes(fp)) return false;
  await base44ServiceRole.entities.Session.update(sessionId, {
    conceded_fingerprints: [...existing, fp],
  });
  return true;
}