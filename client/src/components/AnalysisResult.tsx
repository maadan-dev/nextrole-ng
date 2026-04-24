import { useState, useEffect, useRef } from 'react';
import CVPreview from './CVPreview';
import { PDFDownloadLink } from '@react-pdf/renderer';
import CVDocument from './CVDocument';
import FeedbackModal from './FeedbackModal';
import { useUsageLimit } from '../hooks/useUsageLimit';
import { getReferralLink } from '../utils/referral';

export interface CVContact {
  name: string;
  title: string;
  location: string;
  phone: string;
  email: string;
  portfolio: string;
  linkedin: string;
}

export interface CVRole {
  title: string;
  company: string;
  duration: string;
  original_bullets: string[];
}

export interface Education {
  institution: string;
  degree: string;
  start_date: string;
  end_date: string;
  grade: string;
  coursework: string[];
}

export interface Project {
  name: string;
  description: string;
  tech_stack: string[];
  link: string;
}

export interface CVFacts {
  contact: CVContact;
  roles: CVRole[];
  achievements: string[];
  tools: string[];
  numbers: (string | number)[];
  education: Education[];
  certifications: string[];
  projects: Project[];
}

export interface ImprovedBullet {
  role: string;
  bullet: string;
}

export interface Strategy {
  target_positioning: string;
  narrative_angle: string;
  seniority_level: string;
  market_tier: string;
  key_strengths: string[];
  weak_areas: string[];
  risk_flags: { issue: string; severity: string }[];
  repositioning_strategy: string;
  bullet_focus: string;
  ats_strategy: string;
  confidence_score: number;
  alignment: string;
  recommended_action: string;
}

export interface AnalysisResponse {
  is_cv: boolean;
  degraded: boolean;
  match_score: number;
  ats_readability_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  candidate_status?: string;
  strategy?: Strategy;
  tailored_summary: string;
  honest_advice: string;
  improved_bullet_points: ImprovedBullet[];
  cv_facts: CVFacts;
}

const getScoreLabel = (score: number) => {
  if (score >= 80) return { text: 'Strong Fit', color: 'text-emerald-400' };
  if (score >= 60) return { text: 'Good Match', color: 'text-accent-500' };
  if (score >= 45) return { text: 'Moderate', color: 'text-amber-400' };
  return { text: 'Needs Work', color: 'text-red-400' };
};

