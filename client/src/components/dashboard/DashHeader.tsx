import { useMemo } from 'react';
import Icon from '../Icon';
import type { AnalysisResponse } from '../AnalysisResult';

const getScoreColor = (s: number) => s >= 70 ? 'text-emerald-400' : s >= 45 ? 'text-accent-500' : 'text-red-400';
const getStatusLabel = (s: number) => s >= 80 ? 'Strong Fit' : s >= 60 ? 'Good Match' : s >= 45 ? 'Moderate' : 'Needs Work';

export default function DashHeader({ data, targetRole, onShare, onCopy, onStartNew, shareId, sharing, copied }: {
  data: AnalysisResponse; targetRole: string;
  onShare: () => void; onCopy: () => void; onStartNew?: () => void;
  shareId: string | null; sharing: boolean; copied: boolean;
}) {
  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
  const scoreColor = useMemo(() => getScoreColor(data.match_score), [data.match_score]);
  const status = data.candidate_status || getStatusLabel(data.match_score);
  const kwTotal = (data.matched_keywords?.length || 0) + (data.missing_keywords?.length || 0);
  const kwPct = kwTotal > 0 ? Math.round((data.matched_keywords.length / kwTotal) * 100) : 0;

  return (
    <div className="minimal-card p-5 md:p-6 overflow-hidden relative">
      {/* Top: Score + Metrics + Actions */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6">
        {/* Score Gauge */}
        <div className="flex items-center gap-5 flex-shrink-0">
          <div className="relative flex items-center justify-center">
            <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 96 96">
              <circle className="text-white/5" strokeWidth="8" stroke="currentColor" fill="transparent" r="40" cx="48" cy="48" />
              <circle
                className={`transition-all duration-1000 ease-out ${data.match_score > 70 ? 'text-emerald-500' : 'text-accent-500'}`}
                strokeWidth="8" strokeDasharray={251} strokeDashoffset={251 - (data.match_score / 100) * 251}
                strokeLinecap="round" stroke="currentColor" fill="transparent" r="40" cx="48" cy="48"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className={`text-2xl font-black leading-none ${scoreColor}`}>{data.match_score}%</span>
            </div>
          </div>
          <div>
            <p className={`text-sm font-bold uppercase tracking-widest ${scoreColor}`}>{status}</p>
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-wider mt-1">{targetRole || 'General Health Check'}</p>
            {data.match_score < 70 && (
              <div className="mt-2 px-2 py-1 bg-red-500/10 border border-red-500/20 rounded-md inline-flex items-center gap-1.5 animate-pulse">
                <Icon name="link_off" className="text-[10px] text-red-400" />
                <span className="text-[9px] font-black uppercase tracking-widest text-red-400">Alignment Gap Detected</span>
              </div>
            )}
          </div>
        </div>

        {/* Metrics Row */}
        <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 w-full">
          <div className="metric-card">
            <span className="metric-label">Alignment</span>
            <span className="metric-value capitalize">{data.strategy?.alignment || 'N/A'}</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Market Tier</span>
            <span className="metric-value capitalize">{data.strategy?.market_tier?.replace('_', ' ') || 'N/A'}</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">Keywords</span>
            <div>
              <span className="metric-value">{data.matched_keywords.length}/{kwTotal}</span>
              <div className="kw-bar-track mt-1.5">
                <div className="kw-bar-fill bg-accent-500" style={{ width: `${kwPct}%` }} />
              </div>
            </div>
          </div>
          <div className="metric-card">
            <span className="metric-label">ATS Score</span>
            <span className={`metric-value ${data.ats_readability_score < 70 ? 'text-amber-400' : ''}`}>{data.ats_readability_score}%</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          <button onClick={onShare} disabled={sharing}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition-all active:scale-[0.97]">
            <Icon name="chat" className="text-sm" />
            {sharing ? '...' : 'WhatsApp'}
          </button>
          <button onClick={onCopy} disabled={sharing}
            className={`flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-[11px] font-bold transition-all border border-white/5 active:scale-[0.97] ${copied ? 'text-emerald-400 border-emerald-500/30' : ''}`}>
            <Icon name={copied ? 'check' : 'content_copy'} className="text-sm" />
            {copied ? 'Copied' : 'Link'}
          </button>
          {shareId && (
            <a href={`${apiBaseUrl}/share-image?id=${shareId}&download=true`} download
              className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-[11px] font-bold transition-all border border-white/5 active:scale-[0.97]">
              <Icon name="download" className="text-sm" />
              Save
            </a>
          )}
          {onStartNew && (
            <button onClick={onStartNew}
              className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-[11px] font-bold transition-all border border-white/5 active:scale-[0.97]">
              <Icon name="add" className="text-sm" />
              New
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
