import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Upload, Link as LinkIcon, Copy, Check, Loader2, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { addRecentUpload } from '@/lib/uploadHistory';

const STORAGE_KEY = 'quickUpload_lastUrl';
const STORAGE_NAME_KEY = 'quickUpload_lastName';

export default function QuickUpload() {
  const [fileUrl, setFileUrl] = useState(null);
  const [urlInput, setUrlInput] = useState('');
  const [activeUrl, setActiveUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState(null);

  // Restore last upload from localStorage on mount
  useEffect(() => {
    const savedUrl = localStorage.getItem(STORAGE_KEY);
    const savedName = localStorage.getItem(STORAGE_NAME_KEY);
    if (savedUrl) {
      setActiveUrl(savedUrl);
      setFileUrl(savedUrl);
      if (savedName) setFileName(savedName);
    }
  }, []);

  const persistUrl = (url, name) => {
    if (url) {
      localStorage.setItem(STORAGE_KEY, url);
      if (name) localStorage.setItem(STORAGE_NAME_KEY, name);
    } else {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_NAME_KEY);
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setFileUrl(null);
    setActiveUrl(null);
    setFileName(file.name);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFileUrl(file_url);
      setActiveUrl(file_url);
      persistUrl(file_url, file.name);
      addRecentUpload(file_url, file.name);
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleUrlSubmit = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setError(null);
    setFileUrl(null);
    setActiveUrl(trimmed);
    const name = trimmed.split('/').pop() || 'remote-audio';
    setFileName(name);
    persistUrl(trimmed, name);
    addRecentUpload(trimmed, name);
  };

  const clearResult = () => {
    setFileUrl(null);
    setActiveUrl(null);
    setFileName(null);
    persistUrl(null);
  };

  const copyUrl = () => {
    if (!activeUrl) return;
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-3xl">
        <div className="text-center mb-8">
          <h1 className="font-mono text-2xl md:text-3xl font-bold text-[#00ff00] mb-2">QUICK AUDIO UPLOAD</h1>
          <p className="font-mono text-xs text-white/50">Upload a file or paste a URL. Get a direct audio link. No scanning, no intent.</p>
        </div>

        <div className="space-y-6">
          {/* File Upload Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="relative border-2 border-dashed border-[#00ff00]/40 rounded-lg p-8 text-center hover:border-[#00ff00]/70 transition-colors bg-black/40"
          >
            <input
              type="file"
              className="absolute inset-0 opacity-0 cursor-pointer"
              onChange={(e) => handleFile(e.target.files?.[0])}
              disabled={loading}
            />
            <motion.div animate={loading ? { scale: [1, 1.1, 1] } : {}} transition={{ repeat: Infinity, duration: 1 }} className="flex flex-col items-center gap-3">
              {loading ? (
                <Loader2 className="w-12 h-12 text-[#00ff00] animate-spin" />
              ) : (
                <Upload className="w-12 h-12 text-[#00ff00]/70" />
              )}
              <p className="font-mono text-sm text-white/70">{loading ? 'Uploading...' : 'Drop audio file or click to browse'}</p>
              <p className="font-mono text-[10px] text-white/30">mp3, wav, m4a, flac, ogg</p>
            </motion.div>
          </div>

          {/* URL Input */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <LinkIcon className="w-4 h-4 text-[#00ff00]/60" />
              <span className="font-mono text-xs text-[#00ff00]/60 uppercase">Or use a URL</span>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                placeholder="https://example.com/track.mp3"
                className="flex-1 px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white placeholder-white/20 focus:outline-none focus:border-[#00ff00]/70"
              />
              <button
                onClick={handleUrlSubmit}
                disabled={!urlInput.trim()}
                className="px-5 py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                USE URL
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="px-4 py-3 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
              ⚠ {error}
            </div>
          )}

          {/* Result */}
          {activeUrl && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <div className="px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="font-mono text-xs text-[#00ff00] font-bold">✓ AUDIO READY</span>
                  <div className="flex items-center gap-3">
                    <button onClick={copyUrl} className="flex items-center gap-1 text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-xs">
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'COPIED' : 'COPY URL'}
                    </button>
                    <button onClick={clearResult} className="flex items-center gap-1 text-white/30 hover:text-red-400 font-mono text-xs" title="Clear">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="font-mono text-xs text-white/70 break-all mb-3">{activeUrl}</p>
                {fileName && <p className="font-mono text-[10px] text-white/40">{fileName}</p>}
                <audio controls src={activeUrl} className="w-full mt-3 rounded" />
              </div>
            </motion.div>
          )}

          {fileUrl && (
            <div className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-[10px] text-[#00ff00]/40 text-center">
              Stored URL: {fileUrl}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}