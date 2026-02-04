import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import UploadZone from '../components/upload/UploadZone';
import RoastDisplay from '../components/roast/RoastDisplay';
import LoadingState from '../components/roast/LoadingState';
import CRTEffect from '../components/crt/CRTEffect';
import AudioPlayer from '../components/audio/AudioPlayer';
import LiveCommentaryDisplay from '../components/roast/LiveCommentaryDisplay';

export default function Home() {
  const [roastData, setRoastData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);

  const handleUpload = async (file) => {
    setIsLoading(true);
    setError(null);
    setRoastData(null);
    setUploadedFile({ name: file.name, url: null });

    try {
      // Upload the file
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setUploadedFile({ name: file.name, url: file_url });

      // Generate roast using LLM
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a savage AI music critic with the personality of Simon Cowell meets a sarcastic robot. 

Generate a brutally honest, hilarious ROAST for an AI-generated music track called "${file.name}".

Create a savage 2-3 paragraph roast that includes:
- Brutal commentary on typical AI music production quality
- Sarcastic remarks about AI artistic choices
- Mock the genre/style with creative insults
- End with a devastating one-liner

Also generate realistic-looking audio analysis metrics (tempo, energy, danceability, valence, loudness, cringe_level).

Be funny, savage, but keep it PG-13. Make it feel like you actually analyzed the track.`,
        response_json_schema: {
          type: "object",
          properties: {
            roast: {
              type: "string",
              description: "The savage roast text"
            },
            metrics: {
              type: "object",
              properties: {
                tempo: { type: "number", description: "BPM between 60-200" },
                energy: { type: "number", description: "0-1 scale" },
                danceability: { type: "number", description: "0-1 scale" },
                valence: { type: "number", description: "0-1 happiness scale" },
                loudness: { type: "number", description: "dB value, typically -60 to 0" },
                cringe_level: { type: "number", description: "0-1 scale" }
              }
            }
          },
          required: ["roast", "metrics"]
        }
      });

      setRoastData({
        commentary: result.commentary,
        metrics: result.metrics,
        verdict: result.overall_verdict
      });
    } catch (err) {
      console.error('Upload/Analysis failed:', err);
      setError('The roast machine broke. Try uploading again, coward.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setRoastData(null);
    setError(null);
    setUploadedFile(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-hidden">
      {/* Background grid effect */}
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
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <div className="flex justify-center mb-4">
            <motion.div
              animate={{ 
                y: [0, -8, 0],
              }}
              transition={{ 
                duration: 3, 
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="text-7xl md:text-9xl relative"
            >
              <span className="relative z-10">🤖</span>
              <div className="absolute inset-0 blur-2xl bg-[#00ff00]/20 rounded-full scale-150" />
            </motion.div>
          </div>

          <h1 className="text-4xl md:text-6xl font-mono font-bold mb-3 tracking-wider">
            <span className="text-[#00ff00]">AI</span>{' '}
            <span className="text-white">ROASTER</span>
          </h1>
          
          <p className="text-[#00ff00]/60 font-mono text-sm md:text-base max-w-lg mx-auto">
            Upload your "masterpiece" and let our savage AI tear it apart
          </p>

          {/* Decorative line */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="h-px bg-gradient-to-r from-transparent via-[#00ff00]/50 to-transparent max-w-md mx-auto mt-6"
          />
        </motion.header>

        {/* Main content */}
        <div className="max-w-5xl mx-auto space-y-8">
          <AnimatePresence mode="wait">
            {!roastData && !isLoading && (
              <motion.div
                key="upload"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <UploadZone onUpload={handleUpload} isLoading={isLoading} />
              </motion.div>
            )}

            {isLoading && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <LoadingState />
              </motion.div>
            )}

            {roastData && !isLoading && (
              <motion.div
                key="result"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-6">
                    {uploadedFile?.url && (
                      <AudioPlayer 
                        fileUrl={uploadedFile.url} 
                        fileName={uploadedFile.name}
                        onTimeUpdate={setCurrentTime}
                      />
                    )}
                    
                    <RoastDisplay data={roastData} currentTime={currentTime} />
                  </div>

                  <div className="lg:col-span-1">
                    <LiveCommentaryDisplay 
                      commentary={roastData?.commentary || []}
                      currentTime={Math.floor(currentTime)}
                    />
                  </div>
                </div>
                
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="flex justify-center"
                >
                  <button
                    onClick={handleReset}
                    className="px-8 py-3 bg-transparent border-2 border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded
                             hover:bg-[#00ff00]/10 hover:border-[#00ff00] transition-all duration-300
                             hover:shadow-[0_0_20px_rgba(0,255,0,0.3)]"
                  >
                    [ UPLOAD ANOTHER VICTIM ]
                  </button>
                </motion.div>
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
              >
                <CRTEffect className="rounded-lg overflow-hidden">
                  <div className="bg-black border-2 border-red-500/50 rounded-lg p-6 text-center">
                    <p className="text-red-500 font-mono">⚠ ERROR: {error}</p>
                    <button
                      onClick={handleReset}
                      className="mt-4 px-6 py-2 text-red-500 border border-red-500/50 rounded font-mono text-sm
                               hover:bg-red-500/10 transition-all"
                    >
                      [ TRY AGAIN ]
                    </button>
                  </div>
                </CRTEffect>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="mt-16 text-center"
        >
          <p className="text-[#00ff00]/30 font-mono text-xs">
            [ NO FEELINGS WERE SPARED IN THE MAKING OF THIS ROAST ]
          </p>
        </motion.footer>
      </div>
    </div>
  );
}