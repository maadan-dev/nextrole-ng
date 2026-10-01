import { useState, lazy, Suspense, useMemo } from 'react';
import { PDFDownloadLink } from '@react-pdf/renderer';
import CVDocument from './CVDocument';
import FeedbackModal from './FeedbackModal';
import OverviewTab from './dashboard/OverviewTab';
import BulletsTab from './dashboard/BulletsTab';
import RiskTab from './dashboard/RiskTab';
import ApplyTab from './dashboard/ApplyTab';
import Icon, { type IconName } from '../components/Icon';
import { getReferralLink } from '../utils/referral';
import SaveResultsPrompt from './SaveResultsPrompt';

const CVPreview = lazy(() => import('./CVPreview'));

// ═══ TYPE EXPORTS ═══
export interface CVContact { name: string; title: string; location: string; phone: string; email: string; portfolio: string; linkedin: string; }
export interface CVRole { title: string; company: string; duration: string; original_bullets: string[]; }
export interface Education { institution: string; degree: string; start_date: string; end_date: string; grade: string; coursework: string[]; }
export interface Project { name: string; description: string; tech_stack: string[]; link: string; }
export interface CVFacts { contact: CVContact; roles: CVRole[]; achievements: string[]; tools: string[]; numbers: (string | number)[]; education: Education[]; certifications: string[]; projects: Project[]; }
export interface ImprovedBullet { role: string; bullet: string; role_index: number; }
export interface Strategy { target_positioning: string; narrative_angle: string; seniority_level: string; market_tier: string; key_strengths: string[]; weak_areas: string[]; risk_flags: { issue: string; severity: string }[]; repositioning_strategy: string; bullet_focus: string; ats_strategy: string; confidence_score: number; alignment: string; recommended_action: string; role_omissions?: { role: string; reason: string }[]; }
export interface AnalysisResponse { is_cv: boolean; degraded: boolean; match_score: number; ats_readability_score: number; matched_keywords: string[]; missing_keywords: string[]; candidate_status?: string; strategy?: Strategy; tailored_summary: string; honest_advice: string; improved_bullet_points: ImprovedBullet[]; cv_facts: CVFacts; }

type DashTab = 'overview' | 'bullets' | 'risk' | 'cv' | 'apply';

const TABS: { key: DashTab; label: string; icon: IconName; desc: string }[] = [
  { key: 'overview', label: 'Overview', icon: 'dashboard', desc: 'Strategy & Diagnostics' },
  { key: 'bullets', label: 'Bullets', icon: 'edit_note', desc: 'Impact-focused rewrites' },
  { key: 'risk', label: 'Risk Analysis', icon: 'warning', desc: 'Gaps & flags detected' },
  { key: 'cv', label: 'CV Preview', icon: 'description', desc: 'ATS-ready document' },
  { key: 'apply', label: 'Apply Ready', icon: 'checklist', desc: 'Pre-flight checklist' },
];

const getScoreColor = (score: number) => {
  if (score >= 70) return 'text-emerald-400';
  if (score >= 45) return 'text-accent-400';
  return 'text-red-400';
};

const getStatusLabel = (score: number) => {
  if (score >= 80) return 'Strong Fit';
  if (score >= 60) return 'Good Match';
  if (score >= 45) return 'Moderate Fit';
  return 'Needs Work';
};

