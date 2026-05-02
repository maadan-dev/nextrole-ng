import type { AnalysisResponse } from '../AnalysisResult';

export default function RiskTab({ data }: { data: AnalysisResponse }) {
  const hasFlags = (data.strategy?.risk_flags?.length ?? 0) > 0;
  const hasWeaks = (data.strategy?.weak_areas?.length ?? 0) > 0;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Straight Talk — prominent */}
      <div className="minimal-card p-6 md:p-8 bg-charcoal-950 border-accent-500/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-accent-500/5 rounded-full -mr-20 -mt-20 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-4">
            <span className="flex h-2 w-2 rounded-full bg-accent-500 animate-pulse" />
            <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-accent-500">Straight Talk</span>
          </div>
          <blockquote className="text-base font-medium leading-relaxed italic text-white/70 border-l-3 border-accent-500/30 pl-5">
            "{data.honest_advice || 'Ensure your CV authentically reflects your highest impactful achievements.'}"
          </blockquote>
        </div>
      </div>

      {/* Risk Flags */}
      {hasFlags && (
        <div className="minimal-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-red-400 text-lg">warning</span>
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Risk Flags</h3>
            <span className="text-xs font-black text-red-400 ml-auto">{data.strategy!.risk_flags.length}</span>
          </div>
          <div className="space-y-2">
            {data.strategy!.risk_flags.map((flag, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-white/[0.02] rounded-lg border border-white/5">
                <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                  flag.severity === 'high' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]' :
                  flag.severity === 'medium' ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' :
                  'bg-blue-500/50'
                }`} />
                <div>
                  <p className="text-sm text-white/60 font-medium">{flag.issue}</p>
                  <span className={`text-[9px] font-bold uppercase tracking-widest mt-1 inline-block ${
                    flag.severity === 'high' ? 'text-red-400' : flag.severity === 'medium' ? 'text-amber-400' : 'text-blue-400'
                  }`}>{flag.severity}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weak Areas */}
      {hasWeaks && (
        <div className="minimal-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-amber-400 text-lg">query_stats</span>
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Weak Areas</h3>
          </div>
          <div className="space-y-2">
            {data.strategy!.weak_areas.map((w, i) => (
              <div key={i} className="flex items-start gap-2 p-3 bg-white/[0.02] rounded-lg border border-white/5">
                <span className="w-1.5 h-1.5 rounded-full bg-white/20 mt-2 flex-shrink-0" />
                <p className="text-sm text-white/50 font-medium">{w}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strategic Omissions */}
      {(data.strategy?.role_omissions?.length ?? 0) > 0 && (
        <div className="minimal-card p-5 border-l-4 border-l-blue-500 border-blue-500/10 bg-blue-500/[0.03]">
          <div className="flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-blue-400 text-lg">visibility_off</span>
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Strategic Omissions</h3>
          </div>
          <div className="space-y-3">
            {data.strategy!.role_omissions!.map((om, i) => (
              <div key={i} className="space-y-1">
                <p className="text-xs font-bold text-blue-300/80">{om.role}</p>
                <p className="text-xs text-white/40 font-medium leading-relaxed italic">"{om.reason}"</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!hasFlags && !hasWeaks && (
        <div className="minimal-card p-8 text-center">
          <span className="material-symbols-outlined text-emerald-400 text-4xl mb-3 block">check_circle</span>
          <p className="text-white/50 font-medium">No critical gaps identified.</p>
        </div>
      )}

      {/* ATS Warning */}
      {data.ats_readability_score < 70 && (
        <div className="minimal-card p-5 border-l-4 border-l-amber-500 border-amber-500/20 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-400 text-xl mt-0.5">warning</span>
            <div>
              <h4 className="text-sm font-bold text-amber-300 mb-1">ATS Readability Risk ({data.ats_readability_score}%)</h4>
              <p className="text-xs text-amber-200/60 font-medium leading-relaxed">
                Your CV layout may fail automated tracking systems.
                <span className="block mt-1 font-bold text-amber-300/80">Use the clean CV format in the "CV Preview" tab for 100% parsing accuracy.</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
