import React from 'react';
import { ROASTER_RULES, RULE_STYLES } from './freqData';

export default function RoasterRules() {
  return (
    <div className="mb-10">
      <h2 className="font-mono text-xl font-bold tracking-wider mb-3 pb-2 border-b border-white/10" style={{ color: '#3ddc84' }}>
        Roaster Evaluation Rules
      </h2>
      {ROASTER_RULES.map((rule, i) => {
        const s = RULE_STYLES[rule.type] || RULE_STYLES.info;
        return (
          <div
            key={i}
            className="bg-black/40 px-4 py-3 mb-1.5 rounded-r"
            style={{ borderLeft: `3px solid ${s.border}` }}
          >
            <div className="font-mono text-[10px] tracking-wider uppercase mb-1" style={{ color: s.color }}>
              {rule.title}
            </div>
            <div className="text-xs text-white/40 leading-relaxed">{rule.body}</div>
          </div>
        );
      })}
    </div>
  );
}