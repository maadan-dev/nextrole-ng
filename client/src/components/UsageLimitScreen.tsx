import { useState } from 'react';
import FeedbackModal from './FeedbackModal';
import { getReferralLink } from '../utils/referral';

interface UsageLimitScreenProps {
  userId: string | null;
  usageLimit: number;
  unlockWithFeedback: (text: string) => void;
  unlockedByFeedback: boolean;
}

export default function UsageLimitScreen({ userId, usageLimit, unlockedByFeedback }: UsageLimitScreenProps) {
  const [copied, setCopied] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);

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
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy referral link', err);
    }
  };

  const handleCopyId = () => {
    if (userId) {
      navigator.clipboard.writeText(userId);
    }
  };

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  const handleNotifySubmit = async () => {
    if (notifyEmail.trim() && notifyEmail.includes('@')) {
      try {
        await fetch(`${apiBaseUrl}/waitlist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: notifyEmail.trim(), source: 'limit_screen' })
        });
      } catch (err) {
        console.error('Waitlist submit failed:', err);
      }
      setNotifySubmitted(true);
    }
  };

  return (
    <div className="animate-fade-up w-full max-w-4xl mx-auto py-8">
      {/* ─── HEADER ─── */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">Limit Reached</span>
        </div>
        <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-4 text-white">
          You've used your <span className="text-accent-500">{usageLimit} free</span> credits
        </h2>
        <p className="text-white/40 text-lg font-medium max-w-2xl mx-auto leading-relaxed">
          Here's how to keep going — pick the fastest option for you.
        </p>
      </div>

      <div className="space-y-6">
        {/* ─── 1. FASTEST: Share with a friend ─── */}
        <div className="minimal-card p-6 md:p-10 border-accent-500/20 bg-accent-500/[0.02] relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-accent-500/5 rounded-full blur-3xl -mr-32 -mt-32 transition-transform group-hover:scale-110"></div>
          
          <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center">
            <div className="flex-1 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex px-2 py-0.5 bg-accent-500/20 rounded text-[9px] font-black uppercase tracking-widest text-accent-500">Fastest</div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-accent-500/10 flex items-center justify-center border border-accent-500/20 text-accent-500 flex-shrink-0">
                  <span className="material-symbols-outlined text-2xl">group_add</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Share with a friend</h3>
                  <p className="text-white/40 text-sm font-medium">Earn 2 credits for every friend who tries NextRole NG.</p>
                </div>
              </div>
            </div>

            <div className="w-full md:w-auto">
              <button
                onClick={handleCopyReferral}
                className={`w-full md:w-auto py-4 px-8 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98] ${
                  copied 
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' 
                    : 'bg-accent-500 hover:bg-accent-400 text-white shadow-lg shadow-accent-500/20'
                }`}
              >
                <span className="material-symbols-outlined text-base">{copied ? 'check' : 'content_copy'}</span>
                {copied ? 'Copied!' : 'Copy Referral Link'}
              </button>
            </div>
          </div>
        </div>

        {/* ─── 2. EARN IT: Rate your experience ─── */}
        {!unlockedByFeedback && (
          <div className="minimal-card p-6 md:p-8 hover:border-accent-500/20 transition-all group">
            <div className="flex flex-col md:flex-row gap-6 items-center">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <div className="inline-flex px-2 py-0.5 bg-white/5 rounded text-[9px] font-black uppercase tracking-widest text-white/40">Earn It</div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 text-white/60 flex-shrink-0 group-hover:text-accent-500 group-hover:border-accent-500/20 transition-colors">
                    <span className="material-symbols-outlined text-2xl">rate_review</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white tracking-tight">Rate your experience</h3>
                    <p className="text-white/40 text-sm font-medium">Honest feedback earns you <span className="text-accent-500 font-bold">+1 credit</span> instantly.</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setFeedbackOpen(true)}
                className="w-full md:w-auto py-3.5 px-8 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold text-sm transition-all border border-white/10 hover:border-accent-500/20 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                Give Feedback
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </button>
            </div>
          </div>
        )}

        {/* ─── 3. GET MORE: Paid plans ─── */}
        <div className="minimal-card p-6 md:p-8 hover:border-purple-500/20 transition-all">
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3 mb-1">
              <div className="inline-flex px-2 py-0.5 bg-purple-500/10 rounded text-[9px] font-black uppercase tracking-widest text-purple-400">Get More</div>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20 text-purple-400 flex-shrink-0">
                <span className="material-symbols-outlined text-2xl">credit_card</span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">Buy credits</h3>
                <p className="text-white/40 text-sm font-medium">Paid plans with unlimited optimizations — coming soon.</p>
              </div>
            </div>
            
            {notifySubmitted ? (
              <div className="flex items-center gap-2 py-3 px-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <span className="material-symbols-outlined text-emerald-400 text-lg">check_circle</span>
                <span className="text-sm font-bold text-emerald-400">You're on the list! We'll notify you at launch.</span>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  className="flex-1 bg-charcoal-900/50 border border-white/10 text-sm rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:border-purple-500/50 focus:outline-none focus:ring-1 focus:ring-purple-500/30 transition-all font-medium"
                />
                <button
                  onClick={handleNotifySubmit}
                  disabled={!notifyEmail.trim() || !notifyEmail.includes('@')}
                  className={`py-3 px-6 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded-xl font-bold text-sm transition-all border border-purple-500/20 flex items-center justify-center gap-2 active:scale-[0.98] ${
                    (!notifyEmail.trim() || !notifyEmail.includes('@')) ? 'opacity-40 cursor-not-allowed' : ''
                  }`}
                >
                  Notify Me
                  <span className="material-symbols-outlined text-base">arrow_forward</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ─── 4. WhatsApp: Last resort ─── */}
        <div className="text-center pt-4">
          <a 
            href="https://wa.me/2347067801635?text=Hi%2C%20I%20used%20NextRole%20NG%20and%20want%20more%20CV%20optimizations"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-white/30 hover:text-emerald-400 transition-colors"
          >
            <span className="material-symbols-outlined text-base">chat</span>
            Or message us on WhatsApp for manual top-up
          </a>
        </div>
      </div>

      {/* ─── SUPPORT FOOTER ─── */}
      <div className="mt-16 pt-8 border-t border-white/5 flex flex-col items-center gap-4">
        <div className="flex flex-col items-center gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/20">Support Identification</p>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white/[0.03] rounded-lg border border-white/5 font-mono text-[10px] text-white/40">
            <span className="truncate max-w-[120px] md:max-w-none">{userId || 'Loading...'}</span>
            <button 
              onClick={handleCopyId}
              className="ml-2 flex items-center gap-1 transition-all hover:text-white"
            >
              <span className="material-symbols-outlined text-[14px]">content_copy</span>
              <span className="font-bold">Copy</span>
            </button>
          </div>
        </div>
        <p className="text-[10px] text-white/20 font-medium text-center max-w-xs leading-relaxed">
          Provide this ID when messaging on WhatsApp for manual account overrides.
        </p>
      </div>

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