const AnalysisResult = ({ data, targetRole, onStartNew }: { data: AnalysisResponse, targetRole: string, onStartNew?: () => void }) => {
  const [activeTab, setActiveTab] = useState<'preview' | 'strategy'>('strategy');
  const [showFullStrategy, setShowFullStrategy] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [hasTriggeredFeedback, setHasTriggeredFeedback] = useState(false);
  const isAtsRisk = data.ats_readability_score < 70;
  const isLowMatch = data.match_score < 45;
  const straightTalkRef = useRef<HTMLDivElement>(null);
  const scoreLabel = getScoreLabel(data.match_score);
  const { creditsLeft } = useUsageLimit();

  const [shareId, setShareId] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [checklist, setChecklist] = useState([
    { id: 'cv', label: 'CV optimized for Nigerian ATS', completed: true },
    { id: 'keywords', label: 'Critical role keywords matched', completed: true },
    { id: 'linkedin', label: 'LinkedIn profile headline updated', completed: false },
    { id: 'cover', label: 'Custom cover letter drafted', completed: false },
    { id: 'applied', label: 'Application submitted successfully', completed: false },
  ]);

  const toggleChecklist = (id: string) => {
    setChecklist(prev => prev.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  // Pre-generate the share link so that clicking the buttons can be synchronous
  useEffect(() => {
    if (!shareId && !sharing) {
      handleShare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (hasTriggeredFeedback || !straightTalkRef.current) return;
      
      const rect = straightTalkRef.current.getBoundingClientRect();
      const isVisible = rect.top <= window.innerHeight - 100;
      
      if (isVisible) {
        setFeedbackOpen(true);
        setHasTriggeredFeedback(true);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasTriggeredFeedback]);

  const handleShare = async () => {
    if (shareId) return shareId;
    setSharing(true);
    try {
      const response = await fetch(`${apiBaseUrl}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: data.match_score,
          role: targetRole || data.cv_facts.contact.title || 'Professional Role',
          status: data.candidate_status || scoreLabel.text,
          alignment: data.strategy?.alignment || 'Moderate'
        })
      });
      if (response.ok) {
        const result = await response.json();
        setShareId(result.id);
        return result.id;
      }
    } catch (err: any) {
      console.error('Share failed:', err);
    } finally {
      setSharing(false);
    }
    return null;
  };

  const copyShareLink = () => {
    // Note: To bypass mobile clipboard blockers, must execute synchronously if id exists
    const id = shareId;
    if (id) {
      const url = `${apiBaseUrl}/v/${id}`;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(url);
        } else {
          const textArea = document.createElement("textarea");
          textArea.value = url;
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy', err);
      }
    } else {
      // Fallback if not loaded yet
      handleShare().then(newId => {
        if (newId) {
          try {
            navigator.clipboard.writeText(`${window.location.origin}/share/${newId}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch(e){}
        }
      });
    }
  };

  const shareToWhatsApp = () => {
    const executeShare = (id: string) => {
      const url = `${apiBaseUrl}/v/${id}`;
      const score = data.match_score;
      const role = targetRole || data.cv_facts.contact.title || 'Professional Role';
      const text = `I scored ${score}% for ${role} on NextRole NG 🚀 Check yours: ${url}`;
      
      if (navigator.share) {
        navigator.share({
          title: 'NextRole NG Score',
          text: text,
        }).catch(() => console.log('Native share cancelled'));
        return;
      }

      const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
      if (/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
        window.location.href = waUrl;
      } else {
        window.open(waUrl, '_blank');
      }
    };

    if (shareId) {
      executeShare(shareId);
    } else {
      handleShare().then(newId => {
        if (newId) executeShare(newId);
      });
    }
  };

  return (
    <div className="space-y-8 text-left">
      {/* Degraded Result Banner */}
      {data.degraded && (
        <div className="minimal-card p-5 md:p-6 border-amber-500/30 bg-amber-500/[0.06] flex flex-col sm:flex-row items-start sm:items-center gap-4 animate-fade-up">
          <div className="flex items-start gap-3 flex-1">
            <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 flex-shrink-0">
              <span className="material-symbols-outlined text-amber-400 text-xl">warning</span>
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-300 mb-1">⚠️ Partial Analysis</h4>
              <p className="text-xs text-white/40 font-medium leading-relaxed">
                We extracted your CV but couldn’t complete the full optimization. Your facts are shown below. Please try again for the full analysis.
              </p>
            </div>
          </div>
          {onStartNew && (
            <button
              onClick={onStartNew}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-xl font-bold text-xs transition-all border border-amber-500/20 active:scale-[0.98] flex-shrink-0 whitespace-nowrap"
            >
              Try Again
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          )}
        </div>
      )}
      <div className="flex p-1 bg-white/5 rounded-xl w-fit border border-white/10 flex-wrap gap-1">
        <button
          onClick={() => setActiveTab('strategy')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest transition-all duration-200 ${
            activeTab === 'strategy'
              ? 'bg-accent-500 text-white shadow-md'
              : 'text-white/40 hover:text-white/60'
          }`}
        >
          <span className="material-symbols-outlined text-sm">analytics</span>
          Strategy & Fixes
        </button>
        <button
          onClick={() => setActiveTab('preview')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest transition-all duration-200 ${
            activeTab === 'preview'
              ? 'bg-accent-500 text-white shadow-md'
              : 'text-white/40 hover:text-white/60'
          }`}
        >
          <span className="material-symbols-outlined text-sm">description</span>
          CV Preview
        </button>
      </div>

      {activeTab === 'strategy' && (
        <div className="space-y-8 animate-slide-right">
          {/* ATS Readability Alert */}
          {isAtsRisk && (
            <div className="minimal-card border-l-4 border-l-amber-500 border-amber-500/20 bg-amber-500/5 p-6">
              <div className="flex gap-4">
                <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-amber-400 font-bold text-xl">warning</span>
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight text-amber-300 mb-1">ATS Readability Risk ({data.ats_readability_score}%)</h3>
                  <p className="text-amber-200/60 text-sm leading-relaxed font-medium">
                    Your CV layout may fail automated tracking systems.
                    <span className="block mt-2 font-bold text-amber-300/80">Use our clean CV format in the "Optimized CV" tab for 100% parsing accuracy.</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Score + Summary Card */}
          <div className="minimal-card p-8 md:p-10 overflow-hidden relative">
            
            {/* Top Section: Gauge & Share Card */}
            <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-16 border-b border-white/5 pb-10 mb-8 w-full">
              
              {/* Circular Progress */}
              <div className="relative flex items-center justify-center flex-shrink-0">
                <svg className="w-40 h-40 md:w-48 md:h-48 transform -rotate-90" viewBox="0 0 192 192">
                  <circle
                    className="text-white/5"
                    strokeWidth="12"
                    stroke="currentColor"
                    fill="transparent"
                    r="84"
                    cx="96"
                    cy="96"
                  />
                  <circle
                    className={`transition-all duration-1000 ease-out ${data.match_score > 70 ? 'text-emerald-500' : 'text-accent-500'}`}
                    strokeWidth="12"
                    strokeDasharray={527}
                    strokeDashoffset={527 - (data.match_score / 100) * 527}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="84"
                    cx="96"
                    cy="96"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-5xl md:text-6xl font-extrabold text-white leading-none tracking-tighter">{data.match_score}%</span>
                  <span className={`text-[10px] md:text-xs font-bold uppercase tracking-widest mt-2 text-center max-w-[120px] ${scoreLabel.text}`}>{data.candidate_status || scoreLabel.text}</span>
                </div>
                {/* Confidence Metric moved to bottom edge of SVG wrapper to prevent overlap */}
                {data.strategy?.confidence_score && (
                  <div className="absolute -bottom-3 bg-charcoal-900 border border-white/10 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-xl z-10">
                    <span className="text-[9px] font-bold text-white/40 uppercase tracking-tighter">Confidence</span>
                    <span className="text-[10px] font-black text-accent-500">{data.strategy.confidence_score}%</span>
                  </div>
                )}
              </div>

              {/* Share Card */}
              <div className="w-full max-w-sm">
                <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/5 space-y-4 shadow-inner">
                  <div className="text-center md:text-left">
                    <h4 className="text-base font-bold text-white tracking-tight">Share your score</h4>
                    <p className="text-xs text-white/40 font-medium leading-relaxed">Let your network know how you stack up for this role.</p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={shareToWhatsApp}
                      disabled={sharing}
                      className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98]"
                    >
                      <span className="material-symbols-outlined text-base">chat</span>
                      {sharing ? 'Generating...' : 'Share to WhatsApp'}
                    </button>
                    <div className="flex gap-3">
                      <button 
                        onClick={copyShareLink}
                        disabled={sharing}
                        className={`flex-1 py-3 px-4 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all border border-white/5 flex items-center justify-center gap-2 active:scale-[0.98] ${copied ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5' : ''}`}
                      >
                        <span className="material-symbols-outlined text-base">{copied ? 'check' : 'content_copy'}</span>
                        {copied ? 'Copied!' : sharing ? 'Generating...' : 'Copy Link'}
                      </button>
                      
                      {shareId && (
                        <a 
                          href={`${apiBaseUrl}/share-image?id=${shareId}&download=true`}
                          download={`NextRole_NG_Score_${shareId}.png`}
                          className="flex-1 py-3 px-4 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold transition-all border border-white/5 flex items-center justify-center gap-2 active:scale-[0.98]"
                        >
                          <span className="material-symbols-outlined text-base">download</span>
                          Save
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Bottom Row: Executive Summary */}
            <div className="text-left space-y-5 w-full">
              <div className="inline-flex px-3 py-1 bg-accent-500/10 border border-accent-500/20 rounded-full text-[10px] font-bold text-accent-500 uppercase tracking-widest">
                Executive Summary
              </div>
              <p className="text-base md:text-lg text-white/70 leading-relaxed font-medium border-l-4 border-accent-500/40 pl-5 italic">
                "{data.tailored_summary}"
              </p>
              {data.strategy && (
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/5">
                  <div className="px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-lg flex items-center gap-2">
                    <span className="material-symbols-outlined text-[14px] text-accent-500">my_location</span>
                    <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider">Alignment: <span className="text-white capitalize">{data.strategy.alignment}</span></span>
                  </div>
                  <div className="px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-lg flex items-center gap-2">
                    <span className="material-symbols-outlined text-[14px] text-accent-500">business_center</span>
                    <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider">Tier: <span className="text-white capitalize">{data.strategy.market_tier?.replace('_', ' ')}</span></span>
                  </div>
                  <div className="px-3 py-1.5 bg-white/[0.03] border border-white/5 rounded-lg flex items-center gap-2">
                    <span className="material-symbols-outlined text-[14px] text-accent-500">trending_up</span>
                    <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider">Target: <span className="text-white capitalize">{data.strategy.recommended_action?.replace('_', ' ')}</span></span>
                  </div>
                </div>
              )}
            </div>
          </div>

            {/* Risk Flags & Weaknesses */}
            <div className="mt-8 p-6 rounded-xl bg-white/[0.03] border border-white/5">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-accent-500 text-lg">query_stats</span>
                <h4 className="text-xs font-bold uppercase tracking-widest text-white/60">Risk Flags & Weaknesses</h4>
              </div>
              <ul className="text-white/60 leading-relaxed font-medium text-sm list-disc pl-5 space-y-2">
                {data.strategy?.risk_flags?.map((flag, idx) => (
                  <li key={`risk-${idx}`} className="list-none flex items-start gap-2 -ml-5">
                    <span className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${
                      flag.severity === 'high' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 
                      flag.severity === 'medium' ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 
                      'bg-blue-500/50'
                    }`}></span>
                    <span>{flag.issue}</span>
                  </li>
                ))}
                {data.strategy?.weak_areas?.map((weak, idx) => (
                  <li key={`weak-${idx}`} className="list-none flex items-start gap-2 -ml-5">
                    <span className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 bg-white/20"></span>
                    <span>{weak}</span>
                  </li>
                ))}
              </ul>
              {(!data.strategy?.risk_flags?.length && !data.strategy?.weak_areas?.length) && (
                <p className="text-white/60 leading-relaxed font-medium text-sm">No critical gaps identified.</p>
              )}
            </div>

          {!isLowMatch ? (
            <div className="space-y-8">
              {/* Recruiter's Deep Dive */}
              <div className="minimal-card p-6 md:p-8 border-accent-500/10 bg-gradient-to-br from-white/[0.03] to-transparent">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent-500/10 rounded-xl flex items-center justify-center border border-accent-500/20">
                      <span className="material-symbols-outlined text-accent-500 text-xl">psychology</span>
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold tracking-tight text-white">Recruiter's Deep Dive</h3>
                      <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Internal Tactical Assessment</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowFullStrategy(!showFullStrategy)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] font-bold text-white/60 uppercase tracking-widest transition-all"
                  >
                    {showFullStrategy ? 'Simplified' : 'Show Full Strategy'}
                    <span className="material-symbols-outlined text-xs">
                      {showFullStrategy ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5">
                    <p className="text-[9px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">Target Positioning</p>
                    <p className="text-sm text-white/80 font-semibold">{data.strategy?.target_positioning || 'Standard Applicant'}</p>
                  </div>
                  <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5">
                    <p className="text-[9px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">Seniority Detected</p>
                    <p className="text-sm text-white/80 font-semibold capitalize">{data.strategy?.seniority_level?.replace('_', ' ') || 'Not specified'}</p>
                  </div>
                  
                  {showFullStrategy && (
                    <>
                      <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5 md:col-span-2 animate-slide-down">
                        <p className="text-[9px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">Strategic Narrative Angle</p>
                        <p className="text-sm text-white/70 italic leading-relaxed">"{data.strategy?.narrative_angle || 'Emphasize core experience and transferable assets.'}"</p>
                      </div>
                      <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5 animate-slide-down">
                        <p className="text-[9px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">Rewrite Focus</p>
                        <p className="text-sm text-white/70">{data.strategy?.bullet_focus || 'Metric-driven impact.'}</p>
                      </div>
                      <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5 animate-slide-down">
                        <p className="text-[9px] font-bold text-white/30 uppercase tracking-[0.15em] mb-1">ATS Strategy</p>
                        <p className="text-sm text-white/70">{data.strategy?.ats_strategy || 'Standard layout parsing.'}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Keywords Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="insight-card border-t-2 border-t-emerald-500/60">
                  <div className="flex items-center justify-between mb-5">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-400/80">Matched</h4>
                    <span className="text-lg font-extrabold text-emerald-400 px-3 py-1 bg-emerald-500/10 rounded-lg">{data.matched_keywords.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.matched_keywords.map((kw, i) => (
                      <span key={i} className="px-3 py-1.5 bg-emerald-500/10 text-emerald-300 rounded-lg text-xs font-bold border border-emerald-500/15">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="insight-card border-t-2 border-t-red-500/40">
                  <div className="flex items-center justify-between mb-5">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-red-400/80">Missing</h4>
                    <span className="text-lg font-extrabold text-red-400 px-3 py-1 bg-red-500/10 rounded-lg">{data.missing_keywords.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.missing_keywords.map((kw, i) => (
                      <span key={i} className="px-3 py-1.5 bg-white/5 text-white/50 rounded-lg text-xs font-bold border border-white/8">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Core Strengths */}
              <div className="insight-card">
                <div className="flex items-center gap-3 mb-6 border-b border-white/5 pb-4">
                  <div className="w-10 h-10 bg-accent-500/10 rounded-xl flex items-center justify-center border border-accent-500/20">
                    <span className="material-symbols-outlined text-accent-500 text-xl">bolt</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight">Core Strategic Strengths</h3>
                    <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Identified Candidate Assets</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(data.strategy?.key_strengths || []).map((skill, i) => (
                    <div key={i} className="p-4 bg-white/[0.03] rounded-xl border border-white/5 flex gap-3 hover:border-accent-500/20 transition-colors">
                      <span className="material-symbols-outlined text-accent-500 text-lg mt-0.5">verified</span>
                      <p className="text-sm text-white/60 font-medium leading-relaxed">{skill}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Straight Talk */}
              <div ref={straightTalkRef} className="minimal-card p-6 md:p-10 bg-charcoal-950 border-accent-500/10 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-accent-500/5 rounded-full -mr-24 -mt-24 blur-3xl"></div>
                <div className="flex flex-col lg:flex-row gap-6 lg:gap-10 relative z-10">
                  <div className="lg:w-1/3">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-accent-500/10 rounded-full mb-4 border border-accent-500/20">
                      <span className="flex h-2 w-2 rounded-full bg-accent-500 animate-pulse"></span>
                      <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-accent-500">Expert Strategy</span>
                    </div>
                    <h4 className="text-2xl lg:text-3xl font-extrabold mb-2 tracking-tight">Straight Talk</h4>
                    <p className="text-[10px] font-bold text-white/25 uppercase tracking-widest">Insider HR Context</p>
                  </div>
                  <div className="lg:w-2/3 border-l-4 border-accent-500/30 pl-6">
                    <blockquote className="text-base lg:text-lg font-medium leading-relaxed italic text-white/70">
                      "{data.honest_advice || 'Ensure your CV authentically reflects your highest impactful achievements.'}"
                    </blockquote>
                  </div>
                </div>
              </div>

              {/* Apply Ready Checklist */}
              <div className="insight-card border-l-4 border-l-accent-500/50">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-accent-500/10 rounded-xl flex items-center justify-center border border-accent-500/20">
                    <span className="material-symbols-outlined text-accent-500 text-xl">assignment_turned_in</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-white">Apply Ready Checklist</h3>
                    <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Post-Analysis Workflow</p>
                  </div>
                </div>
                
                <div className="space-y-3">
                  {checklist.map((item) => (
                    <div 
                      key={item.id}
                      onClick={() => toggleChecklist(item.id)}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                        item.completed 
                          ? 'bg-accent-500/5 border-accent-500/20' 
                          : 'bg-white/[0.02] border-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                        item.completed ? 'bg-accent-500 text-white' : 'border-2 border-white/10'
                      }`}>
                        {item.completed && <span className="material-symbols-outlined text-xs font-bold">check</span>}
                      </div>
                      <span className={`text-sm font-medium transition-all ${
                        item.completed ? 'text-white' : 'text-white/40'
                      }`}>
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Low Credit Warning Banner */}
              {creditsLeft === 1 && (
                <div className="p-4 bg-amber-500/5 border border-amber-500/15 rounded-xl flex items-center gap-3">
                  <span className="text-lg">⚡</span>
                  <p className="text-sm font-medium text-amber-300/90">
                    1 analysis remaining — <button onClick={() => { const link = getReferralLink(); navigator.clipboard?.writeText(link); }} className="text-accent-500 font-bold hover:underline">Share NextRole NG</button> with a friend to get 2 more free.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Low Match Card */
            <div className="minimal-card p-10 md:p-14 border-red-500/20 bg-red-500/5 text-center space-y-8">
               <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto border border-red-500/20">
                 <span className="material-symbols-outlined text-5xl text-red-400">error</span>
               </div>
               <div className="space-y-3 max-w-2xl mx-auto">
                 <h3 className="text-3xl font-extrabold tracking-tight">Strategic Gap Identified</h3>
                 <p className="text-white/50 text-lg font-medium leading-relaxed">
                   Your current profile does not meet the minimum threshold for this role.
                 </p>
               </div>

               <div className="p-6 bg-white/[0.03] rounded-xl border border-white/5 text-left max-w-3xl mx-auto mt-8 relative">
                 <div className="absolute top-0 left-8 transform -translate-y-1/2 px-3 py-0.5 bg-red-500 text-white text-[9px] font-bold uppercase tracking-widest rounded-full">Verdict</div>
                 <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3 mt-2">
                   <span className="material-symbols-outlined text-red-400 text-xl">gavel</span>
                   <h4 className="text-xs font-bold uppercase tracking-widest text-white/50">Professional Assessment</h4>
                 </div>
                 <p className="text-lg font-medium leading-relaxed text-white/70 italic">
                   "{data.honest_advice || 'Consider pivoting your application strategy or upskilling to meet requirements.'}"
                 </p>
               </div>

               <div className="flex flex-col items-center gap-4 mt-8 pt-8 border-t border-white/5">
                 <p className="text-xs font-bold text-white/30 uppercase tracking-widest">Missing Key Requirements</p>
                 <div className="flex flex-wrap gap-2 justify-center">
                   {data.missing_keywords.slice(0, 5).map((kw, i) => (
                     <span key={i} className="px-4 py-2 bg-red-500/10 rounded-lg text-sm font-bold text-red-300 border border-red-500/15">{kw}</span>
                   ))}
                 </div>
               </div>
            </div>
          )}

          {/* Mobile Download Button */}
          <div className="md:hidden py-8">
            <PDFDownloadLink
              document={
                <CVDocument
                  cvFacts={data.cv_facts}
                  improvedBullets={data.improved_bullet_points}
                  tailoredSummary={data.tailored_summary}
                  targetRole={targetRole}
                />
              }
              fileName={data.cv_facts.contact.name ? `${data.cv_facts.contact.name.replace(/\s+/g, '-').toLowerCase()}-optimized-cv.pdf` : 'optimized-cv.pdf'}
              className="btn-primary w-full flex justify-center items-center gap-3 py-4 text-base"
            >
              {({ loading }) => (
                <>
                  <span className={`material-symbols-outlined text-xl ${loading ? 'animate-spin' : ''}`}>
                    {loading ? 'sync' : 'download'}
                  </span>
                  {loading ? 'Building PDF...' : `Download ${data.cv_facts.contact.name || 'CV'}`}
                </>
              )}
            </PDFDownloadLink>
            <p className="text-center text-[11px] text-white/25 font-medium mt-3 flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-sm text-white/20">laptop_mac</span>
              Open on desktop to edit your CV inline before downloading
            </p>
          </div>
        </div>
      )}

      {activeTab === 'preview' && (
        <div className="animate-slide-right">
          {/* CV Preview stays light — it's a paper document */}
          <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
            <CVPreview
              cvFacts={data.cv_facts}
              improvedBullets={data.improved_bullet_points}
              tailoredSummary={data.tailored_summary}
              targetRole={targetRole}
              seniorityLevel={data.strategy?.seniority_level}
            />
          </div>
        </div>
      )}

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
};

export default AnalysisResult;
