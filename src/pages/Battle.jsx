import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { Swords, ChevronDown } from 'lucide-react';
import BattleUploadZone from '../components/battle/BattleUploadZone';
import PersonalityDrawer from '../components/battle/PersonalityDrawer';
import BattleResults from '../components/battle/BattleResults';
import LoadingState from '../components/roast/LoadingState';

export default function Battle() {
  const [track1, setTrack1] = useState(null);
  const [track2, setTrack2] = useState(null);
  const [personality, setPersonality] = useState('brutal');
  const [showPersonalityDrawer, setShowPersonalityDrawer] = useState(false);
  const [battleResult, setBattleResult] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  const handleStartBattle = async () => {
    if (!track1 || !track2) return;

    setIsAnalyzing(true);
    setError(null);
    setBattleResult(null);

    try {
      // Upload both files
      const [upload1, upload2] = await Promise.all([
        base44.integrations.Core.UploadFile({ file: track1.file }),
        base44.integrations.Core.UploadFile({ file: track2.file })
      ]);

      // Personality prompts
      const personalities = {
        brutal: "You are a ruthlessly honest music producer with no filter. Be savage, brutal, and merciless in your critique. Call out every flaw with surgical precision and dark humor.",
        sarcastic: "You are a sarcastic, witty producer who roasts with clever wordplay and ironic praise. Use dry humor, backhanded compliments, and sardonic observations.",
        positive_troll: "You are an overly enthusiastic cheerleader who gives absurdly positive feedback even for terrible music. Be ironically supportive, finding 'genius' in obvious mistakes.",
        technical: "You are a technical audio engineer focused purely on production quality. Analyze mixing, mastering, frequencies, stereo field, and production techniques with clinical detail."
      };

      const personalityPrompt = personalities[personality];

      // AI Battle Analysis
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `${personalityPrompt}

You are analyzing TWO AI-generated tracks in a ROAST BATTLE:
- Track 1: "${track1.name}"
- Track 2: "${track2.name}"

Provide a detailed head-to-head comparison and declare a winner.

For each track, analyze at 6-8 timestamps (0s, 15s, 30s, 45s, 60s, 75s, 90s, 105s) with specific observations.

Also provide a "cringe timeline" for each track - identify 5-7 specific moments with their cringe intensity (0-100) where 100 is maximum cringe. Be specific about WHY each moment is cringey (bad mix, awkward transition, off-key melody, etc).

Declare a WINNER and explain why in 2-3 sentences. Be definitive - no ties allowed.`,
        response_json_schema: {
          type: "object",
          properties: {
            track1_analysis: {
              type: "object",
              properties: {
                commentary: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timestamp: { type: "number" },
                      message: { type: "string" }
                    }
                  }
                },
                cringe_timeline: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timestamp: { type: "number" },
                      intensity: { type: "number" },
                      reason: { type: "string" }
                    }
                  }
                },
                strengths: { type: "array", items: { type: "string" } },
                flaws: { type: "array", items: { type: "string" } },
                overall_score: { type: "number" }
              }
            },
            track2_analysis: {
              type: "object",
              properties: {
                commentary: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timestamp: { type: "number" },
                      message: { type: "string" }
                    }
                  }
                },
                cringe_timeline: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timestamp: { type: "number" },
                      intensity: { type: "number" },
                      reason: { type: "string" }
                    }
                  }
                },
                strengths: { type: "array", items: { type: "string" } },
                flaws: { type: "array", items: { type: "string" } },
                overall_score: { type: "number" }
              }
            },
            winner: { type: "string", enum: ["track1", "track2"] },
            verdict: { type: "string" }
          }
        }
      });

      setBattleResult({
        ...result,
        track1: { name: track1.name, url: upload1.file_url },
        track2: { name: track2.name, url: upload2.file_url },
        personality
      });
    } catch (err) {
      console.error('Battle failed:', err);
      setError(err.message || 'Battle analysis failed. Try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setTrack1(null);
    setTrack2(null);
    setBattleResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-hidden">
      {/* Background grid */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 0, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 0, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 container mx-auto px-4 py-8 md:py-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="flex justify-center mb-4">
            <motion.div
              animate={{ rotate: [0, 5, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-7xl md:text-9xl"
            >
              <Swords className="w-20 h-20 md:w-28 md:h-28 text-[#00ff00] mx-auto" />
            </motion.div>
          </div>

          <h1 className="text-4xl md:text-6xl font-mono font-bold mb-3 tracking-wider">
            <span className="text-red-500">AI</span>{' '}
            <span className="text-[#00ff00]">ROAST</span>{' '}
            <span className="text-orange-500">BATTLE</span>
          </h1>
          
          <p className="text-[#00ff00]/60 font-mono text-sm md:text-base max-w-lg mx-auto">
            Two tracks enter. One track gets absolutely destroyed.
          </p>
        </motion.header>

        {/* Main content */}
        <div className="max-w-6xl mx-auto space-y-8">
          <AnimatePresence mode="wait">
            {!battleResult && !isAnalyzing && (
              <motion.div
                key="setup"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Personality selector button */}
                <button
                  onClick={() => setShowPersonalityDrawer(true)}
                  className="w-full bg-black/60 border border-[#00ff00]/30 rounded-lg p-6 
                           hover:border-[#00ff00]/50 transition-all text-left
                           min-h-[80px] flex items-center justify-between"
                >
                  <div>
                    <p className="text-[#00ff00]/60 font-mono text-xs mb-2">AI PERSONALITY</p>
                    <p className="text-[#00ff00] font-mono text-lg font-bold capitalize">
                      {personality.replace('_', ' ')}
                    </p>
                  </div>
                  <ChevronDown className="w-5 h-5 text-[#00ff00]" />
                </button>

                <BattleUploadZone
                  track1={track1}
                  track2={track2}
                  onTrack1Upload={setTrack1}
                  onTrack2Upload={setTrack2}
                />

                {track1 && track2 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-center"
                  >
                    <button
                      onClick={handleStartBattle}
                      className="px-12 py-4 bg-gradient-to-r from-red-500/20 via-orange-500/20 to-[#00ff00]/20 
                               border-2 border-[#00ff00] text-[#00ff00] font-mono text-lg rounded
                               hover:bg-[#00ff00]/10 transition-all duration-300
                               hover:shadow-[0_0_30px_rgba(0,255,0,0.5)] uppercase tracking-wider"
                    >
                      ⚔️ START BATTLE ⚔️
                    </button>
                  </motion.div>
                )}
              </motion.div>
            )}

            {isAnalyzing && (
              <motion.div
                key="analyzing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <LoadingState message="AI is analyzing both tracks and preparing savage commentary..." />
              </motion.div>
            )}

            {battleResult && !isAnalyzing && (
              <motion.div
                key="results"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <BattleResults result={battleResult} onReset={handleReset} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error display */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-black border-2 border-red-500/50 rounded-lg p-6 text-center"
              >
                <p className="text-red-500 font-mono">⚠ ERROR: {error}</p>
                <button
                  onClick={handleReset}
                  className="mt-4 px-6 py-2 text-red-500 border border-red-500/50 rounded font-mono text-sm
                           hover:bg-red-500/10 transition-all"
                >
                  [ TRY AGAIN ]
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Personality Drawer */}
        <PersonalityDrawer
          isOpen={showPersonalityDrawer}
          selected={personality}
          onChange={setPersonality}
          onClose={() => setShowPersonalityDrawer(false)}
        />
      </div>
    </div>
  );
}