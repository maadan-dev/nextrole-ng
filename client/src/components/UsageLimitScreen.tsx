import React, { useState, useEffect } from 'react';

interface UsageLimitScreenProps {
  unlockWithFeedback: (text: string) => void;
}

export default function UsageLimitScreen({ unlockWithFeedback }: UsageLimitScreenProps) {
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Load the Tally embed script dynamically
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://tally.so/widgets/embed.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handleFeedbackSubmit = () => {
    if (!feedback.trim()) {
      setError('Please write something before submitting');
      return;
    }
    console.log('User Feedback:', feedback);
    unlockWithFeedback(feedback);
  };

  return (
    <div className="animate-fade-up w-full max-w-5xl mx-auto flex flex-col items-center">
      <div className="w-full space-y-12">
        <div className="text-center mb-6">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4 text-white">You've used your 2 free CV optimizations</h2>
          <p className="text-white/60 text-lg font-medium max-w-2xl mx-auto">
            NextRole NG is free while we're in early access. To keep going, pick one of the options below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 - WhatsApp (Primary CTA) */}
          <div className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 p-6 md:p-8 flex flex-col shadow-[0_0_20px_rgba(16,185,129,0.15)] relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/20 rounded-full blur-3xl -mr-10 -mt-10 transition-transform group-hover:scale-110"></div>
            <div className="relative z-10 flex-grow">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                  <span className="material-symbols-outlined text-emerald-400">chat</span>
                </div>
                <h3 className="text-xl font-bold text-white tracking-tight">Get more access</h3>
              </div>
              <p className="text-white/70 text-sm mb-6 leading-relaxed">
                Send us a WhatsApp message and we'll unlock more optimizations for you manually.
              </p>
            </div>
            <a 
              href="https://wa.me/2347067801635?text=Hi%2C%20I%20used%20NextRole%20NG%20and%20want%20more%20CV%20optimizations"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl font-bold text-sm transition-all text-center flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 active:scale-[0.98] relative z-10"
            >
              Message on WhatsApp
              <span className="material-symbols-outlined text-base">open_in_new</span>
            </a>
          </div>

          {/* Card 2 - Feedback */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 md:p-8 flex flex-col transition-colors hover:border-white/20 hover:bg-white/[0.07]">
            <div className="flex-grow">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-accent-500/10 flex items-center justify-center border border-accent-500/20">
                  <span className="material-symbols-outlined text-accent-500">rate_review</span>
                </div>
                <h3 className="text-xl font-bold text-white tracking-tight">Give feedback, get 1 more use</h3>
              </div>
              <p className="text-white/70 text-sm mb-4 leading-relaxed">
                Tell us what worked or what didn't. Honest feedback unlocks one more optimization.
              </p>
              <textarea
                className={`w-full bg-charcoal-900/50 border ${error ? 'border-red-500/50' : 'border-white/10'} text-sm rounded-xl p-3 text-white placeholder:text-white/30 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500 transition-all resize-none font-medium mb-1`}
                rows={4}
                placeholder="What did you think of your results? What could be better?"
                value={feedback}
                onChange={(e) => { setFeedback(e.target.value); setError(''); }}
              />
              {error && <p className="text-red-400 text-xs font-semibold mb-2 animate-fade-up">{error}</p>}
            </div>
            <button 
              onClick={handleFeedbackSubmit}
              className="mt-auto w-full py-3.5 px-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-sm transition-all text-center border border-white/5 active:scale-[0.98]"
            >
              Submit Feedback & Unlock
            </button>
          </div>

          {/* Card 3 - Waitlist */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 md:p-8 flex flex-col transition-colors hover:border-white/20 hover:bg-white/[0.07]">
            <div className="flex-grow">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                  <span className="material-symbols-outlined text-purple-400">group_add</span>
                </div>
                <h3 className="text-xl font-bold text-white tracking-tight">Join the waitlist</h3>
              </div>
              <p className="text-white/70 text-sm mb-4 leading-relaxed">
                Get notified when we launch paid plans with unlimited access.
              </p>
              <div className="w-full bg-transparent rounded-xl overflow-hidden min-h-[200px]">
                <iframe 
                  data-tally-src="https://tally.so/embed/me8K5P?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1" 
                  loading="lazy" 
                  width="100%" 
                  height="200" 
                  title="NextRole Waitlist"
                  className="w-full border-none"
                ></iframe>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
