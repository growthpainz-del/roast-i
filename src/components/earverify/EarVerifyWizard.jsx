import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { deriveEarQuestions } from '@/lib/earVerifyQuestions';
import { useEarAudio } from '@/hooks/useEarAudio';
import WizardLeftPanel from '@/components/earverify/WizardLeftPanel';
import DeclareWizard from '@/components/intent/DeclareWizard';
import { recoverIntent } from '@/utils/importIntentRecovery';
import ListeningStation from '@/components/earverify/ListeningStation';
import SpectrumRaster from '@/components/earverify/SpectrumRaster';
import DownloadPromptSheet from '@/components/earverify/DownloadPromptSheet';

const norm = (h) => String(h || '').replace(/^@+/, '').trim().toLowerCase();

// Mid-wizard resume: remember WHICH submission the fan was verifying (plus
// their ear answers) in localStorage, keyed by handle — so a refresh or
// accidental reload returns them to the same track with progress intact,
// instead of swapping to the newest pending submission and wiping everything.
const progressKey = (h) => `earverify_progress:${norm(h)}`;
const loadProgress = (h) => {
  try {
    return JSON.parse(localStorage.getItem(progressKey(h)) || 'null');
  } catch {
    return null;
  }
};
const saveProgress = (h, p) => {
  try {
    localStorage.setItem(progressKey(h), JSON.stringify(p));
  } catch {
    /* storage unavailable (private mode) — resume just won't work */
  }
};
const clearProgress = (h) => {
  try {
    localStorage.removeItem(progressKey(h));
  } catch {
    /* no-op */
  }
};

// Ear-verify answer options: instrument labels auto-matched from what the
// fan already gave (generation prompt + lyrics). No match = generic list.
const INSTRUMENT_MATCHERS = [
  ['vocals', /vocals?|voice|rapping|singing/i],
  ['808 / bass', /808|bass|sub[\s-]?bass/i],
  ['drums', /drums?|kick|snare|percussion/i],
  ['hats', /hi[\s-]?hat|hats?/i],
  ['guitar', /guitar/i],
  ['keys / piano', /keys?|piano/i],
  ['synth', /synth|pads?\b|leads?\b/i],
  ['brass', /brass|trumpet|horn|sax/i],
  ['strings', /strings?|violin|cello/i],
  ['fx', /\bfx\b|sfx|riser|impact/i],
];
function matchInstrumentation(text) {
  const t = String(text || '');
  return INSTRUMENT_MATCHERS.filter(([, re]) => re.test(t)).map(([label]) => label);
}

// Element cards from a lock map — one card per entry: element name with
// underscores spaced for display, hz_range as the frequency band. Empty map
// returns [] so the caller falls back to parsing style_spec.
function cardsFromLockMap(lockMap) {
  const lm = Array.isArray(lockMap) ? lockMap.filter((e) => e?.element) : [];
  if (lm.length === 0) return [];
  return lm.map((e) => ({
    name: String(e.element).replace(/_/g, ' '),
    hz_range: Array.isArray(e.hz_range) && e.hz_range[1] > e.hz_range[0] ? e.hz_range : null,
  }));
}

