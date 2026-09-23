import React from 'react';
import { Check } from 'lucide-react';

// One checklist phase: header + tap-to-tick items.
export default function ChecklistSection({ title, items, checkedIds, onToggle }) {
  return (
    <section className="mb-5">
      <h2 className="font-mono text-[#00ff00] text-xs font-bold tracking-widest mb-2 px-1">{title}</h2>
      <ul className="space-y-1.5">
        {items.map((item) => {
          const done = checkedIds.includes(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onToggle(item.id)}
                className={`w-full flex items-start gap-3 text-left px-3 py-2.5 rounded border transition-colors ${
                  done
                    ? 'border-[#00ff00]/60 bg-[#00ff00]/10'
                    : 'border-[#00ff00]/20 bg-black/40 hover:border-[#00ff00]/45'
                }`}
                style={{ WebkitTapHighlightColor: 'transparent' }}
              >
                <span
                  className={`mt-0.5 w-4 h-4 shrink-0 flex items-center justify-center border ${
                    done ? 'border-[#00ff00] bg-[#00ff00]' : 'border-[#00ff00]/50'
                  }`}
                >
                  {done && <Check className="w-3 h-3 text-black" />}
                </span>
                <span
                  className={`text-sm leading-snug ${
                    done ? 'text-[#00ff00]/50 line-through' : 'text-white/85'
                  }`}
                >
                  {item.text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}