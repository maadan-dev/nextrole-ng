import { useState, useEffect } from 'react';

interface UsageLimitScreenProps {
  userId: string | null;
  usageLimit: number;
  unlockWithFeedback: (text: string) => void;
}

export default function UsageLimitScreen({ userId, usageLimit, unlockWithFeedback }: UsageLimitScreenProps) {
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

  const [copied, setCopied] = useState(false);

  const handleCopyId = () => {
    if (userId) {
      navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFeedbackSubmit = () => {
    if (!feedback.trim()) {
      setError('Please write something before submitting');
      return;
    }
    console.log('User Feedback:', feedback);
    unlockWithFeedback(feedback);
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
          You've used your <span className="text-accent-500">{usageLimit} free</span> optimizations
        </h2>
        <p className="text-white/40 text-lg font-medium max-w-2xl mx-auto leading-relaxed">
          NextRole is in early access. To keep going, help us improve or join our community.
        </p>
      </div>

      <div className="space-y-6">
        {/* ─── PRIMARY ACTION: FEEDBACK ─── */}
        <div className="minimal-card p-6 md:p-10 border-accent-500/20 bg-accent-500/[0.02] relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-accent-500/5 rounded-full blur-3xl -mr-32 -mt-32 transition-transform group-hover:scale-110"></div>
          
          <div className="relative z-10 flex flex-col md:flex-row gap-8 items-start">
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-accent-500/10 flex items-center justify-center border border-accent-500/20 text-accent-500">
                  <span className="material-symbols-outlined text-2xl">rate_review</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Give Feedback, Get 1 More Use</h3>
                  <p className="text-white/50 text-sm font-medium">Honest feedback helps us grow.</p>
                </div>
              </div>
              <p className="text-white/30 text-sm leading-relaxed max-w-md">
                Tell us what you liked or what sucked. Once you submit, we'll immediately unlock <span className="text-white font-bold">one additional optimization</span> for your account.
              </p>
            </div>

            <div className="w-full md:w-96 space-y-3">
              <textarea
                className={`w-full bg-charcoal-900/50 border ${error ? 'border-red-500/50' : 'border-white/10'} text-sm rounded-xl p-4 text-white placeholder:text-white/30 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500 transition-all resize-none font-medium h-32`}
                placeholder="What did you think of the results? Be honest!"
                value={feedback}
                onChange={(e) => { setFeedback(e.target.value); setError(''); }}
              />
              {error && <p className="text-red-400 text-xs font-semibold animate-fade-up">{error}</p>}
              <button 
                onClick={handleFeedbackSubmit}
                className="w-full py-4 px-6 bg-accent-500 hover:bg-accent-400 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-accent-500/20 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                Submit & Unlock Final Use
                <span className="material-symbols-outlined text-base">lock_open</span>
              </button>
            </div>
          </div>
        </div>

        {/* ─── SECONDARY ACTIONS GRID ─── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* WhatsApp Card */}
          <div className="minimal-card p-6 md:p-8 hover:border-emerald-500/30 transition-all group">
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-500 transition-transform group-hover:scale-110">
                  <span className="material-symbols-outlined text-2xl">chat</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Direct Access</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">WhatsApp Support</p>
                </div>
              </div>
              <p className="text-white/40 text-sm font-medium mb-8 flex-grow leading-relaxed">
                Need several more optimizations? Message me directly and I'll unlock them for you manually.
              </p>
              <a 
                href="https://wa.me/2347067801635?text=Hi%2C%20I%20used%20NextRole%20NG%20and%20want%20more%20CV%20optimizations"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 bg-white/5 hover:bg-emerald-500/10 text-white hover:text-emerald-400 rounded-xl font-bold text-sm transition-all text-center border border-white/10 hover:border-emerald-500/30 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                Message on WhatsApp
                <span className="material-symbols-outlined text-base">open_in_new</span>
              </a>
            </div>
          </div>

          {/* Waitlist Card */}
          <div className="minimal-card p-6 md:p-8 hover:border-purple-500/30 transition-all group overflow-hidden relative">
            <div className="flex flex-col h-full relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20 text-purple-400 transition-transform group-hover:scale-110">
                  <span className="material-symbols-outlined text-2xl">group_add</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Join the Waitlist</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Future Access</p>
                </div>
              </div>
              
              <div className="w-full bg-transparent rounded-xl overflow-hidden min-h-[180px] mb-2 bg-white/[0.02]">
                <iframe 
                  data-tally-src="https://tally.so/embed/ob7okN?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1" 
                  loading="lazy" 
                  width="100%" 
                  height="180" 
                  title="NextRole Waitlist"
                  className="w-full border-none"
                ></iframe>
              </div>
            </div>
          </div>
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
              className={`ml-2 flex items-center gap-1 transition-all ${copied ? 'text-emerald-400' : 'hover:text-white'}`}
            >
              <span className="material-symbols-outlined text-[14px]">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span className="font-bold">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
        <p className="text-[10px] text-white/20 font-medium text-center max-w-xs leading-relaxed">
          Provide this ID when messaging on WhatsApp for manual account overrides.
        </p>
      </div>
    </div>
  );
}