// Fallback card source: style_spec phrases. Never splits on commas inside a
// phrase — semicolons and periods are the only break points (the old comma
// split produced fragments like "close dry male baritone with clipped").
// slice(1) keeps the prior behavior of skipping the lead vocal descriptor.
function cardsFromStyleSpec(spec) {
  return String(spec || '')
    .split(/[;.]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(1)
    .map((s) => ({ name: s, hz_range: null }));
}

const inputCls =
  'flex-1 bg-[#141A1F] border border-[#1E2830] rounded-lg px-3 py-3 text-white placeholder:text-[#8B9A9A]/50 font-data text-base focus:outline-none focus:border-[#00FF66] transition-colors';

// Fan ear-verify wizard — the last leg of submission completion.
// Sequence: 1: intent lock (needs_calibration stamped at lock), 2: pre-scan
// (already ran at submit — auto_sample_results are stored), 3: ear-verify
// (questions derived at wizard time from the stored per-zone scan), finish →
// new append-only intent version, queue_ready, download prompt.
export default function EarVerifyWizard({ initialHandle }) {
  const [handle, setHandle] = useState(initialHandle || '');
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [instrumentation, setInstrumentation] = useState([]);
  const [answers, setAnswers] = useState({});
  const [qIndex, setQIndex] = useState(0);
  const [finishResult, setFinishResult] = useState(null);
  const [uploadedIntent, setUploadedIntent] = useState(null);

  const submission = state?.submission || null;
  const calibration = submission?.calibration_status || 'none';
  const done = !!finishResult || calibration === 'queue_ready';

  // Quick-mode prefill: everything the fan already gave on the submit form.
  // Typed fields come from the pasted generation prompt; the rest stays blank —
  // blank = the roast stays silent on it, it never guesses.
  const prefill = useMemo(() => ({
    track_name: submission?.track_name || '',
    genre: submission?.genre || '',
    subgenre: (submission?.vibe_tags || []).join(', '),
    // Fan vibe words are free-text moods, NOT the fixed flavor set tied to
    // frequency behavior — they ride as texture tags. Flavor stays blank:
    // blank = the roast stays silent on flavor, it never guesses.
    flavor_tags: [],
    texture_tags: submission?.vibe_tags || [],
    style_spec: submission?.notes || '',
    lyrics: submission?.lyrics || '',
    bpm: null,
    bpm_skipped: true,
  }), [submission]);

  // An intent the fan ALREADY submitted (file upload / JSON paste on the
  // submit page, stored as submission.intent_data) IS their declared intent —
  // never re-ask it. Recover it into the wizard's shape and drop them on the
  // review screen to confirm and lock.
  const submittedIntent = useMemo(() => {
    if (!submission?.intent_data) return null;
    const { intent } = recoverIntent(submission.intent_data);
    if (!intent) return null;
    // Backfill the two submission-form fields the paste may not carry.
    if (!intent.lyrics && submission.lyrics) intent.lyrics = submission.lyrics;
    if (!intent.style_spec && submission.notes) intent.style_spec = submission.notes;
    return intent;
  }, [submission]);

  const load = useCallback(async (rawHandle) => {
    const h = norm(rawHandle);
    if (!h) {
      setError('Drop your TikTok handle first.');
      return;
    }
    setLoading(true);
    setError('');
    setFinishResult(null);
    const saved = loadProgress(h);
    try {
      const res = await base44.functions.invoke('frenzySubmission', {
        action: 'wizard_state',
        tiktok_handle: h,
        submission_id: saved?.submission_id || undefined,
      });
      const d = res.data;
      if (!d?.found) {
        setState({ notFound: true });
      } else {
        setState(d);
        setHandle(h);
        const sub = d.submission || null;
        const resumable =
          saved &&
          saved.submission_id === sub?.id &&
          (sub?.calibration_status || 'none') === 'needs_calibration';
        const lockEls = cardsFromLockMap(d.intent?.lock_map);
        const inst = lockEls.length > 0 ? lockEls : cardsFromStyleSpec(d.intent?.style_spec);
        setInstrumentation(inst);
        if (resumable) {
          // Same track, mid-verification: restore answers and land on the first
          // unanswered question.
          const restored = saved.answers || {};
          setAnswers(restored);
          const qs = deriveEarQuestions(sub.auto_sample_results, inst.map((i) => i.name));
          const next = qs.findIndex((q) => !restored[q.zone]);
          setQIndex(next === -1 ? 0 : next);
        } else {
          setAnswers({});
          setQIndex(0);
        }
        saveProgress(h, {
          submission_id: sub?.id,
          answers: resumable ? (saved.answers || {}) : {},
          qIndex: 0,
        });
      }
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load your submission — try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialHandle) load(initialHandle);
  }, [initialHandle, load]);

  const questions = useMemo(() => {
    if (!submission || calibration === 'none') return [];
    return deriveEarQuestions(submission.auto_sample_results, instrumentation.map((i) => i.name));
  }, [submission, calibration, instrumentation]);

  const current = questions[qIndex] || null;
  const answeredTotal = questions.filter((q) => answers[q.zone]).length;
  const allAnswered = questions.length > 0 && answeredTotal === questions.length;
  const step = done ? 'done' : calibration === 'needs_calibration' ? 'ear' : 'intent';
  const audio = useEarAudio(submission?.audio_file_url || null);

  useEffect(() => {
    // Leaving the listening step (or landing on it already done) kills the
    // cued loop — the song must not keep playing into the done screen.
    if (step === 'done') {
      audio.stop();
      return;
    }
    if (step === 'ear' && current) audio.cue(current.peak_timestamp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, qIndex]);

  // The quick-mode wizard's confirmed intent — the SAME declared_intent object
  // the studio flow produces, persisted by frenzySubmission lock_intent.
  const lockIntent = async (intentObj, isImport = false) => {
    setBusy(true);
    setError('');
    try {
      const res = await base44.functions.invoke('frenzySubmission', {
        action: 'lock_intent',
        tiktok_handle: handle,
        submission_id: submission.id,
        intent: intentObj,
        // Uploaded intent files are their own identity: the server creates a
        // NEW DeclaredIntent from the file's fields instead of merging into
        // the currently open one.
        imported: isImport,
      });
      // Element cards come from the lock map; matched instrument labels from
      // the fan's own prompt/lyrics are the fallback.
      const lockEls = cardsFromLockMap(intentObj.lock_map);
      if (lockEls.length > 0) {
        setInstrumentation(lockEls);
      } else {
        setInstrumentation(
          matchInstrumentation(`${intentObj.style_spec || ''} ${intentObj.lyrics || ''}`).map((label) => ({
            name: label,
            hz_range: null,
          }))
        );
      }
      setState((prev) => ({
        ...prev,
        submission: { ...prev.submission, calibration_status: 'needs_calibration' },
        intent: {
          ...(prev.intent || {}),
          version: res.data.version,
          status: 'needs_calibration',
        },
      }));
    } catch (e) {
      setError(e.response?.data?.error || 'Could not lock your intent — try again.');
    } finally {
      setBusy(false);
    }
  };

  // Artists with a saved intent file skip the taps entirely — upload lands on
  // the same review screen with the editable JSON, then confirms.
  const onUploadIntentFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const parsed = JSON.parse(await file.text());
      const { intent } = recoverIntent(parsed);
      if (!intent || !intent.track_name) throw new Error('No track_name in that intent file.');
      setUploadedIntent(intent);
    } catch (e) {
      setError(e?.message || 'That file is not a valid intent JSON.');
    }
  };

  const answer = (label) => {
    if (!current) return;
    const nextAnswers = { ...answers, [current.zone]: label };
    const nextQ = qIndex < questions.length - 1 ? qIndex + 1 : qIndex;
    setAnswers(nextAnswers);
    setQIndex(nextQ);
    if (submission?.id) {
      saveProgress(handle, { submission_id: submission.id, answers: nextAnswers, qIndex: nextQ });
    }
  };
  const back = () => setQIndex((i) => Math.max(0, i - 1));

  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await base44.functions.invoke('frenzySubmission', {
        action: 'complete_ear_verify',
        tiktok_handle: handle,
        submission_id: submission.id,
        answers: questions
          .map((q) => ({
            zone: q.zone,
            element: answers[q.zone],
            hz_range: q.hz_range,
            measured_peak_hz: q.measured_peak_hz,
          }))
          .filter((a) => !!a.element),
      });
      setFinishResult(res.data);
      clearProgress(handle);
    } catch (e) {
      setError(e.response?.data?.error || 'Could not lock your reads — try again.');
    } finally {
      setBusy(false);
    }
  };

  const stepper = [
    calibration !== 'none' ? 'done' : 'active',
    (submission?.auto_sample_results?.length || 0) > 0 ? 'done' : 'todo',
    done ? 'done' : calibration === 'needs_calibration' ? 'active' : 'todo',
  ];
  const doneIntent = finishResult?.intent || (calibration === 'queue_ready' ? state?.intent : null);
  const doneVersion = finishResult?.version || state?.intent?.version || null;

  // ─── Entry screen ───
  if (!state) {
    return (
      <div className="min-h-screen bg-[#0B0F12] flex items-center justify-center px-4">
        <div className="w-full max-w-md py-10">
          <p className="font-title text-[20px] font-bold text-[#00FF66] uppercase tracking-tight">
            ROAST-I <span className="text-[#8B9A9A]">/ EAR-VERIFY</span>
          </p>
          <h1 className="font-title text-[20px] font-bold text-white uppercase mt-5">FINISH YOUR SUBMISSION</h1>
          <p className="text-[#8B9A9A] font-data text-sm mt-2 leading-relaxed">
            Your ear confirms what the machine read. A few taps — under two minutes — and you're set for the live roast queue.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(handle);
            }}
            className="mt-6"
          >
            <label htmlFor="ear-handle" className="block font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-1.5">
              YOUR TIKTOK HANDLE
            </label>
            <div className="flex gap-2">
              <input
                id="ear-handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                disabled={loading}
                className={inputCls}
                placeholder="e.g. beatmaker.jay"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg min-h-[48px] disabled:opacity-40 flex items-center justify-center"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'START'}
              </button>
            </div>
          </form>
          {error && <p className="mt-4 text-[#FF3355] font-data text-sm">{error}</p>}
          <p className="text-[#8B9A9A]/60 font-data text-xs mt-6">No account needed — your handle is your receipt.</p>
        </div>
      </div>
    );
  }

  const resetEntry = () => {
    setState(null);
    setError('');
  };

  // ─── Notices ───
  if (state.notFound) {
    return (
      <div className="min-h-screen bg-[#0B0F12] flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="font-title text-[20px] font-bold text-white uppercase">NO SUBMISSION UNDER THAT HANDLE YET</h1>
          <p className="text-[#8B9A9A] font-data text-sm mt-2 leading-relaxed">
            Drop your track on the submission page first — then come back here to finish it.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center mt-6">
            <Link
              to="/LiveSubmit"
              className="bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg px-6 py-3 min-h-[48px] flex items-center justify-center"
            >
              GO TO SUBMISSIONS
            </Link>
            <button
              onClick={resetEntry}
              className="border border-[#1E2830] text-[#8B9A9A] font-data text-sm rounded-lg px-6 py-3 min-h-[48px] hover:text-white"
            >
              TRY ANOTHER HANDLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!state.pending && calibration !== 'queue_ready') {
    return (
      <div className="min-h-screen bg-[#0B0F12] flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="font-title text-[20px] font-bold text-white uppercase">NOTHING WAITING FOR EAR-VERIFY</h1>
          <p className="text-[#8B9A9A] font-data text-sm mt-2 leading-relaxed">
            No queued submission under @{handle} needs your ear right now. Submit a new track or check your status on the
            submission page.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center mt-6">
            <Link
              to="/LiveSubmit"
              className="bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg px-6 py-3 min-h-[48px] flex items-center justify-center"
            >
              GO TO SUBMISSIONS
            </Link>
            <button
              onClick={resetEntry}
              className="border border-[#1E2830] text-[#8B9A9A] font-data text-sm rounded-lg px-6 py-3 min-h-[48px] hover:text-white"
            >
              TRY ANOTHER HANDLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Studio rack (desktop 2-col, mobile single-column stage) ───
  const canFinish = step === 'ear' && (allAnswered || questions.length === 0);

  return (
    <div className="md:flex min-h-screen md:h-screen bg-[#0B0F12] md:overflow-hidden">
      <aside className="hidden md:flex w-[320px] shrink-0 flex-col border-r border-[#1E2830] bg-[#141A1F]">
        <WizardLeftPanel submission={submission} handle={handle} instrumentation={instrumentation} stepper={stepper} />
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar — frequency spectrum raster with auto-cued peak marker */}
        <div className="hidden md:block border-b border-[#1E2830] bg-[#141A1F] px-6 py-2">
          <SpectrumRaster
            results={submission.auto_sample_results}
            activeZone={step === 'ear' ? current?.zone : null}
            peakTimestamp={current?.peak_timestamp}
            peakHz={current?.measured_peak_hz}
          />
        </div>

        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-4 md:py-8">
          <p className="md:hidden font-title text-[20px] font-bold text-[#00FF66] uppercase tracking-tight mb-4">
            ROAST-I <span className="text-[#8B9A9A]">/ EAR-VERIFY</span>
          </p>

          {error && (
            <p className="mb-4 text-[#FF3355] font-data text-sm border border-[#FF3355]/40 rounded-lg px-3 py-2 bg-[#FF3355]/5">
              {error}
            </p>
          )}

          {step === 'intent' && (
            <div className="mb-6">
              {!uploadedIntent && (
                <div className="mb-6 flex flex-wrap items-center gap-3 border border-[#1E2830] rounded-lg px-4 py-3 bg-[#141A1F]">
                  <p className="font-data text-xs text-[#8B9A9A] flex-1 min-w-[180px]">
                    HAVE A SAVED INTENT FILE? Skip the taps — upload it and confirm as-is.
                  </p>
                  <label className="border border-[#00FF66]/50 text-[#00FF66] font-title font-bold uppercase text-xs rounded-lg px-4 py-2.5 min-h-[44px] flex items-center cursor-pointer hover:bg-[#00FF66]/10 transition-colors">
                    UPLOAD INTENT JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => onUploadIntentFile(e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}
              <DeclareWizard
                key={uploadedIntent ? 'uploaded' : submittedIntent ? 'submitted' : 'quick'}
                quickMode
                quickAudio={audio}
                skipToReview={!!(uploadedIntent || submittedIntent)}
                initialIntent={uploadedIntent || submittedIntent || prefill}
                onSubmit={(intentObj) => lockIntent(intentObj, !!uploadedIntent)}
              />
            </div>
          )}

          {step === 'ear' && (
            <>
              {questions.length === 0 ? (
                <p className="text-[#8B9A9A] font-data text-sm border border-[#1E2830] rounded-lg px-3 py-3 bg-[#141A1F]">
                  The scan reads on this track were too clean to need your ear — finish to join the queue as-is.
                </p>
              ) : (
                <ListeningStation
                  question={current}
                  index={qIndex}
                  total={questions.length}
                  answers={answers}
                  allAnswered={allAnswered}
                  onAnswer={answer}
                  onBack={back}
                  audio={audio}
                />
              )}
              {canFinish && (
                <button
                  onClick={finish}
                  disabled={busy}
                  className="md:hidden mt-6 w-full bg-[#00FF66] text-black font-title font-bold uppercase text-base rounded-lg py-4 min-h-[48px] disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-5 h-5 animate-spin" />} FINISH — I'M SET
                </button>
              )}
            </>
          )}

          {step === 'done' && doneIntent && (
            <DownloadPromptSheet trackName={submission.track_name} version={doneVersion} intentJson={doneIntent} />
          )}
        </div>

        {/* Bottom bar — status pill + primary finish trigger (desktop) */}
        <div className="hidden md:flex items-center justify-between border-t border-[#1E2830] bg-[#141A1F] px-6 py-3">
          <span
            className={`font-data text-xs uppercase tracking-widest border rounded-full px-3 py-1.5 ${
              done ? 'text-[#00FF66] border-[#00FF66]' : 'text-[#8B9A9A] border-[#1E2830]'
            }`}
          >
            {done ? 'QUEUE_READY' : 'NEEDS_CALIBRATION'}
          </span>
          {canFinish && (
            <button
              onClick={finish}
              disabled={busy}
              className="flex items-center gap-2 bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg px-6 py-2.5 min-h-[44px] disabled:opacity-40"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} FINISH & QUEUE
            </button>
          )}
        </div>
      </main>
    </div>
  );
}