import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

interface ShareRecord {
  score: number;
  role: string;
  status: string;
  alignment: string;
}

export default function SharePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ShareRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  useEffect(() => {
    async function fetchShare() {
      try {
        const response = await fetch(`${apiBaseUrl}/share?id=${id}`);
        if (!response.ok) {
          if (response.status === 404) {
             setError('not_found');
          } else {
             setError('unknown');
          }
          return;
        }
        const json = await response.json();
        setData(json);
      } catch (err) {
        setError('network');
      } finally {
        setLoading(false);
      }
    }
    fetchShare();
  }, [id, apiBaseUrl]);

  if (loading) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-accent-500/20 border-t-accent-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error === 'not_found' || !data) {
    return (
      <div className="min-h-screen bg-charcoal-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="minimal-card p-10 md:p-16 max-w-md w-full animate-scale-in">
          <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-8 border border-red-500/20">
            <span className="material-symbols-outlined text-red-500 text-4xl">warning</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Link Expired</h2>
          <p className="text-white/50 mb-10 leading-relaxed font-medium">
            This score card has expired or doesn't exist. Shares are ephemeral and reset periodically.
          </p>
          <Link 
            to="/tool"
            className="w-full inline-block py-4 px-8 bg-accent-500 hover:bg-accent-400 text-white rounded-xl font-bold transition-all shadow-lg shadow-accent-500/20 active:scale-[0.98]"
          >
            Optimize your own CV Free
          </Link>
        </div>
      </div>
    );
  }

  const getScoreInfo = (score: number) => {
    if (score >= 70) return { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-500/20' };
    if (score >= 50) return { color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-500/20' };
    return { color: 'text-red-400', bg: 'bg-red-400/10', border: 'border-red-500/20' };
  };

  const scoreInfo = getScoreInfo(data.score);

  return (
    <div className="min-h-screen bg-charcoal-950 flex flex-col items-center justify-center p-6">
      <div className="minimal-card p-10 md:p-16 max-w-lg w-full text-center animate-scale-in relative overflow-hidden">
        {/* Subtle background glow */}
        <div className={`absolute top-0 left-0 w-full h-1 ${scoreInfo.bg.replace('/10', '/30')}`}></div>
        <div className={`absolute top-0 right-0 w-64 h-64 ${scoreInfo.bg} rounded-full blur-[100px] -mr-32 -mt-32 opacity-50`}></div>

        <div className="relative z-10">
          <div className="flex items-center justify-center gap-2 mb-12">
            <div className="w-8 h-8 rounded-lg bg-accent-500/10 flex items-center justify-center border border-accent-500/20">
              <span className="material-symbols-outlined text-accent-500 text-lg">explore</span>
            </div>
            <span className="text-xl font-black tracking-tighter text-white">NextRole <span className="text-accent-500">NG</span></span>
          </div>

          <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] mb-8">Role Match Analysis</p>
          
          <h2 className="text-white/60 text-lg font-medium mb-2">Someone scored</h2>
          
          <div className="mb-6">
            <span className={`text-8xl md:text-9xl font-black tracking-tighter ${scoreInfo.color}`}>
              {data.score}%
            </span>
          </div>
          
          <div className={`inline-flex px-4 py-1.5 rounded-full ${scoreInfo.bg} ${scoreInfo.border} border mb-10`}>
             <span className={`text-xs font-black uppercase tracking-widest ${scoreInfo.color}`}>
               {data.status}
             </span>
          </div>

          <div className="space-y-2 mb-12">
            <h3 className="text-2xl font-bold text-white tracking-tight">
              for <span className="text-accent-500">{data.role}</span>
            </h3>
            <p className="text-white/40 font-medium">
              Alignment: <span className="text-white">{data.alignment}</span>
            </p>
          </div>

          <div className="pt-8 border-t border-white/5 space-y-4">
            <p className="text-white/60 font-medium italic">How do you compare?</p>
            <div className="flex flex-col gap-3">
              <Link 
                to="/tool"
                className="w-full inline-block py-4 px-8 bg-accent-500 hover:bg-accent-400 text-white rounded-xl font-bold transition-all shadow-lg shadow-accent-500/20 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                Optimize my CV free
                <span className="material-symbols-outlined text-lg">arrow_forward</span>
              </Link>
              
              <a 
                href={`${apiBaseUrl}/share-image?id=${id}&download=true`}
                download={`NextRole_NG_Score_${id}.png`}
                className="w-full inline-block py-3 px-8 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-xl font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm"
              >
                <span className="material-symbols-outlined text-base">download</span>
                Download Score Card
              </a>
            </div>
          </div>
        </div>
      </div>

      {data && (
        <Helmet>
          <title>{`NextRole NG | I scored ${data.score}%`}</title>
          <meta property="og:title" content={`I scored ${data.score}% on NextRole NG`} />
          <meta property="og:description" content={`${data.alignment} match for ${data.role} roles in the Nigerian job market`} />
          <meta property="og:image" content={`${apiBaseUrl}/share-image?id=${id}`} />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:type" content="website" />
          <meta name="twitter:card" content="summary_large_image" />
        </Helmet>
      )}
      
      <p className="mt-8 text-white/20 text-[10px] font-bold uppercase tracking-widest">
        Professional AI CV Optimization • nextrole-ng.vercel.app
      </p>
    </div>
  );
}
