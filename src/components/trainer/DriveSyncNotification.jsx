import React from 'react';
import { HardDrive, X, CheckCircle2 } from 'lucide-react';

export default function DriveSyncNotification({ result, onClose }) {
  if (!result) return null;
  const fileName = result.fileName || result.file_name || 'spectral_data.json';
  const error = result.error;

  return (
    <div className="mx-4 mb-2 bg-[#151921] rounded-lg px-4 py-3 relative">
      <button
        onClick={onClose}
        className="absolute top-2 right-2 text-white/30 hover:text-white/60"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      <div className="flex items-center gap-2">
        {error ? (
          <X className="w-4 h-4 text-red-400" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        )}
        <span className="text-white font-semibold text-sm">
          {error ? 'Drive sync failed' : 'Spectral updated in Drive'}
        </span>
      </div>
      {!error && (
        <p className="text-[#8A95A8] text-xs mt-1 ml-6 font-mono break-all">
          {fileName} → GrowthpAInz/Roaster/Spectral/
        </p>
      )}
      {error && (
        <p className="text-red-400/70 text-xs mt-1 ml-6 break-all">{error}</p>
      )}
    </div>
  );
}