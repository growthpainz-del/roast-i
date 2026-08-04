import { parseLrcSrt, resolveTimedLyrics, buildTimingAudit, buildTimingAuditForRoast, buildTimingAuditContextBlock } from '@/lib/timingAudit';

const lyrics = `Slowww it down, feel the rush
Pursed my lips--you kept yours pressed
Quiet bllissss.. felt the hush
Oh whoa, Fly Daddy
Gave me wings`;

const srtBlock = `1
00:00:18,780 --> 00:00:20,494
Slowww it down, feel the rush

2
00:00:22,853 --> 00:00:26,927
Pursed my lips--you kept yours pressed

3
00:00:26,927 --> 00:00:31,000
Quiet bllissss.. felt the hush

4
00:00:44,560 --> 00:00:46,275
Oh whoa, Fly Daddy

5
00:00:46,950 --> 00:00:48,664
Gave me wings`;

const lrcBlock = `[00:18.78]Slowww it down, feel the rush
[00:22.85]Pursed my lips--you kept yours pressed
[00:26.92]Quiet bllissss.. felt the hush`;

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra ?? ''); }
}

// --- parseLrcSrt: SRT ---
const srtParsed = parseLrcSrt(srtBlock, lyrics);
check('srt: parses 5 entries', srtParsed.length === 5, srtParsed.length);
check('srt: first entry start_sec correct (18.78)', Math.abs(srtParsed[0].start_sec - 18.78) < 0.01, srtParsed[0].start_sec);
check('srt: first entry matched line_index 0', srtParsed[0].line_index === 0, srtParsed[0].line_index);
check('srt: "Oh whoa, Fly Daddy" matched line_index 3', srtParsed.find(e => e.text.includes('Oh whoa'))?.line_index === 3, JSON.stringify(srtParsed.map(e=>[e.text,e.line_index])));
check('srt: end_sec parsed (20.49)', Math.abs(srtParsed[0].end_sec - 20.494) < 0.01, srtParsed[0].end_sec);

// --- parseLrcSrt: LRC ---
const lrcParsed = parseLrcSrt(lrcBlock, lyrics);
check('lrc: parses 3 entries', lrcParsed.length === 3, lrcParsed.length);
check('lrc: derives end_sec from next start', Math.abs(lrcParsed[0].end_sec - 22.85) < 0.01, lrcParsed[0].end_sec);
check('lrc: last entry end_sec = start+2 fallback', Math.abs(lrcParsed[2].end_sec - (lrcParsed[2].start_sec + 2)) < 0.01, lrcParsed[2].end_sec);

// --- parseLrcSrt: empty/garbage ---
check('empty input returns []', parseLrcSrt('', lyrics).length === 0);
check('garbage input returns []', parseLrcSrt('just some random text no timestamps', lyrics).length === 0);

// --- buildTimingAuditForRoast: no authored timed_lyrics (predicted fallback) ---
const intentNoAuthored = { lyrics, bpm: 140, genre: 'Trap', timed_lyrics: [] };
const { timingAudit: taPredicted, deliveryPrediction: dp } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: null, trackName: 'Test Track' });
check('predicted: timingAudit non-null', !!taPredicted, taPredicted);
check('predicted: line count matches lyric lines (5)', taPredicted?.lines?.length === 5, taPredicted?.lines?.length);
check('predicted: all lines source=predicted', taPredicted?.lines?.every(l => l.source === 'predicted'), JSON.stringify(taPredicted?.lines?.map(l=>l.source)));
check('predicted: summary.by_source.predicted === total', taPredicted?.summary?.by_source?.predicted === taPredicted?.summary?.total);

// --- buildTimingAuditForRoast: WITH authored timed_lyrics (should win verbatim) ---
const intentAuthored = { lyrics, bpm: 140, genre: 'Trap', timed_lyrics: srtParsed };
const { timingAudit: taAuthored } = buildTimingAuditForRoast({ intent: intentAuthored, spectralAnalysis: null, trackName: 'Test Track' });
check('authored: timingAudit non-null', !!taAuthored);
const authoredLine0 = taAuthored?.lines?.find(l => l.line_index === 0);
check('authored: line 0 source=authored', authoredLine0?.source === 'authored', authoredLine0);
check('authored: line 0 start_sec matches authored (18.78)', Math.abs((authoredLine0?.start_sec ?? -1) - 18.78) < 0.01, authoredLine0?.start_sec);
check('authored: summary.by_source.authored > 0', (taAuthored?.summary?.by_source?.authored ?? 0) > 0, taAuthored?.summary);

// --- spectral onset gating: local_dsp should NOT produce source=spectral ---
const fakeSpectralLocalDsp = { source: 'local_dsp', elements: [{ element: 'lead_vocal', time_series: new Array(400).fill(0).map((_,i)=> i===80?0.9:0.1) }] };
const { timingAudit: taLocalDsp } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: fakeSpectralLocalDsp, trackName: 'Test' });
check('local_dsp spectral gated out (no spectral source)', !taLocalDsp?.lines?.some(l => l.source === 'spectral'), JSON.stringify(taLocalDsp?.lines?.map(l=>l.source)));

