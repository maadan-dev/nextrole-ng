import { useState, lazy, Suspense } from 'react';
import { PDFDownloadLink } from '@react-pdf/renderer';
import CVDocument from './CVDocument';
import FeedbackModal from './FeedbackModal';
import DashHeader from './dashboard/DashHeader';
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

const TABS: { key: DashTab; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'Overview', icon: 'dashboard' },
  { key: 'bullets', label: 'Bullets', icon: 'edit_note' },
  { key: 'risk', label: 'Risk Analysis', icon: 'warning' },
  { key: 'cv', label: 'CV Preview', icon: 'description' },
  { key: 'apply', label: 'Apply Ready', icon: 'checklist' },
];

const getScoreLabel = (score: number) => {
  if (score >= 80) return { text: 'Strong Fit', color: 'text-emerald-400' };
  if (score >= 60) return { text: 'Good Match', color: 'text-accent-500' };
  if (score >= 45) return { text: 'Moderate', color: 'text-amber-400' };
  return { text: 'Needs Work', color: 'text-red-400' };
};

const AnalysisResult = ({ data, targetRole, onStartNew }: { data: AnalysisResponse; targetRole: string; onStartNew?: () => void }) => {
  const [activeTab, setActiveTab] = useState<DashTab>('overview');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [hasTriggeredFeedback, setHasTriggeredFeedback] = useState(false);
  const scoreLabel = getScoreLabel(data.match_score);

  const [shareId, setShareId] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  // UI-1: Feedback modal is now triggered by Apply Ready tab, not a timer
  // UI-2: Share link is generated lazily on first share/copy click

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
          alignment: data.strategy?.alignment || 'Moderate',
          ats_score: data.ats_readability_score,
          keywords_matched: data.matched_keywords?.length || 0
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
    const id = shareId;
    if (id) {
      const url = `${window.location.origin}/share/${id}`;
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
      } catch (err) { console.error('Failed to copy', err); }
    } else {
      handleShare().then(newId => {
        if (newId) {
          try {
            navigator.clipboard.writeText(`${window.location.origin}/share/${newId}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch (e) { }
        }
      });
    }
  };

  const shareToWhatsApp = () => {
    const executeShare = (id: string) => {
      const url = `${window.location.origin}/share/${id}`;
      const score = data.match_score;
      const role = targetRole || data.cv_facts.contact.title || 'Professional Role';
      const text = `I scored ${score}% for ${role} on NextRole NG 🚀 Check yours:`;
      if (navigator.share) {
        navigator.share({ title: 'NextRole NG Score', text, url }).catch(() => { });
        return;
      }
      const waUrl = `https://wa.me/?text=${encodeURIComponent(text + " " + url)}`;
      if (/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
        window.location.href = waUrl;
      } else {
        window.open(waUrl, '_blank');
      }
    };
    if (shareId) { executeShare(shareId); }
    else { handleShare().then(newId => { if (newId) executeShare(newId); }); }
  };

  const [referralCopied, setReferralCopied] = useState(false);

  const handleCopyReferral = () => {
    const link = getReferralLink();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(link);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = link;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setReferralCopied(true);
      setTimeout(() => setReferralCopied(false), 2500);
    } catch (err) { console.error('Failed to copy referral link', err); }
  };

  return (
    <div className="space-y-5 text-left animate-fade-up">
      {/* Degraded Banner */}
      {data.degraded && (
        <div className="minimal-card p-4 border-amber-500/30 bg-amber-500/[0.06] flex items-start gap-3">
          <Icon name="warning" className="text-amber-400 text-xl flex-shrink-0" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-amber-300 mb-1">⚠️ Partial Analysis</h4>
            <p className="text-xs text-white/40 font-medium">We extracted your CV but couldn't complete the full optimization. Try again for complete results.</p>
          </div>
          {onStartNew && (
            <button onClick={onStartNew} className="flex items-center gap-1.5 px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-xl font-bold text-xs border border-amber-500/20 flex-shrink-0">
              <Icon name="refresh" className="text-sm" /> Retry
            </button>
          )}
        </div>
      )}

      {/* Dashboard Header */}
      <DashHeader
        data={data}
        targetRole={targetRole}
        onShare={shareToWhatsApp}
        onCopy={copyShareLink}
        onStartNew={onStartNew}
        shareId={shareId}
        sharing={sharing}
        copied={copied}
      />

      {/* Referral/Growth Banner */}
      <div className="bg-gradient-to-r from-accent-600/20 to-emerald-600/20 border border-accent-500/30 rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg shadow-accent-500/5 transition-all">
        <div className="flex items-center gap-4 text-center md:text-left">
          <div className="w-12 h-12 bg-accent-500/20 rounded-xl flex items-center justify-center flex-shrink-0 border border-accent-500/30">
            <Icon name="card_giftcard" className="text-accent-400 text-2xl" />
          </div>
          <div>
            <h4 className="text-sm md:text-base font-bold text-white tracking-tight">Get 2 More Free Analyses!</h4>
            <p className="text-[11px] md:text-xs text-white/50 font-medium leading-relaxed">Refer a friend to NextRole NG and you both get extra credits automatically.</p>
          </div>
        </div>
        <button 
          onClick={handleCopyReferral}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black transition-all active:scale-[0.98] whitespace-nowrap shadow-xl ${
            referralCopied 
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' 
              : 'bg-accent-500 hover:bg-accent-400 text-white shadow-accent-500/20'
          }`}
        >
          <Icon name={referralCopied ? 'check' : 'content_copy'} className="text-sm font-bold" />
          {referralCopied ? 'Link Copied!' : 'Copy Referral Link'}
        </button>
      </div>

      {/* Save Results Prompt */}
      <SaveResultsPrompt
        analysisData={data}
        role={data.strategy?.target_positioning || ''}
        score={data.match_score}
      />

      {/* Tab Navigation — scrollable pill bar on mobile */}
      <div className="relative">
        <div className="dash-tabs">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
              }}
              className={`dash-tab ${activeTab === tab.key ? 'dash-tab-active' : ''}`}
            >
              <Icon name={tab.icon} className="text-sm" />
              {tab.label}
            </button>
          ))}
        </div>
        {/* UI-6: Scroll indicator for mobile (replaces gradient mask) */}
        <div className="absolute right-0 top-0 bottom-0 w-8 flex items-center justify-center pointer-events-none md:hidden">
          <Icon name="chevron_right" className="text-white/20 text-sm animate-pulse" />
        </div>
      </div>

      {/* Tab Content */}
      <div className="animate-slide-down" key={activeTab}>
        {activeTab === 'overview' && <OverviewTab data={data} onNavigateToCV={() => setActiveTab('cv')} />}
        {activeTab === 'bullets' && <BulletsTab data={data} />}
        {activeTab === 'risk' && <RiskTab data={data} />}
        {activeTab === 'cv' && (
          <div className="space-y-4 animate-fade-up">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-widest text-white/40">ATS-Formatted CV</h3>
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
                fileName={`${data.cv_facts.contact.name?.replace(/\s+/g, '_') || 'NextRole'}_Optimized_CV.pdf`}
              >
                {({ loading: pdfLoading }) => (
                  <button disabled={pdfLoading}
                    className="flex items-center gap-1.5 px-4 py-2 bg-accent-500 hover:bg-accent-400 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50">
                    <Icon name={pdfLoading ? 'hourglass_empty' : 'download'} className="text-sm" />
                    {pdfLoading ? 'Building...' : 'Download PDF'}
                  </button>
                )}
              </PDFDownloadLink>
            </div>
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
        {activeTab === 'apply' && <ApplyTab onRequestFeedback={() => {
          if (!hasTriggeredFeedback) {
            setFeedbackOpen(true);
            setHasTriggeredFeedback(true);
          }
        }} />}
      </div>

      {/* Feedback Modal */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
};

export default AnalysisResult;
