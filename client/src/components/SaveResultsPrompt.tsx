import { useState } from 'react';
import Icon from './Icon';

interface SaveResultsPromptProps {
  analysisData: any;
  role: string;
  score: number;
}

export default function SaveResultsPrompt({ analysisData, role, score }: SaveResultsPromptProps) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [savedUrl, setSavedUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  const handleSave = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    setState('saving');
    try {
      const userId = localStorage.getItem('nr_user_id') || '';
      const response = await fetch(`${apiBaseUrl}/save-results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          user_id: userId,
          role,
          score,
          analysis_json: analysisData,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }

      const data = await response.json();
      setSavedUrl(data.url);
      setState('saved');
    } catch (err) {
      console.error('Save failed:', err);
      setState('error');
      setTimeout(() => setState('idle'), 3000);
    }
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(savedUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = savedUrl;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  if (state === 'saved') {
    return (
      <div className="minimal-card p-4 md:p-5 border-emerald-500/20 bg-emerald-500/[0.03] animate-fade-in">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 flex-shrink-0">
              <Icon name="check_circle" className="text-emerald-400 text-xl" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-emerald-300">Results saved!</p>
              <p className="text-xs text-white/35 font-medium">Check your email — we sent you a copy too.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto bg-white/[0.03] rounded-xl border border-white/5 px-3 py-2.5 min-w-0">
            <Icon name="link" className="text-white/20 text-sm flex-shrink-0" />
            <code className="text-[11px] text-accent-500 font-mono font-bold truncate flex-1">
              {savedUrl.replace('https://', '').replace('http://', '')}
            </code>
            <button
              onClick={handleCopy}
              className="text-[10px] font-bold uppercase tracking-wider transition-colors flex-shrink-0 px-2 py-1 rounded-lg hover:bg-white/5"
            >
              <span className={copied ? 'text-emerald-400' : 'text-accent-500'}>{copied ? '✓ Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="minimal-card p-4 md:p-5 border-accent-500/10 bg-accent-500/[0.02] animate-fade-in">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 bg-accent-500/10 rounded-xl flex items-center justify-center border border-accent-500/20 flex-shrink-0">
            <Icon name="redeem" className="text-accent-500 text-xl" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Save your results</p>
            <p className="text-xs text-white/35 font-medium">Get a permanent link + email receipt</p>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            placeholder="your@email.com"
            className="flex-1 sm:w-52 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder:text-white/20 font-medium focus:outline-none focus:border-accent-500/40 focus:ring-1 focus:ring-accent-500/20 transition-all"
          />
          <button
            onClick={handleSave}
            disabled={state === 'saving' || !email.trim()}
            className="btn-primary !py-2.5 !px-5 !text-xs flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {state === 'saving' ? (
              <><Icon name="sync" className="text-sm animate-spin" /> Saving</>
            ) : state === 'error' ? (
              <><Icon name="error" className="text-sm" /> Failed</>
            ) : (
              <><Icon name="check_circle" className="text-sm" /> Save</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
