import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useUsageLimit } from '../hooks/useUsageLimit';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const FeedbackModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [feedback, setFeedback] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { unlockWithFeedback } = useUsageLimit();

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (feedback.trim()) {
      unlockWithFeedback(feedback);
      setSubmitted(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-charcoal-900/90 backdrop-blur-md animate-fade-in">
      <div className="bg-charcoal-800 border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl relative animate-scale-in">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
        
        <div className="p-6 md:p-8">
          {submitted ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-accent-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-500/20">
                <span className="material-symbols-outlined text-accent-500 text-3xl">favorite</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Thank you!</h3>
              <p className="text-sm text-white/50">We've unlocked extra usage credits for you.</p>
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
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default FeedbackModal;