// --- spectral onset: specno SHOULD produce source=spectral when no authored line ---
const fakeSpectralSpecno = { source: 'specno', elements: [{ element: 'lead_vocal', time_series: new Array(400).fill(0).map((_,i)=> 0.1) }] };
const { timingAudit: taSpecno } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: fakeSpectralSpecno, trackName: 'Test' });
check('specno spectral produces source=spectral', taSpecno?.lines?.some(l => l.source === 'spectral'), JSON.stringify(taSpecno?.lines?.map(l=>l.source)));

// --- gridFlag boundary logic via delta on a crafted line ---
const longLine = 'a '.repeat(40).trim(); // many syllables to force OVERFLOW
const intentOverflow = { lyrics: longLine, bpm: 200, genre: 'Trap', timed_lyrics: [] };
const { timingAudit: taOverflow } = buildTimingAuditForRoast({ intent: intentOverflow, spectralAnalysis: null, trackName: 'Test' });
check('overflow: at least one OVERFLOW flag for dense line at fast bpm', taOverflow?.lines?.some(l => l.flag === 'OVERFLOW'), JSON.stringify(taOverflow?.lines));

// --- context block renders and tags sources ---
const block = buildTimingAuditContextBlock(taAuthored);
check('context block contains TIMING AUDIT header', block.includes('TIMING AUDIT'));
check('context block tags [authored]', block.includes('[authored]'));
check('context block has ROLE directive', block.includes('ROLE:'));

// --- no bpm / no lyrics => null ---
const { timingAudit: taNull1 } = buildTimingAuditForRoast({ intent: { lyrics, bpm: 0 }, spectralAnalysis: null, trackName: 'Test' });
check('no bpm => timingAudit null', taNull1 === null, taNull1);
const { timingAudit: taNull2 } = buildTimingAuditForRoast({ intent: { lyrics: '', bpm: 140 }, spectralAnalysis: null, trackName: 'Test' });
check('no lyrics => timingAudit null', taNull2 === null, taNull2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);

// ===== ANCHOR-POINT TESTS (added after user flagged the gap) =====

// 5-line lyrics for anchor tests (matches earlier `lyrics` const)
// Anchor line_index 0 at 18.78s, line_index 4 at 60.0s -> lines 1,2,3 interpolated
const anchors = [
  { line_index: 0, anchored_start_sec: 18.78, set_by: 'artist', set_at: new Date().toISOString(), method: 'graph_tap' },
  { line_index: 4, anchored_start_sec: 60.0, set_by: 'artist', set_at: new Date().toISOString(), method: 'graph_tap' },
];
const intentAnchored = { lyrics, bpm: 140, genre: 'Trap', timed_lyrics: [], delivery_anchors: anchors };
const { timingAudit: taAnchor, deliveryPrediction: dpAnchor } = buildTimingAuditForRoast({ intent: intentAnchored, spectralAnalysis: null, trackName: 'Anchor Test' });

check('anchor: deliveryPrediction line 0 confidence_status=anchored', dpAnchor?.lines?.[0]?.confidence_status === 'anchored', dpAnchor?.lines?.[0]?.confidence_status);
check('anchor: deliveryPrediction line 4 confidence_status=anchored', dpAnchor?.lines?.[4]?.confidence_status === 'anchored', dpAnchor?.lines?.[4]?.confidence_status);
check('anchor: deliveryPrediction line 2 (mid) confidence_status=interpolated', dpAnchor?.lines?.[2]?.confidence_status === 'interpolated', dpAnchor?.lines?.[2]?.confidence_status);

const auditLine0 = taAnchor?.lines?.find(l => l.line_index === 0);
const auditLine2 = taAnchor?.lines?.find(l => l.line_index === 2);
const auditLine4 = taAnchor?.lines?.find(l => l.line_index === 4);
check('audit: line 0 source=anchored (not lumped into predicted)', auditLine0?.source === 'anchored', auditLine0);
check('audit: line 0 start_sec = 18.78 (the actual pinned time)', Math.abs((auditLine0?.start_sec ?? -1) - 18.78) < 0.01, auditLine0?.start_sec);
check('audit: line 4 source=anchored', auditLine4?.source === 'anchored', auditLine4);
check('audit: line 4 start_sec = 60.0', Math.abs((auditLine4?.start_sec ?? -1) - 60.0) < 0.01, auditLine4?.start_sec);
check('audit: line 2 source=interpolated (not lumped into predicted)', auditLine2?.source === 'interpolated', auditLine2);
check('audit: summary.by_source.anchored === 2', taAnchor?.summary?.by_source?.anchored === 2, taAnchor?.summary?.by_source);
check('audit: summary.by_source.interpolated === 2 (lines 1,3)', taAnchor?.summary?.by_source?.interpolated === 2, taAnchor?.summary?.by_source);
check('audit: summary.by_source.predicted === 0 (no pure-estimated lines left)', taAnchor?.summary?.by_source?.predicted === 0, taAnchor?.summary?.by_source);

