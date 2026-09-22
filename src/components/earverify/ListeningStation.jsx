import React from 'react';
import { Play, Pause, ArrowLeft } from 'lucide-react';
import WaveformRaster from '@/components/earverify/WaveformRaster';
import { formatTimestamp, formatHz, zoneLabel } from '@/lib/earVerifyQuestions';

// Step 3 — the listening station. One question per zone: the track is
// auto-cued to that zone's measured peak timestamp, the fan listens and taps
// a giant answer card. Vertical card stack on mobile, 2x2 grid on desktop.
export default function ListeningStation({ question, index, total, answers, allAnswered, onAnswer, onBack, audio }) {
  if (!question) return null;
  const { playing, blocked, time, toggle } = audio;

  return (
    <div className="max-w-3xl">
      {/* Mobile top strip — question step + mini waveform preview */}
      <div className="md:hidden sticky top-0 z-10 -mx-4 px-4 py-2 bg-[#0B0F12] border-b border-[#1E2830]">
        <div className="flex items-center justify-between font-data text-xs">
          <span className="text-[#8B9A9A]">
            ZONE {index + 1} OF {total}
          </span>
          <span className="text-[#00FF66]">{formatHz(question.measured_peak_hz)}</span>
        </div>
        <div className="mt-1.5">
          <WaveformRaster timeSeries={question.time_series} peakTimestamp={question.peak_timestamp} height={36} bars={80} />
        </div>
      </div>

      {/* Monumental question header */}
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-title text-[20px] font-bold uppercase tracking-tight text-white leading-snug">
          WHAT IS DOMINANT AT <span className="text-[#00FF66]">{formatTimestamp(question.peak_timestamp)}</span>?
        </h2>
        {index > 0 && (
          <button
            onClick={onBack}
            className="shrink-0 flex items-center gap-1 text-[#8B9A9A] hover:text-white font-data text-xs border border-[#1E2830] rounded-lg px-2.5 py-2 min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> BACK
          </button>
        )}
      </div>
      <p className="text-[#8B9A9A] font-data text-sm mt-1.5">
        {zoneLabel(question.zone)} ZONE · PEAK {formatHz(question.measured_peak_hz)} · ENERGY {question.energy_pct}%
      </p>

      {/* Desktop mini player — auto-playing cued zone loop */}
      <div
        className="hidden md:flex items-center gap-3 mt-5 border border-[#1E2830] bg-[#141A1F] rounded-lg px-3 py-2"
        style={{ boxShadow: '0 0 0 1px #00FF661A' }}
      >
        <button
          onClick={toggle}
          aria-label={playing ? 'Pause' : 'Play'}
          className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full border border-[#00FF66] text-[#00FF66] hover:bg-[#00FF661A]"
        >
          {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>
        <div className="flex-1 min-w-0">
          <WaveformRaster timeSeries={question.time_series} peakTimestamp={question.peak_timestamp} height={44} />
        </div>
        <span className="font-data text-xs text-[#8B9A9A] shrink-0">{formatTimestamp(time)}</span>
      </div>

      {/* Mobile giant play/pause pulse button + frequency readout pill */}
      <div className="md:hidden flex flex-col items-center gap-3 mt-6">
        <button
          onClick={toggle}
          aria-label={playing ? 'Pause' : 'Play'}
          className="w-28 h-28 rounded-full border-2 border-[#00FF66] text-[#00FF66] flex items-center justify-center"
          style={{ boxShadow: '0 0 24px #00FF661A' }}
        >
          {playing ? <Pause className="w-10 h-10" /> : <Play className="w-10 h-10" />}
        </button>
        <span className="font-data text-sm text-[#8B9A9A] border border-[#1E2830] bg-[#141A1F] rounded-full px-3.5 py-1.5">
          {zoneLabel(question.zone)} · {formatHz(question.measured_peak_hz)}
        </span>
      </div>

      {blocked && (
        <p className="mt-3 text-[#FF3355] font-data text-sm">
          Your browser blocked auto-listen — tap play, listen, then tag.
        </p>
      )}

      {/* Tap cards — full-width vertical stack on mobile, 2-col grid on desktop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-6">
        {question.options.map((opt) => (
          <button
            key={opt}
            onClick={() => onAnswer(opt)}
            className={`text-left border rounded-lg px-4 py-5 min-h-[72px] md:min-h-[88px] transition-all ${
              answers[question.zone] === opt
                ? 'border-[#00FF66] bg-[#00FF661A]'
                : 'border-[#1E2830] bg-[#141A1F] hover:border-[#00FF66] hover:shadow-[0_0_12px_#00FF661A]'
            }`}
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            <span className="font-title text-[18px] font-bold uppercase text-white">{opt}</span>
            <span className="block text-[#8B9A9A] font-data text-xs mt-1">I hear {opt} here</span>
          </button>
        ))}
      </div>

      {allAnswered && (
        <p className="mt-5 text-[#00FF66] font-data text-sm">ALL ZONES TAGGED — hit FINISH below.</p>
      )}
    </div>
  );
}