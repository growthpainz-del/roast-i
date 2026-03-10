import React, { useState, useEffect, useRef } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, ReferenceLine, Tooltip, ResponsiveContainer
} from 'recharts';
import { Play, Pause, RotateCcw, Zap, Mic, Music } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PLAYBACK_SPEED = 6; // track-seconds per real-second
const TICK_MS = 80;

export default function EnergyCurvaturePlayer({ signature }) {
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const intervalRef = useRef(null);

  const map = signature?.energy_curvature_map || [];
  const triggers = signature?.lyrical_context_triggers || [];
  const phonetics = signature?.phonetic_triggers || [];
  const maxTime = map.length > 0 ? map[map.length - 1].time_s : 150;

  // Current zone — last map point at or before currentTime
  const currentZone = [...map].reverse().find(p => p.time_s <= currentTime) || map[0];
  const currentZoneIdx = map.indexOf(currentZone);

  // Near SFX trigger — within 3s window
  const activeTrigger = triggers.find(t => {
    const mapPoint = map.find(p => p.directive?.toLowerCase().includes(t.context_tag?.toLowerCase()));
    if (!mapPoint) return false;
    return Math.abs(currentTime - mapPoint.time_s) < 4;
  });

  // Phonetics that have been "hit" (passed)
  const passedPhonetics = phonetics.filter((_, i) => {
    const approxTime = (i / Math.max(phonetics.length, 1)) * maxTime * 0.8;
    return currentTime >= approxTime;
  });

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        setCurrentTime(t => {
          const next = t + (PLAYBACK_SPEED * TICK_MS) / 1000;
          if (next >= maxTime) { setIsPlaying(false); return maxTime; }
          return next;
        });
      }, TICK_MS);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isPlaying, maxTime]);

  const reset = () => { setIsPlaying(false); setCurrentTime(0); };
  const progress = maxTime > 0 ? (currentTime / maxTime) * 100 : 0;

  // Energy color gradient stops
  const energyColor = (e) => {
    if (e >= 9) return '#00ff00';
    if (e >= 7) return '#aaff00';
    if (e >= 5) return '#ffcc00';
    return '#ff6600';
  };
  const zoneColor = currentZone ? energyColor(currentZone.energy) : '#00ff00';

  const CustomDot = ({ cx, cy, payload }) => {
    const isActive = currentZone && payload.time_s === currentZone.time_s;
    return isActive ? (
      <circle cx={cx} cy={cy} r={6} fill={zoneColor} stroke="#000" strokeWidth={2} />
    ) : (
      <circle cx={cx} cy={cy} r={3} fill="#00ff00" opacity={0.4} />
    );
  };

  return (
    <div className="bg-black border border-[#00ff00]/20 rounded-xl p-5 space-y-5 font-mono">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[#00ff00] font-bold text-base truncate">{signature?.track_name}</h3>
          <p className="text-[#00ff00]/40 text-xs mt-0.5">
            {signature?.arch_id} · {signature?.bpm} BPM
          </p>
        </div>
        <div
          className="text-xs px-2 py-1 rounded border shrink-0"
          style={{ borderColor: zoneColor + '60', color: zoneColor }}
        >
          E:{currentZone?.energy ?? '—'}/10
        </div>
      </div>

      {/* Chart */}
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={map.map(p => ({ ...p, time: p.time_s }))} margin={{ top: 4, right: 4, bottom: 0, left: -28 }}>
            <defs>
              <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff00" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00ff00" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis dataKey="time" tick={{ fill: '#00ff0040', fontSize: 9 }} tickLine={false} axisLine={false} />
            <YAxis domain={[0, 10]} tick={{ fill: '#00ff0040', fontSize: 9 }} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{ background: '#0a0a0a', border: '1px solid #00ff0040', borderRadius: 6, fontSize: 11 }}
              labelStyle={{ color: '#00ff00' }}
              itemStyle={{ color: '#00ff00' }}
              formatter={(v) => [v, 'Energy']}
              labelFormatter={(v) => `${v}s`}
            />
            {/* SFX trigger markers */}
            {triggers.map((t, i) => {
              const pt = map.find(p => p.directive?.toLowerCase().includes(t.context_tag?.toLowerCase()));
              if (!pt) return null;
              return (
                <ReferenceLine
                  key={i}
                  x={pt.time_s}
                  stroke="#ff6600"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  opacity={0.5}
                />
              );
            })}
            {/* Playhead */}
            <ReferenceLine
              x={Math.round(currentTime)}
              stroke={zoneColor}
              strokeWidth={2}
              style={{ filter: `drop-shadow(0 0 4px ${zoneColor})` }}
            />
            <Area
              type="monotone"
              dataKey="energy"
              stroke="#00ff00"
              strokeWidth={1.5}
              fill="url(#energyGrad)"
              dot={false}
              activeDot={{ r: 4, fill: '#00ff00' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Progress bar */}
      <div className="relative h-1.5 bg-[#00ff00]/10 rounded-full overflow-hidden cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientX - rect.left) / rect.width;
          setCurrentTime(ratio * maxTime);
        }}
      >
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full"
          style={{ width: `${progress}%`, background: zoneColor, boxShadow: `0 0 6px ${zoneColor}` }}
        />
      </div>
      <div className="flex justify-between text-[10px] text-[#00ff00]/30 -mt-3">
        <span>{Math.floor(currentTime)}s</span>
        <span>{maxTime}s</span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsPlaying(p => !p)}
          className="flex items-center gap-2 px-4 py-2 border border-[#00ff00]/40 rounded text-[#00ff00] text-sm hover:bg-[#00ff00]/10 transition-colors"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {isPlaying ? 'PAUSE' : 'PLAY'}
        </button>
        <button
          onClick={reset}
          className="p-2 border border-[#00ff00]/20 rounded text-[#00ff00]/50 hover:text-[#00ff00] hover:border-[#00ff00]/40 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <span className="text-[#00ff00]/30 text-xs ml-auto">{PLAYBACK_SPEED}× speed</span>
      </div>

      {/* Current Directive */}
      <AnimatePresence mode="wait">
        {currentZone && (
          <motion.div
            key={currentZone.time_s}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border rounded-lg p-3 space-y-1"
            style={{ borderColor: zoneColor + '40', background: zoneColor + '08' }}
          >
            <div className="flex items-center gap-2">
              <Music className="w-3.5 h-3.5 shrink-0" style={{ color: zoneColor }} />
              <span className="text-[10px] uppercase tracking-widest" style={{ color: zoneColor + 'aa' }}>
                Current Directive @ {currentZone.time_s}s
              </span>
            </div>
            <p className="text-white text-sm leading-snug">{currentZone.directive}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active SFX Trigger */}
      <AnimatePresence>
        {activeTrigger && (
          <motion.div
            key={activeTrigger.context_tag}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="border border-orange-500/50 bg-orange-500/10 rounded-lg p-3 flex items-center gap-3"
          >
            <Zap className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <div className="text-orange-400 text-[10px] uppercase tracking-widest">SFX Trigger</div>
              <div className="text-white text-sm">{activeTrigger.sfx_trigger}</div>
              {activeTrigger.frequency_hz > 0 && (
                <div className="text-orange-400/60 text-[10px]">{activeTrigger.frequency_hz} Hz</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phonetic Locks */}
      {phonetics.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#00ff00]/40 text-[10px] uppercase tracking-widest">
            <Mic className="w-3 h-3" />
            Phonetic Locks
          </div>
          <div className="flex flex-wrap gap-2">
            {phonetics.map((p, i) => {
              const isPassed = passedPhonetics.includes(p);
              return (
                <motion.div
                  key={i}
                  animate={{ opacity: isPassed ? 1 : 0.3, scale: isPassed ? 1 : 0.97 }}
                  transition={{ duration: 0.3 }}
                  className="text-xs px-2 py-1 rounded border"
                  style={{
                    borderColor: isPassed ? '#00ff0060' : '#ffffff20',
                    background: isPassed ? '#00ff0012' : 'transparent',
                    color: isPassed ? '#00ff00' : '#ffffff40',
                  }}
                >
                  {p.mutation || p.word}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Timeline strip */}
      <div className="space-y-1">
        <div className="text-[#00ff00]/40 text-[10px] uppercase tracking-widest">Timeline</div>
        <div className="flex gap-1">
          {map.map((point, i) => {
            const passed = currentTime >= point.time_s;
            const isCurrent = currentZone?.time_s === point.time_s;
            return (
              <button
                key={i}
                onClick={() => setCurrentTime(point.time_s)}
                title={point.directive}
                className="flex-1 h-6 rounded-sm transition-all"
                style={{
                  background: isCurrent
                    ? zoneColor
                    : passed
                    ? energyColor(point.energy) + '60'
                    : '#ffffff10',
                  boxShadow: isCurrent ? `0 0 8px ${zoneColor}` : 'none',
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}