// Priority: authored timed_lyrics on a line should still beat an anchor on that same line
const authoredOverAnchor = [{ line_index: 0, text: srtParsed[0].text, start_sec: 5.0, end_sec: 7.0 }];
const intentBoth = { lyrics, bpm: 140, genre: 'Trap', timed_lyrics: authoredOverAnchor, delivery_anchors: anchors };
const { timingAudit: taBoth } = buildTimingAuditForRoast({ intent: intentBoth, spectralAnalysis: null, trackName: 'Both Test' });
const bothLine0 = taBoth?.lines?.find(l => l.line_index === 0);
check('priority: authored timed_lyrics beats an anchor on the same line', bothLine0?.source === 'authored' && Math.abs(bothLine0.start_sec - 5.0) < 0.01, bothLine0);

// Priority: anchor should beat spectral onset on the anchored line
const fakeSpectralSpecno2 = { source: 'specno', elements: [{ element: 'lead_vocal', time_series: new Array(400).fill(0.1) }] };
const { timingAudit: taAnchorVsSpectral } = buildTimingAuditForRoast({ intent: intentAnchored, spectralAnalysis: fakeSpectralSpecno2, trackName: 'Anchor vs Spectral' });
const avsLine0 = taAnchorVsSpectral?.lines?.find(l => l.line_index === 0);
check('priority: anchored line still wins over specno spectral', avsLine0?.source === 'anchored', avsLine0);
// but a non-anchored, non-interpolated line with no authored entry should still get spectral if available... 
// (all lines 0-4 are anchored/interpolated in this fixture, so add a 6th unanchored line to test properly)
const lyrics6 = lyrics + '\nExtra unanchored closer line here';
const intentAnchored6 = { lyrics: lyrics6, bpm: 140, genre: 'Trap', timed_lyrics: [], delivery_anchors: anchors };
const { timingAudit: ta6 } = buildTimingAuditForRoast({ intent: intentAnchored6, spectralAnalysis: fakeSpectralSpecno2, trackName: 'six' });
const line5 = ta6?.lines?.find(l => l.line_index === 5);
check('priority: line after last anchor (extrapolated) still eligible for spectral override', line5?.source === 'spectral' || line5?.source === 'predicted', line5);

// context block reflects new source tags
const blockAnchor = buildTimingAuditContextBlock(taAnchor);
check('context block tags [anchored]', blockAnchor.includes('[anchored]'), blockAnchor.slice(0,400));
check('context block tags [interpolated]', blockAnchor.includes('[interpolated]'), blockAnchor.slice(0,400));
check('context block ROLE explains anchored tier', blockAnchor.includes('source=anchored'));
check('context block ROLE explains interpolated tier', blockAnchor.includes('source=interpolated'));

console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);

// ===== REGRESSION: real uploaded SRT content (fly_daddy_official1.srt) =====
const realSrt = `1
00:00:18,780 --> 00:00:20,494
Slowww it down, feel the rush

2
00:00:22,853 --> 00:00:26,927
Pursed my lips--you kept yours pressed

3
00:00:26,927 --> 00:00:31,000
Quiet bllissss.. felt the hush

4
00:00:31,000 --> 00:00:32,714
ray sing blood, annnecstatic pulse

5
00:00:33,670 --> 00:00:35,384
grind me down, smooth my shards`;
const realLyrics = `Slowww it down, feel the rush
Pursed my lips--you kept yours pressed
Quiet bllissss.. felt the hush
ray sing blood, annnecstatic pulse
grind me down, smooth my shards`;
const realParsed = parseLrcSrt(realSrt, realLyrics);
check('REAL SRT: parses all 5 entries (was 0 before fix)', realParsed.length === 5, realParsed.length);
check('REAL SRT: line 0 start_sec = 18.78 (was 0 before fix)', Math.abs((realParsed[0]?.start_sec ?? -1) - 18.78) < 0.01, realParsed[0]);
check('REAL SRT: line 0 end_sec = 20.494', Math.abs((realParsed[0]?.end_sec ?? -1) - 20.494) < 0.001, realParsed[0]?.end_sec);
check('REAL SRT: line 4 start_sec = 33.67', Math.abs((realParsed[4]?.start_sec ?? -1) - 33.67) < 0.01, realParsed[4]?.start_sec);
check('REAL SRT: each line_index matches ordinal position', realParsed.every((e,i) => e.line_index === i), realParsed.map(e=>e.line_index));

// tsToSec unit checks across formats
import { parseLrcSrt as _unused } from '@/lib/timingAudit';
console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
