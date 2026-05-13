import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import AnalysisResult from '../components/AnalysisResult';
import type { AnalysisResponse } from '../components/AnalysisResult';
import Icon from '../components/Icon';

export default function ResultsPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState('');

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  useEffect(() => {
    async function fetchSavedResults() {
      try {
        const response = await fetch(`${apiBaseUrl}/saved-results?token=${token}`);
        if (!response.ok) {
          if (response.status === 404) {
            setError('not_found');
          } else {
            setError('unknown');
          }
          return;
        }
        const json = await response.json();
        setData(json.analysis);
        setSavedAt(json.saved_at);
      } catch {
        setError('network');
      } finally {
        setLoading(false);
      }
    }
    if (token) fetchSavedResults();
  }, [token, apiBaseUrl]);

  if (loading) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-accent-500/20 border-t-accent-500 rounded-full animate-spin"></div>
        <p className="text-white/30 text-sm font-medium mt-4">Loading your results...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="minimal-card p-10 md:p-16 max-w-md w-full animate-scale-in">
          <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-8 border border-red-500/20">
            <Icon name="warning" className="text-red-500 text-4xl" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">
            {error === 'not_found' ? 'Results Not Found' : 'Something Went Wrong'}
          </h2>
          <p className="text-white/50 mb-10 leading-relaxed font-medium">
            {error === 'not_found'
              ? "This results link doesn't exist or may have been removed."
              : 'We had trouble loading your saved results. Please try again.'}
          </p>
          <Link
            to="/tool"
            className="w-full inline-block py-4 px-8 bg-accent-500 hover:bg-accent-400 text-white rounded-xl font-bold transition-all shadow-lg shadow-accent-500/20 active:scale-[0.98]"
          >
            Run a New Analysis
          </Link>
        </div>
      </div>
    );
  }

  const savedDate = savedAt ? new Date(savedAt).toLocaleDateString('en-NG', {
    day: 'numeric', month: 'long', year: 'numeric'
  }) : '';

  return (
    <div className="min-h-screen bg-charcoal-900 text-white font-sans">
      <Helmet>
        <title>Saved Results | NextRole NG</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-charcoal-900/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center">
              <img src="/logo-transparent.webp" alt="NextRole NG" className="h-10 md:h-14 w-auto" width={200} height={76} />
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {savedDate && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 rounded-lg border border-white/10 text-[10px] md:text-xs font-bold text-white/40">
                <Icon name="hourglass_empty" className="text-xs text-accent-500" />
                Saved {savedDate}
              </div>
            )}
            <Link
              to="/tool"
              className="btn-primary !py-2 !px-4 !text-xs flex items-center gap-1.5"
            >
              <Icon name="add" className="text-sm" />
              New Analysis
            </Link>
          </div>
        </div>
      </header>

      {/* Saved Results Banner */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-6">
        <div className="flex items-center gap-2 px-4 py-2.5 bg-accent-500/5 border border-accent-500/10 rounded-xl text-xs text-accent-500 font-bold">
          <Icon name="redeem" className="text-sm" />
          Saved Results — This is a permanent link to your analysis
        </div>
      </div>

      {/* Results */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-6">
        <AnalysisResult
          data={data}
          targetRole={data.strategy?.target_positioning || ''}
          onStartNew={() => { window.location.href = '/tool'; }}
        />
      </main>
    </div>
  );
}
