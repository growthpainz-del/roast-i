import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Star, ChevronRight, ChevronLeft } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const SURVEY_QUESTIONS = [
  {
    id: 'accuracy',
    label: 'How accurate was the AI analysis of your track?',
    type: 'scale',
    options: ['Way off', 'Mostly off', 'Neutral', 'Mostly accurate', 'Spot on'],
  },
  {
    id: 'usefulness',
    label: 'How useful were the remix/prompt suggestions?',
    type: 'scale',
    options: ['Useless', 'Barely useful', 'Somewhat useful', 'Very useful', 'Extremely useful'],
  },
  {
    id: 'ui_friction',
    label: 'Did you run into any confusing UI moments?',
    type: 'choice',
    options: ['No issues', 'Minor confusion', 'A few rough spots', 'Very confusing'],
  },
  {
    id: 'best_feature',
    label: 'What feature stood out the most?',
    type: 'choice',
    options: ['AI Roast', 'Remix Prompt', 'Lyric Architect', 'Arrangement Forge', 'None yet'],
  },
  {
    id: 'missing_feature',
    label: 'What do you wish the app could do that it doesn\'t?',
    type: 'text',
    placeholder: 'e.g. Auto-export to Suno, stem splitting, beat detection...',
  },
  {
    id: 'bugs',
    label: 'Describe any bugs or broken behavior:',
    type: 'text',
    placeholder: 'e.g. Upload failed on Safari, remix button spun forever...',
  },
];

export default function BetaFeedbackModal({ sessionId, trackName, onClose }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [answers, setAnswers] = useState({});
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState('rating'); // 'rating' | 'survey' | 'notes' | 'done'
  const [sending, setSending] = useState(false);

  const setAnswer = (id, val) => setAnswers(prev => ({ ...prev, [id]: val }));

  const [textAnswers, setTextAnswers] = useState({});

  const handleSubmit = async (combinedNotes) => {
    setSending(true);
    await base44.functions.invoke('sendBetaReport', {
      sessionId,
      feedbackNotes: combinedNotes || notes,
      feedbackRating: rating || undefined,
      surveyAnswers: answers,
    });
    setSending(false);
    setStep('done');
    setTimeout(onClose, 2200);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm px-0 sm:px-4"
    >
      <motion.div
        initial={{ scale: 0.94, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 40 }}
        className="w-full sm:max-w-lg bg-[#0a0a0a] border border-[#00ff00]/30 rounded-t-2xl sm:rounded-xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#00ff00]/20 bg-black">
          <div>
            <p className="text-[#00ff00] font-mono text-sm font-bold tracking-widest">[ BETA SESSION REPORT ]</p>
            <p className="text-white/40 font-mono text-xs mt-0.5 truncate max-w-[260px]">{trackName}</p>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Steps */}
        <AnimatePresence mode="wait">
          {step === 'rating' && (
            <StepRating
              rating={rating} setRating={setRating}
              hoverRating={hoverRating} setHoverRating={setHoverRating}
              onNext={() => setStep('survey')}
            />
          )}
          {step === 'survey' && (
            <StepSurvey answers={answers} setAnswer={setAnswer}
              onBack={() => setStep('rating')}
              onNext={() => setStep('notes')}
            />
          )}
          {step === 'notes' && (
            <StepNotes notes={notes} setNotes={setNotes}
              textAnswers={textAnswers} setTextAnswers={setTextAnswers}
              sending={sending}
              onBack={() => setStep('survey')}
              onSubmit={handleSubmit}
            />
          )}
          {step === 'done' && <StepDone />}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

function StepRating({ rating, setRating, hoverRating, setHoverRating, onNext }) {
  return (
    <motion.div key="rating" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}
      className="px-5 py-6 space-y-5"
    >
      <div>
        <p className="text-white/70 font-mono text-xs mb-1 tracking-wider">STEP 1 OF 3</p>
        <p className="text-white font-mono text-sm">How was this session overall?</p>
      </div>
      <div className="flex gap-3 justify-center py-2">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n}
            onMouseEnter={() => setHoverRating(n)}
            onMouseLeave={() => setHoverRating(0)}
            onClick={() => setRating(n)}
            className="transition-transform hover:scale-110 active:scale-95"
          >
            <Star className="w-9 h-9"
              fill={(hoverRating || rating) >= n ? '#00ff00' : 'transparent'}
              stroke={(hoverRating || rating) >= n ? '#00ff00' : '#ffffff30'}
            />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <p className="text-center text-[#00ff00]/60 font-mono text-xs">
          {['', 'PAINFUL', 'ROUGH', 'DECENT', 'SOLID', 'ELITE'][rating]}
        </p>
      )}
      <button
        onClick={onNext}
        disabled={!rating}
        className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 disabled:opacity-30 transition-all"
      >
        NEXT <ChevronRight className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

