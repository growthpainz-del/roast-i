import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Intent locked', 'Pre-scan complete', 'Ear-verify'];

// 3-step vertical stepper: 1: Intent locked, 2: Pre-scan complete, 3: Ear-Verify.
export default function StepStepper({ statuses }) {
  return (
    <ol>
      {STEPS.map((label, i) => {
        const s = statuses?.[i] || 'todo';
        return (
          <li key={label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                  s === 'todo'
                    ? 'border-[#1E2830] text-[#8B9A9A]'
                    : 'border-[#00FF66] text-[#00FF66] bg-[#00FF661A]'
                }`}
              >
                {s === 'done' ? <Check className="w-3.5 h-3.5" /> : <span className="font-data text-xs">{i + 1}</span>}
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-px flex-1 my-1 ${s === 'done' ? 'bg-[#00FF66]/50' : 'bg-[#1E2830]'}`}
                  style={{ minHeight: 24 }}
                />
              )}
            </div>
            <div className="pb-6">
              <p className={`font-data text-sm ${s === 'todo' ? 'text-[#8B9A9A]' : 'text-white'}`}>{label}</p>
              {s === 'active' && <p className="font-data text-xs text-[#00FF66] mt-0.5">ACTIVE</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}