import React from 'react';
import StepStepper from '@/components/earverify/StepStepper';
import { formatHz } from '@/lib/earVerifyQuestions';

// Desktop left rack panel: track info, active DeclaredIntent metadata
// (genre / vibe / instrumentation badges), and the 3-step stepper.
export default function WizardLeftPanel({ submission, handle, instrumentation, stepper }) {
  return (
    <div className="p-5 space-y-6 overflow-y-auto">
      <div>
        <p className="font-title text-[20px] font-bold text-[#00FF66] uppercase tracking-tight">
          ROAST-I <span className="text-[#8B9A9A]">/ EAR-VERIFY</span>
        </p>
        <p className="text-[#8B9A9A] font-data text-xs mt-1">@{handle}</p>
      </div>

      <div>
        <p className="font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-1.5">TRACK</p>
        <h3 className="font-title text-[20px] font-bold text-white break-words">{submission?.track_name}</h3>
      </div>

      <div>
        <p className="font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-2">DECLARED INTENT</p>
        <div className="flex flex-wrap gap-2">
          {submission?.genre && (
            <span className="border border-[#00FF66]/60 text-[#00FF66] font-data text-xs rounded-full px-3 py-1.5">
              {submission.genre}
            </span>
          )}
          {(submission?.vibe_tags || []).map((v) => (
            <span key={v} className="border border-[#1E2830] text-[#8B9A9A] font-data text-xs rounded-full px-3 py-1.5">
              {v}
            </span>
          ))}
          {(instrumentation || []).map((i, idx) => (
            <span
              key={`${i.name}-${idx}`}
              className="border border-[#1E2830] bg-[#0B0F12] text-white font-data text-xs rounded-full px-3 py-1.5"
            >
              {i.name}
              {i.hz_range && (
                <span className="text-[#8B9A9A] ml-1.5">
                  {formatHz(i.hz_range[0])}–{formatHz(i.hz_range[1])}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      <StepStepper statuses={stepper} />
    </div>
  );
}