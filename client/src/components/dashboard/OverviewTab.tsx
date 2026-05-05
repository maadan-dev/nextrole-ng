import { useState } from 'react';
import Icon, { type IconName } from '../Icon';
import type { AnalysisResponse } from '../AnalysisResult';

function SummaryCopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };
  return (
    <button onClick={handleCopy} title="Copy summary"
      className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all hover:bg-white/5 active:scale-95 flex-shrink-0"
    >
      <Icon name={copied ? 'check' : 'content_copy'} className={`text-sm ${copied ? 'text-emerald-400' : 'text-white/25'}`} />
      <span className={copied ? 'text-emerald-400' : 'text-white/25'}>{copied ? 'Copied!' : 'Copy'}</span>
    </button>
  );
}

export default function OverviewTab({ data, onNavigateToCV }: { data: AnalysisResponse; onNavigateToCV: () => void }) {
  return (
    <div className="space-y-6 animate-fade-up">
      {/* Transformation Impact - New Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="minimal-card p-5 md:p-6 bg-accent-500/[0.03] border-accent-500/20">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="model_training" className="text-accent-500 text-lg" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Transformation Impact</h3>
          </div>
          <div className="flex items-end justify-between">
            <div className="space-y-1">
              <p className="text-3xl font-black text-white">{data.improved_bullet_points.length}</p>
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Optimized Bullet Points</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-black text-emerald-400">+{data.ats_readability_score - 20}%</p>
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">ATS Visibility Boost</p>
            </div>
          </div>
          <div className="mt-6 p-3 bg-white/5 rounded-xl border border-white/5">
            <p className="text-[11px] font-medium text-white/40 italic">
              "We've shifted your narrative from <span className="text-red-400/60 font-bold">tasks performed</span> to <span className="text-emerald-400 font-bold">results achieved</span>."
            </p>
          </div>
        </div>

        {/* Alignment Gap Insight */}
        <div className="minimal-card p-5 md:p-6 border-l-4 border-l-red-500/40 bg-red-500/[0.02]">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="error_outline" className="text-red-400 text-lg" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-red-400/60">The Alignment Gap</h3>
          </div>
          <p className="text-sm text-white/60 font-medium leading-relaxed mb-4">
            {data.match_score < 70 
              ? `Recruiters for ${targetRole || 'this role'} will likely find your CV ${data.strategy?.alignment?.toLowerCase() || 'misaligned'}. The main gap is your ${data.strategy?.bullet_focus?.toLowerCase() || 'lack of quantifiable impact'}.`
              : `Your alignment is strong, but there's still room to sharpen your ${data.strategy?.narrative_angle?.toLowerCase() || 'professional story'}.`}
          </p>
          <div className="flex items-center gap-2 text-[10px] font-bold text-accent-500 uppercase tracking-widest">
            <Icon name="lightbulb" className="text-xs" />
            Scroll to Bullets to see the fix
          </div>
        </div>
      </div>

      {/* Executive Summary */}
      <div className="minimal-card p-5 md:p-6">
        <div className="flex items-center gap-2 mb-3">
          <Icon name="auto_awesome" className="text-accent-500 text-lg" />
          <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Executive Summary</h3>
          <SummaryCopyButton text={data.tailored_summary} />
        </div>
        <p className="text-base text-white/70 leading-relaxed font-medium border-l-3 border-accent-500/40 pl-4 italic">
          "{data.tailored_summary}"
        </p>
      </div>

      {/* Honest Advice — core brand differentiator */}
      {data.honest_advice && (
        <div className="minimal-card p-5 border-l-4 border-amber-500/50 bg-amber-500/[0.03]">
          <div className="flex items-center gap-2 mb-3">
            <Icon name="gpp_maybe" className="text-amber-400 text-lg" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-amber-400/80">Honest Take</h3>
            <SummaryCopyButton text={data.honest_advice} />
          </div>
          <p className="text-sm text-white/60 leading-relaxed font-medium">{data.honest_advice}</p>
        </div>
      )}

      {/* Strategy Grid */}
      {data.strategy && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <StratCard label="Target Positioning" value={data.strategy.target_positioning} icon="my_location" />
          <StratCard label="Seniority Detected" value={data.strategy.seniority_level?.replace('_', ' ')} icon="badge" />
          <StratCard label="Narrative Angle" value={data.strategy.narrative_angle} icon="edit_note" span />
          <StratCard label="Rewrite Focus" value={data.strategy.bullet_focus} icon="center_focus_strong" />
          <StratCard label="ATS Strategy" value={data.strategy.ats_strategy} icon="verified" />
          <StratCard label="Recommended Action" value={data.strategy.recommended_action?.replace('_', ' ')} icon="trending_up"
            highlight={data.strategy.recommended_action === 'pivot_role' || data.strategy.recommended_action === 'risky'} />
        </div>
      )}

      {/* Keywords */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="minimal-card p-5 border-t-2 border-t-emerald-500/50">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-400/80">Matched Keywords</h4>
            <span className="text-lg font-black text-emerald-400">{data.matched_keywords.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.matched_keywords.map((kw, i) => (
              <span key={i} className="px-2.5 py-1 bg-emerald-500/10 text-emerald-300 rounded-lg text-xs font-bold border border-emerald-500/15">{kw}</span>
            ))}
          </div>
        </div>
        <div className="minimal-card p-5 border-t-2 border-t-red-500/30">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xs font-bold uppercase tracking-widest text-red-400/80">Missing Keywords</h4>
            <span className="text-lg font-black text-red-400">{data.missing_keywords.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.missing_keywords.map((kw, i) => (
              <span key={i} className="px-2.5 py-1 bg-white/5 text-white/50 rounded-lg text-xs font-bold border border-white/8">{kw}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Core Strengths */}
      {data.strategy?.key_strengths && data.strategy.key_strengths.length > 0 && (
        <div className="minimal-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="bolt" className="text-accent-500 text-lg" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Core Strengths</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {data.strategy!.key_strengths.map((s, i) => (
              <div key={i} className="flex items-start gap-2 p-3 bg-white/[0.02] rounded-lg border border-white/5">
                <Icon name="verified" className="text-accent-500 text-base mt-0.5" />
                <p className="text-sm text-white/60 font-medium">{s}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Next Steps CTA */}
      <div className="minimal-card p-6 border-accent-500/30 bg-accent-500/[0.03] flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-accent-400 mb-1">Ready to see your optimized CV?</h4>
          <p className="text-xs text-white/40 font-medium">We've applied these strategies to rewrite your bullets and summary.</p>
        </div>
        <button 
          onClick={onNavigateToCV}
          className="btn-primary !py-2.5 !px-6 !text-xs flex items-center gap-2 shadow-lg shadow-accent-500/20"
        >
          View Optimized CV
          <Icon name="arrow_forward" className="text-sm" />
        </button>
      </div>
    </div>
  );
}

function StratCard({ label, value, icon, span, highlight }: {
  label: string; value?: string; icon: IconName; span?: boolean; highlight?: boolean;
}) {
  return (
    <div className={`metric-card ${span ? 'md:col-span-2 lg:col-span-1' : ''} ${highlight ? 'border-amber-500/30' : ''}`}>
      <div className="flex items-center gap-1.5 mb-1">
        <Icon name={icon} className="text-accent-500 text-sm" />
        <span className="metric-label !mb-0">{label}</span>
      </div>
      <p className={`text-sm font-semibold capitalize ${highlight ? 'text-amber-400' : 'text-white/70'}`}>
        {value || 'N/A'}
      </p>
    </div>
  );
}