const AnalysisResult = ({ data, targetRole, onStartNew }: { data: AnalysisResponse; targetRole: string; onStartNew?: () => void }) => {
  const [activeTab, setActiveTab] = useState<DashTab>('overview');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [hasTriggeredFeedback, setHasTriggeredFeedback] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [shareId, setShareId] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  const scoreColor = useMemo(() => getScoreColor(data.match_score), [data.match_score]);
  const status = data.candidate_status || getStatusLabel(data.match_score);
  const kwTotal = (data.matched_keywords?.length || 0) + (data.missing_keywords?.length || 0);
  const kwPct = kwTotal > 0 ? Math.round((data.matched_keywords.length / kwTotal) * 100) : 0;

  const handleShare = async () => {
    if (shareId) return shareId;
    setSharing(true);
    try {
      const response = await fetch(`${apiBaseUrl}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: data.match_score,
          role: targetRole || data.cv_facts?.contact?.title || 'Professional Role',
          status: data.candidate_status || status,
          alignment: data.strategy?.alignment || 'Moderate',
          ats_score: data.ats_readability_score,
          keywords_matched: data.matched_keywords?.length || 0,
        }),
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
    const id = shareId;
    if (id) {
      const url = `${window.location.origin}/share/${id}`;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(url);
        } else {
          const textArea = document.createElement('textarea');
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
      handleShare().then(newId => {
        if (newId) {
          try {
            navigator.clipboard.writeText(`${window.location.origin}/share/${newId}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch (e) {}
        }
      });
    }
  };

  const shareToWhatsApp = () => {
    const executeShare = (id: string) => {
      const url = `${window.location.origin}/share/${id}`;
      const score = data.match_score;
      const role = targetRole || data.cv_facts?.contact?.title || 'Professional Role';
      const text = `I scored ${score}% for ${role} on NextRole NG 🚀 Check yours:`;
      if (navigator.share) {
        navigator.share({ title: 'NextRole NG Score', text, url }).catch(() => {});
        return;
      }
      const waUrl = `https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`;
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

  const handleCopyReferral = () => {
    const link = getReferralLink();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(link);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = link;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setReferralCopied(true);
      setTimeout(() => setReferralCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy referral link', err);
    }
  };

  const activeTabMeta = TABS.find(t => t.key === activeTab) || TABS[0];

  return (
    <div className="w-full text-left animate-fade-up">
      {/* Degraded Notice Banner (if applicable) */}
      {data.degraded && (
        <div className="mb-6 minimal-card p-4 border-amber-500/30 bg-amber-500/[0.06] flex items-start gap-3">
          <Icon name="warning" className="text-amber-400 text-xl flex-shrink-0" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-amber-300 mb-0.5">⚠️ Partial Analysis</h4>
            <p className="text-xs text-white/50 font-medium">We extracted your CV facts but the full role generation had a hiccup. You can retry anytime.</p>
          </div>
          {onStartNew && (
            <button onClick={onStartNew} className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg font-bold text-xs border border-amber-500/20 flex-shrink-0">
              <Icon name="refresh" className="text-xs" /> Retry
            </button>
          )}
        </div>
      )}

      {/* Main Dashboard Layout */}
      <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
        
        {/* ═══ LEFT SIDEBAR ═══ */}
        <aside className="w-full lg:w-72 lg:shrink-0 space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          
          {/* Score Snapshot Card */}
          <div className="minimal-card p-4 border-white/10 bg-charcoal-800/80 backdrop-blur-xl relative overflow-hidden shadow-2xl">
            <div className="flex items-center gap-3.5">
              {/* Circular Gauge */}
              <div className="relative flex items-center justify-center shrink-0">
                <svg className="w-14 h-14 transform -rotate-90" viewBox="0 0 96 96">
                  <circle className="text-white/5" strokeWidth="8" stroke="currentColor" fill="transparent" r="40" cx="48" cy="48" />
                  <circle
                    className={`transition-all duration-1000 ease-out ${data.match_score >= 70 ? 'text-emerald-500' : 'text-accent-500'}`}
                    strokeWidth="8"
                    strokeDasharray={251}
                    strokeDashoffset={251 - (data.match_score / 100) * 251}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="48"
                    cy="48"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className={`text-base font-black leading-none ${scoreColor}`}>{data.match_score}%</span>
                </div>
              </div>

              {/* Status info */}
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-black uppercase tracking-wider ${scoreColor}`}>{status}</p>
                <p className="text-xs font-semibold text-white/80 truncate mt-0.5" title={targetRole || 'Target Role'}>
                  {targetRole || 'Role Fit'}
                </p>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/60 font-bold uppercase tracking-wider">
                    {data.strategy?.alignment || 'Fit'}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/60 font-bold uppercase tracking-wider">
                    {data.strategy?.market_tier?.replace('_', ' ') || 'Tier 2'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/5">
              <div className="px-2 py-1 rounded-lg bg-white/[0.03] border border-white/5">
                <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">ATS Score</p>
                <p className="text-xs font-black text-white/80 mt-0.5">{data.ats_readability_score}%</p>
              </div>
              <div className="px-2 py-1 rounded-lg bg-white/[0.03] border border-white/5">
                <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Keywords</p>
                <p className="text-xs font-black text-white/80 mt-0.5">
                  {data.matched_keywords?.length || 0}/{kwTotal} <span className="text-[10px] text-accent-400 font-semibold">({kwPct}%)</span>
                </p>
              </div>
            </div>
          </div>

          {/* Navigation Links (Vertical Rail) */}
          <nav className="minimal-card p-1.5 border-white/10 bg-charcoal-800/60 space-y-0.5">
            {TABS.map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all text-left group ${
                    isActive
                      ? 'bg-accent-500/15 text-accent-300 border border-accent-500/40 shadow-lg shadow-accent-500/10 font-extrabold'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.08] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      name={tab.icon}
                      className={`text-sm transition-colors ${isActive ? 'text-accent-400' : 'text-slate-400 group-hover:text-white'}`}
                    />
                    <div>
                      <p className="leading-tight">{tab.label}</p>
                      <p className={`text-[10px] font-medium hidden lg:block leading-none mt-0.5 ${isActive ? 'text-accent-400/80' : 'text-slate-500 group-hover:text-slate-400'}`}>{tab.desc}</p>
                    </div>
                  </div>
                  {tab.key === 'cv' && (
                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-md">
                      PDF
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Utilities / Actions */}
          <div className="space-y-2 pt-0.5">
            {/* Referral Compact Pill Card */}
            <div className="minimal-card p-2.5 border-accent-500/20 bg-accent-500/[0.04] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-accent-500/20 flex items-center justify-center shrink-0">
                  <Icon name="card_giftcard" className="text-accent-400 text-xs" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-white leading-tight">Get 2 Free Credits</p>
                  <p className="text-[9px] text-white/40 truncate">Refer a colleague</p>
                </div>
              </div>
              <button
                onClick={handleCopyReferral}
                className="py-1 px-2.5 bg-accent-500 hover:bg-accent-400 text-white rounded-lg text-[10px] font-black shrink-0 flex items-center gap-1 transition-all active:scale-95 shadow-sm shadow-accent-500/20"
              >
                <Icon name={referralCopied ? 'check' : 'content_copy'} className="text-[10px]" />
                {referralCopied ? 'Copied' : 'Share'}
              </button>
            </div>

            {/* Quick Actions Row */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={shareToWhatsApp}
                disabled={sharing}
                title="Share to WhatsApp"
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-bold transition-all active:scale-[0.98]"
              >
                <Icon name="chat" className="text-xs" />
                <span>WhatsApp</span>
              </button>
              <button
                onClick={copyShareLink}
                disabled={sharing}
                title="Copy share link"
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-lg text-[10px] font-bold transition-all active:scale-[0.98]"
              >
                <Icon name={copied ? 'check' : 'link'} className="text-xs" />
                <span>{copied ? 'Copied' : 'Share'}</span>
              </button>
              <button
                onClick={() => setShowSaveModal(!showSaveModal)}
                title="Save results to email"
                className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all active:scale-[0.98] ${
                  showSaveModal
                    ? 'bg-accent-500/20 text-accent-300 border border-accent-500/40'
                    : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Icon name="download" className="text-xs" />
                <span>Save</span>
              </button>
            </div>

            {showSaveModal && (
              <div className="pt-2 animate-fade-up">
                <SaveResultsPrompt
                  analysisData={data}
                  role={data.strategy?.target_positioning || ''}
                  score={data.match_score}
                />
              </div>
            )}
          </div>
        </aside>

        {/* ═══ MAIN WORKSPACE CANVAS ═══ */}
        <main className="flex-1 min-w-0 w-full space-y-4">
          
          {/* Workspace Top Bar Header */}
          <div className="minimal-card px-5 py-4 border-white/10 bg-charcoal-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base md:text-lg font-bold text-white tracking-tight">
                  {activeTabMeta.label}
                </h2>
                <span className="text-white/20">•</span>
                <p className="text-xs font-medium text-white/50">
                  {data.cv_facts?.contact?.name || 'Your Profile'}
                </p>
              </div>
              <p className="text-xs text-white/40 mt-0.5">{activeTabMeta.desc}</p>
            </div>

            {/* Contextual Action Buttons in Top Bar */}
            <div className="flex items-center gap-2.5">
              {activeTab === 'cv' && (
                <PDFDownloadLink
                  document={
                    <CVDocument
                      cvFacts={data.cv_facts}
                      improvedBullets={data.improved_bullet_points}
                      tailoredSummary={data.tailored_summary}
                      targetRole={targetRole}
                      seniorityLevel={data.strategy?.seniority_level}
                    />
                  }
                  fileName={`${data.cv_facts?.contact?.name?.replace(/\s+/g, '_') || 'NextRole'}_Optimized_CV.pdf`}
                >
                  {({ loading: pdfLoading }) => (
                    <button
                      disabled={pdfLoading}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.98] disabled:opacity-50"
                    >
                      <Icon name={pdfLoading ? 'hourglass_empty' : 'download'} className="text-xs font-bold" />
                      {pdfLoading ? 'Building PDF...' : 'Download PDF'}
                    </button>
                  )}
                </PDFDownloadLink>
              )}

              {onStartNew && (
                <button
                  onClick={onStartNew}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white rounded-xl text-xs font-bold transition-all active:scale-[0.98]"
                >
                  <Icon name="add" className="text-xs" />
                  <span>New CV</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Tab View Body */}
          <div className="animate-slide-down" key={activeTab}>
            {activeTab === 'overview' && (
              <OverviewTab data={data} onNavigateToCV={() => setActiveTab('cv')} />
            )}
            {activeTab === 'bullets' && <BulletsTab data={data} />}
            {activeTab === 'risk' && <RiskTab data={data} />}
            {activeTab === 'cv' && (
              <div className="space-y-4 animate-fade-up">
                <Suspense fallback={<div className="minimal-card p-12 text-center shimmer h-[600px]" />}>
                  <CVPreview
                    cvFacts={data.cv_facts}
                    improvedBullets={data.improved_bullet_points}
                    tailoredSummary={data.tailored_summary}
                    targetRole={targetRole}
                    seniorityLevel={data.strategy?.seniority_level}
                  />
                </Suspense>
              </div>
            )}
            {activeTab === 'apply' && (
              <ApplyTab
                onRequestFeedback={() => {
                  if (!hasTriggeredFeedback) {
                    setFeedbackOpen(true);
                    setHasTriggeredFeedback(true);
                  }
                }}
              />
            )}
          </div>
        </main>
      </div>

      {/* Feedback Modal */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
};

export default AnalysisResult;
