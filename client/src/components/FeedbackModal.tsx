import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useUsageLimit } from '../hooks/useUsageLimit';
import { getReferralLink } from '../utils/referral';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const FeedbackModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [feedback, setFeedback] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const { unlockWithFeedback, unlockedByFeedback } = useUsageLimit();

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (feedback.trim()) {
      unlockWithFeedback(feedback);
      setSubmitted(true);
      // Wait a bit to show the "Thank you" then switch to referral nudge
      setTimeout(() => {
        // The modal stays open, but since unlockedByFeedback will be true,
        // it will render the referral nudge on next render if the parent updates.
        // Or we can just let it show the "Thank you" for 3 seconds then close.
        // Actually, let's make it stay open and show referral.
      }, 3000);
    }
  };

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

  // State 2: Already unlocked — show referral nudge
  const renderReferralNudge = () => (
    <div className="text-center py-6 space-y-6">
      <div className="w-14 h-14 bg-accent-500/10 rounded-2xl flex items-center justify-center mx-auto border border-accent-500/20">
        <span className="material-symbols-outlined text-accent-500 text-3xl">group_add</span>
      </div>
      <div className="space-y-2">
        <h3 className="text-xl font-bold text-white tracking-tight">Enjoying NextRole NG?</h3>
        <p className="text-sm text-white/50 font-medium leading-relaxed max-w-xs mx-auto">
          Share it with someone who's job hunting right now. Every referral earns you extra credits.
        </p>
      </div>
      <button
        onClick={handleCopyReferral}
        className={`w-full py-3.5 px-6 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98] ${
          copied 
            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' 
            : 'bg-accent-500 hover:bg-accent-400 text-white shadow-lg shadow-accent-500/20'
        }`}
      >
        <span className="material-symbols-outlined text-base">{copied ? 'check' : 'content_copy'}</span>
        {copied ? 'Link Copied!' : 'Copy Referral Link'}
      </button>
      <button 
        type="button" 
        onClick={onClose}
        className="text-xs font-bold text-white/30 hover:text-white/50 transition-colors uppercase tracking-widest"
      >
        Close
      </button>
    </div>
  );

  // State 1: Not yet unlocked — show feedback form
  const renderFeedbackForm = () => (
    <>
      {submitted ? (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-accent-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-500/20">
            <span className="material-symbols-outlined text-accent-500 text-3xl">favorite</span>
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Thank you!</h3>
          <p className="text-sm text-white/50">We've unlocked an extra credit for you.</p>
        </div>
      ) : (
        <>
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
              <span className="material-symbols-outlined text-white/60 text-2xl">rate_review</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-2">How was your experience?</h3>
            <p className="text-sm text-white/50">
              Your feedback helps us improve. Leave a quick review to get <span className="text-accent-500 font-bold">+1 extra free CV analysis</span> right now!
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <textarea
              className="input-field min-h-[100px] text-sm resize-none"
              placeholder="What did you like? What could be better?"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              required
            />
            
            <div className="flex flex-col gap-3 mt-6">
              <button 
                type="submit" 
                className="btn-primary py-3 flex items-center justify-center gap-2"
                disabled={!feedback.trim()}
              >
                Submit & Claim Extra Credit
                <span className="material-symbols-outlined text-sm">redeem</span>
              </button>
              <button 
                type="button" 
                onClick={onClose}
                className="btn-secondary py-3 text-sm text-white/40 hover:text-white/60"
              >
                Skip for now
              </button>
              
              <div className="pt-4 border-t border-white/5 mt-2">
                <p className="text-[10px] text-white/20 uppercase tracking-widest font-bold text-center mb-3">Or earn even more</p>
                <button 
                  type="button"
                  onClick={handleCopyReferral}
                  className="w-full py-2 px-4 rounded-lg border border-accent-500/30 bg-accent-500/5 text-accent-400 text-xs font-bold hover:bg-accent-500/10 transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-sm">{copied ? 'check' : 'group_add'}</span>
                  {copied ? 'Referral Link Copied!' : 'Refer a friend (+2 Credits)'}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-charcoal-900/90 backdrop-blur-md animate-fade-in">
      <div className="bg-[#1A1D24] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl relative animate-scale-in">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors z-10"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
        
        <div className="p-6 md:p-8">
          {unlockedByFeedback ? renderReferralNudge() : renderFeedbackForm()}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default FeedbackModal;
