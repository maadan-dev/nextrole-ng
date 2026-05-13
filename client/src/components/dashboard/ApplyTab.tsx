import { useState, useRef } from 'react';
import Icon, { type IconName } from '../Icon';

const APPLY_ITEMS: { icon: IconName; label: string; desc: string }[] = [
  { icon: 'download', label: 'Download the optimized CV', desc: 'Use the CV Preview tab → Download as PDF' },
  { icon: 'content_copy', label: 'Copy the tailored professional summary', desc: 'Paste directly into your cover letter intro' },
  { icon: 'format_list_numbered', label: 'Review bullet improvements', desc: 'Replace originals with the optimized versions above' },
  { icon: 'spellcheck', label: 'Proofread one final time', desc: 'Check for context specific to the company / role' },
  { icon: 'send', label: 'Submit your application', desc: 'Apply directly or track with a job board' },
];

export default function ApplyTab({ onRequestFeedback }: { onRequestFeedback?: () => void }) {
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false]);
  const feedbackTriggered = useRef(false);

  const done = checks.filter(Boolean).length;

  const handleCheck = (i: number) => {
    const n = [...checks];
    n[i] = !n[i];
    setChecks(n);
    const newDone = n.filter(Boolean).length;
    if (newDone >= 2 && !feedbackTriggered.current && onRequestFeedback) {
      feedbackTriggered.current = true;
      // Small delay so the check animation plays first
      setTimeout(() => onRequestFeedback(), 600);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Checklist */}
      <div className="minimal-card p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Icon name="checklist" className="text-accent-500 text-lg" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Apply Ready Checklist</h3>
          </div>
          <span className={`text-xs font-black ${done === 5 ? 'text-emerald-400' : 'text-accent-500'}`}>{done}/5</span>
        </div>

        <div className="space-y-2">
          {APPLY_ITEMS.map((item, i) => (
            <button key={i} onClick={() => handleCheck(i)}
              className={`w-full flex items-start gap-4 p-4 rounded-xl text-left transition-all ${
                checks[i] ? 'bg-emerald-500/5 border border-emerald-500/20' : 'bg-white/[0.02] border border-white/5 hover:bg-white/[0.04]'
              }`}>
              <div className={`w-6 h-6 rounded-lg flex-shrink-0 flex items-center justify-center transition-all ${
                checks[i] ? 'bg-emerald-500' : 'bg-white/10 border border-white/10'
              }`}>
                {checks[i] && <Icon name="check" className="text-white text-xs" />}
              </div>
              <div>
                <p className={`text-sm font-bold ${checks[i] ? 'text-emerald-300 line-through opacity-70' : 'text-white/70'}`}>{item.label}</p>
                <p className="text-[11px] text-white/30 font-medium mt-0.5">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Share Card */}
      <div className="minimal-card p-6 bg-gradient-to-br from-accent-500/5 to-transparent border-accent-500/15">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-accent-500/15 rounded-xl flex items-center justify-center border border-accent-500/20">
            <Icon name="share" className="text-accent-500 text-xl" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Share and earn credits</p>
            <p className="text-[11px] text-white/35 font-medium">Each referral gives you +2 free analyses</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 bg-white/[0.03] rounded-xl border border-white/5">
          <Icon name="link" className="text-white/20 text-base" />
          <code className="text-xs text-accent-500 font-mono font-bold truncate flex-1">
            www.nextroleng.tech/tool?ref={localStorage.getItem('nr_user_id')?.slice(0, 8) || 'share'}
          </code>
          <button onClick={() => {
            const uid = localStorage.getItem('nr_user_id')?.slice(0, 8) || '';
            navigator.clipboard.writeText(`https://www.nextroleng.tech/tool?ref=${uid}`);
          }}
            className="text-[10px] font-bold text-accent-500 hover:text-accent-400 uppercase tracking-wider transition-colors">
            Copy
          </button>
        </div>
      </div>
    </div>
  );
}