function StepSurvey({ answers, setAnswer, onBack, onNext }) {
  const questions = SURVEY_QUESTIONS.filter(q => q.type !== 'text');
  const allAnswered = questions.every(q => answers[q.id]);

  return (
    <motion.div key="survey" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}
      className="px-5 py-5 space-y-5"
    >
      <div>
        <p className="text-white/70 font-mono text-xs mb-1 tracking-wider">STEP 2 OF 3 — QUESTIONNAIRE</p>
      </div>
      <div className="space-y-5 max-h-[55vh] overflow-y-auto pr-1">
        {SURVEY_QUESTIONS.filter(q => q.type !== 'text').map(q => (
          <div key={q.id}>
            <p className="text-white/80 font-mono text-xs mb-2">{q.label}</p>
            <div className="flex flex-wrap gap-2">
              {q.options.map((opt, i) => (
                <button key={i}
                  onClick={() => setAnswer(q.id, opt)}
                  className={`px-3 py-1.5 rounded font-mono text-xs border transition-all ${
                    answers[q.id] === opt
                      ? 'bg-[#00ff00]/15 border-[#00ff00]/60 text-[#00ff00]'
                      : 'border-white/10 text-white/40 hover:border-white/30 hover:text-white/70'
                  }`}
                >
                  {q.type === 'scale' ? `${i + 1}. ${opt}` : opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-3 pt-1">
        <button onClick={onBack}
          className="flex items-center gap-1 px-4 py-2.5 border border-white/10 text-white/40 font-mono text-xs rounded-lg hover:border-white/30 hover:text-white/60 transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> BACK
        </button>
        <button onClick={onNext} disabled={!allAnswered}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 disabled:opacity-30 transition-all"
        >
          NEXT <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}

function StepNotes({ notes, setNotes, sending, onBack, onSubmit }) {
  const textQs = SURVEY_QUESTIONS.filter(q => q.type === 'text');
  const [textAnswers, setTextAnswers] = useState({});

  const combinedNotes = [
    ...textQs.map(q => textAnswers[q.id] ? `${q.label}\n${textAnswers[q.id]}` : null).filter(Boolean),
    notes ? `Additional notes:\n${notes}` : null
  ].filter(Boolean).join('\n\n');

  return (
    <motion.div key="notes" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}
      className="px-5 py-5 space-y-4"
    >
      <div>
        <p className="text-white/70 font-mono text-xs mb-1 tracking-wider">STEP 3 OF 3 — OPEN FEEDBACK</p>
      </div>
      <div className="space-y-4 max-h-[45vh] overflow-y-auto pr-1">
        {textQs.map(q => (
          <div key={q.id}>
            <p className="text-white/80 font-mono text-xs mb-2">{q.label}</p>
            <textarea
              value={textAnswers[q.id] || ''}
              onChange={e => setTextAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
              placeholder={q.placeholder}
              rows={2}
              className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-xs placeholder:text-white/20 outline-none focus:border-[#00ff00]/40 transition-colors resize-none"
            />
          </div>
        ))}
        <div>
          <p className="text-white/80 font-mono text-xs mb-2">Anything else you want us to know?</p>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Free thoughts, vibe check, random ideas..."
            rows={2}
            className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-xs placeholder:text-white/20 outline-none focus:border-[#00ff00]/40 transition-colors resize-none"
          />
        </div>
      </div>
      <div className="flex gap-3 pt-1">
        <button onClick={onBack}
          className="flex items-center gap-1 px-4 py-2.5 border border-white/10 text-white/40 font-mono text-xs rounded-lg hover:border-white/30 hover:text-white/60 transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> BACK
        </button>
        <button
          onClick={() => onSubmit(combinedNotes)}
          disabled={sending}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 disabled:opacity-40 transition-all"
        >
          {sending ? <span className="animate-pulse">SENDING…</span> : <><Send className="w-4 h-4" /> SUBMIT REPORT</>}
        </button>
      </div>
    </motion.div>
  );
}

function StepDone() {
  return (
    <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="px-5 py-12 text-center"
    >
      <p className="text-[#00ff00] font-mono text-xl mb-2">✓ REPORT FILED</p>
      <p className="text-white/40 font-mono text-xs">Your feedback is locked in. Thanks, tester.</p>
    </motion.div>
  );
}