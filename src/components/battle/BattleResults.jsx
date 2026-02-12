import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Crown, Trash2 } from 'lucide-react';
import AudioPlayer from '../audio/AudioPlayer';
import CringeWaveform from './CringeWaveform';
import ExportButton from '../export/ExportButton';

export default function BattleResults({ result, onReset }) {
  const [selectedTrack, setSelectedTrack] = useState('track1');

  const winner = result.winner;
  const winnerData = winner === 'track1' ? result.track1 : result.track2;
  const loserData = winner === 'track1' ? result.track2 : result.track1;
  const winnerAnalysis = winner === 'track1' ? result.track1_analysis : result.track2_analysis;
  const loserAnalysis = winner === 'track1' ? result.track2_analysis : result.track1_analysis;

  const currentTrack = selectedTrack === 'track1' ? result.track1 : result.track2;
  const currentAnalysis = selectedTrack === 'track1' ? result.track1_analysis : result.track2_analysis;

  return (
    <div className="space-y-8">
      {/* Winner announcement */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: -50 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", duration: 0.8 }}
        className="relative bg-gradient-to-r from-yellow-500/20 via-orange-500/20 to-yellow-500/20 
                 border-2 border-yellow-500 rounded-lg p-8 text-center overflow-hidden"
      >
        <motion.div
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute top-4 right-4"
        >
          <Crown className="w-12 h-12 text-yellow-500" />
        </motion.div>

        <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
        
        <h2 className="text-3xl md:text-4xl font-mono font-bold text-yellow-500 mb-2">
          WINNER
        </h2>
        <p className="text-[#00ff00] font-mono text-xl mb-4">
          {winnerData.name}
        </p>
        <div className="max-w-2xl mx-auto bg-black/60 border border-yellow-500/30 rounded p-4">
          <p className="text-[#00ff00]/80 font-mono text-sm leading-relaxed">
            {result.verdict}
          </p>
        </div>
      </motion.div>

      {/* Track selector */}
      <div className="flex gap-4 justify-center">
        <button
          onClick={() => setSelectedTrack('track1')}
          className={`px-6 py-3 font-mono text-sm rounded border-2 transition-all
                   ${selectedTrack === 'track1' 
                     ? 'bg-red-500/20 border-red-500 text-red-500' 
                     : 'bg-black/40 border-red-500/30 text-red-500/50 hover:border-red-500/50'}`}
        >
          {winner === 'track1' && '👑 '}
          {result.track1.name}
          {winner !== 'track1' && ' 💀'}
        </button>
        <button
          onClick={() => setSelectedTrack('track2')}
          className={`px-6 py-3 font-mono text-sm rounded border-2 transition-all
                   ${selectedTrack === 'track2' 
                     ? 'bg-blue-500/20 border-blue-500 text-blue-500' 
                     : 'bg-black/40 border-blue-500/30 text-blue-500/50 hover:border-blue-500/50'}`}
        >
          {winner === 'track2' && '👑 '}
          {result.track2.name}
          {winner !== 'track2' && ' 💀'}
        </button>
      </div>

      {/* Audio player */}
      <AudioPlayer 
        fileUrl={currentTrack.url} 
        fileName={currentTrack.name}
      />

      {/* Cringe timeline */}
      <CringeWaveform 
        cringeTimeline={currentAnalysis.cringe_timeline}
        trackName={currentTrack.name}
      />

      {/* Analysis comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strengths & Flaws */}
        <div className="space-y-4">
          <div className="bg-black/60 border border-green-500/30 rounded-lg p-6">
            <h3 className="text-green-500 font-mono text-sm mb-3 flex items-center gap-2">
              <span className="text-xl">✓</span>
              STRENGTHS
            </h3>
            <ul className="space-y-2">
              {currentAnalysis.strengths?.map((strength, i) => (
                <li key={i} className="text-[#00ff00]/80 font-mono text-xs flex items-start gap-2">
                  <span className="text-green-500 mt-0.5">+</span>
                  <span>{strength}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-black/60 border border-red-500/30 rounded-lg p-6">
            <h3 className="text-red-500 font-mono text-sm mb-3 flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              FATAL FLAWS
            </h3>
            <ul className="space-y-2">
              {currentAnalysis.flaws?.map((flaw, i) => (
                <li key={i} className="text-[#00ff00]/80 font-mono text-xs flex items-start gap-2">
                  <span className="text-red-500 mt-0.5">-</span>
                  <span>{flaw}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Commentary feed */}
        <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
          <div className="p-3 border-b border-[#00ff00]/20 bg-black/40">
            <h3 className="text-[#00ff00] font-mono text-sm">
              AI COMMENTARY ({currentAnalysis.commentary?.length || 0} moments)
            </h3>
          </div>
          <div className="h-96 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-[#00ff00]/20">
            {currentAnalysis.commentary?.map((comment, i) => (
              <div key={i} className="bg-black/40 border-l-2 border-[#00ff00]/40 rounded-r p-3">
                <span className="text-[#00ff00]/50 font-mono text-xs block mb-1">
                  {Math.floor(comment.timestamp / 60)}:{(comment.timestamp % 60).toString().padStart(2, '0')}
                </span>
                <p className="text-[#00ff00]/80 text-sm font-mono leading-relaxed">
                  {comment.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Score display */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-black/60 border-2 border-red-500/50 rounded-lg p-6 text-center">
          <p className="text-red-500 font-mono text-xs mb-2">TRACK 1 SCORE</p>
          <p className="text-4xl font-mono font-bold text-[#00ff00]">
            {result.track1_analysis.overall_score}/100
          </p>
        </div>
        <div className="bg-black/60 border-2 border-blue-500/50 rounded-lg p-6 text-center">
          <p className="text-blue-500 font-mono text-xs mb-2">TRACK 2 SCORE</p>
          <p className="text-4xl font-mono font-bold text-[#00ff00]">
            {result.track2_analysis.overall_score}/100
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap justify-center gap-4">
        <ExportButton 
          data={result} 
          filename="battle_results.json"
          label="EXPORT BATTLE"
        />
        <button
          onClick={onReset}
          className="px-8 py-3 bg-transparent border-2 border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded
                   hover:bg-[#00ff00]/10 hover:border-[#00ff00] transition-all duration-300"
        >
          [ NEW BATTLE ]
        </button>
      </div>
    </div>
  );
}