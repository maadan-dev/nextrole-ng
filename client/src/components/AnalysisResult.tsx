import { useState } from 'react';
import CVPreview from './CVPreview';

interface CVRole {
  title: string;
  company: string;
  duration: string;
  original_bullets: string[];
}

interface Education {
  institution: string;
  degree: string;
  year: string;
  grade: string;
}

interface Project {
  name: string;
  description: string;
  tech_stack: string[];
  link: string;
}

interface CVFacts {
  roles: CVRole[];
  achievements: string[];
  tools: string[];
  numbers: string[];
  education: Education[];
  certifications: string[];
  projects: Project[];
}

interface ImprovedBullet {
  role: string;
  bullet: string;
}

interface AnalysisResponse {
  is_cv: boolean;
  match_score: number;
  ats_readability_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  gaps_analysis: string;
  improved_bullet_points: ImprovedBullet[];
  tailored_summary: string;
  skills_to_add: string[];
  honest_advice: string;
  cv_facts: CVFacts;
}

const AnalysisResult = ({ data }: { data: AnalysisResponse }) => {
  const [activeTab, setActiveTab] = useState<'report' | 'cv'>('report');
  const isAtsRisk = data.ats_readability_score < 70;
  const isLowMatch = data.match_score < 45;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 text-left">
      {/* Tab Navigation */}
      <div className="flex p-1 bg-slate-100 rounded-xl w-fit mb-4">
        <button
          onClick={() => setActiveTab('report')}
          className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'report'
              ? 'bg-white text-trust-blue shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Analysis Report
        </button>
        <button
          onClick={() => setActiveTab('cv')}
          className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'cv'
              ? 'bg-white text-trust-blue shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Full CV
        </button>
      </div>

      {activeTab === 'report' ? (
        <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
          {/* ATS Readability Alert */}
          {isAtsRisk && (
            <div className="bg-amber-50 border-l-4 border-amber-500 p-6 rounded-r-xl shadow-sm">
              <div className="flex">
                <div className="flex-shrink-0">
                  <span className="text-2xl">⚠️</span>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-bold text-amber-800">Alert: Low Readability Score ({data.ats_readability_score}%)</h3>
                  <div className="mt-2 text-amber-700 text-sm leading-relaxed">
                    <p>We had trouble reading parts of your CV. This might mean an employer's automated system (ATS) will also struggle to parse your profile. 
                    <strong className="block mt-1">Consider re-exporting your CV from Google Docs or Word for better results.</strong></p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main Score & Summary */}
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex flex-col md:flex-row items-center gap-8 mb-8">
              <div className="relative flex items-center justify-center">
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle
                    className="text-slate-100"
                    strokeWidth="8"
                    stroke="currentColor"
                    fill="transparent"
                    r="58"
                    cx="64"
                    cy="64"
                  />
                  <circle
                    className="text-green-600 transition-all duration-1000 ease-out"
                    strokeWidth="8"
                    strokeDasharray={364}
                    strokeDashoffset={364 - (data.match_score / 100) * 364}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="58"
                    cx="64"
                    cy="64"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-3xl font-black text-slate-800 leading-none">{data.match_score}%</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Match</span>
                </div>
              </div>
              
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-sm font-black text-trust-blue uppercase tracking-widest mb-2">Professional Summary</h3>
                <p className="text-slate-600 leading-relaxed italic text-lg line-clamp-4">
                  "{data.tailored_summary}"
                </p>
              </div>
            </div>

            {/* Gaps Analysis Card (Amber/Yellow) */}
            <div className="bg-amber-50 p-6 rounded-xl border border-amber-200 mb-8 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <h4 className="text-sm font-bold text-amber-800 uppercase tracking-wider">Critical Gaps Analysis</h4>
              </div>
              <p className="text-amber-900 text-sm leading-relaxed font-medium">
                {data.gaps_analysis}
              </p>
            </div>

            {!isLowMatch ? (
              <div className="space-y-8 animate-in fade-in duration-700 delay-150">
                {/* Keywords Comparison */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-slate-100">
                  <div className="bg-green-50/50 p-6 rounded-xl border border-green-100/50">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                      <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Matched Keywords</h4>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {data.matched_keywords && data.matched_keywords.map((kw, i) => (
                        <span key={i} className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold border border-green-200">
                          {kw}
                        </span>
                      ))}
                      {(!data.matched_keywords || data.matched_keywords.length === 0) && <span className="text-slate-400 text-sm italic">No matches found.</span>}
                    </div>
                  </div>

                  <div className="bg-red-50/50 p-6 rounded-xl border border-red-100/50">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-2 h-2 rounded-full bg-red-500"></div>
                      <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Missing Keywords</h4>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {data.missing_keywords && data.missing_keywords.map((kw, i) => (
                        <span key={i} className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold border border-red-200">
                          {kw}
                        </span>
                      ))}
                      {(!data.missing_keywords || data.missing_keywords.length === 0) && <span className="text-slate-400 text-sm italic">You have it all covered!</span>}
                    </div>
                  </div>
                </div>

                {/* Skills to Add */}
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-1.5 h-6 bg-green-500 rounded-full"></div>
                    <h3 className="text-xl font-bold text-slate-800 tracking-tight">Skills to Claim (with Framing)</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.skills_to_add && data.skills_to_add.map((skill, i) => (
                      <div key={i} className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100 hover:border-green-200 transition-colors">
                        <svg className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0012 18.75c-.991 0-1.92-.409-2.582-1.073l-.547-.547z" />
                        </svg>
                        <p className="text-slate-700 text-sm font-medium leading-normal">{skill}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Proposed Improvements */}
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-1.5 h-6 bg-trust-blue rounded-full"></div>
                    <h3 className="text-xl font-bold text-slate-800 tracking-tight">Proposed Improvements (APR Format)</h3>
                  </div>
                <div className="space-y-4">
                {data.improved_bullet_points && data.improved_bullet_points.map((bulletObj, i) => (
                  <div key={i} className="p-5 bg-slate-50/50 rounded-xl border border-transparent shadow-sm">
                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-trust-blue/60">{bulletObj.role}</span>
                      <div className="flex gap-4">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-trust-blue/10 flex items-center justify-center text-trust-blue font-bold text-xs mt-0.5">{i + 1}</div>
                        <p className="text-slate-700 leading-relaxed font-medium">{bulletObj.bullet}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
                </div>

                {/* Honest Advice */}
                <div className="bg-slate-900 p-8 rounded-2xl shadow-xl text-white relative overflow-hidden">
                   <div className="relative z-10">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                      <h3 className="text-sm font-black uppercase tracking-[0.4em] text-red-500">Straight Talk</h3>
                    </div>
                    <p className="text-xl font-medium leading-relaxed text-slate-100 italic">"{data.honest_advice}"</p>
                    <div className="mt-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">— Senior Nigerian HR Advisor</div>
                  </div>
                </div>
              </div>
            ) : (
              /* Role Not a Fit Card */
              <div className="bg-red-50 p-10 rounded-2xl border-2 border-red-200 shadow-lg animate-in zoom-in-95 duration-500">
                <div className="flex flex-col md:flex-row items-center md:items-start gap-6 mb-8">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center text-3xl shadow-inner">🚫</div>
                  <h3 className="text-2xl font-black text-red-900 tracking-tight leading-tight text-center md:text-left">
                    This role isn't the right fit for your current profile. Here's what to focus on instead:
                  </h3>
                </div>
                
                <div className="space-y-8">
                  <div className="bg-white p-6 rounded-xl border border-red-100 shadow-sm text-center md:text-left">
                    <h4 className="text-sm font-black text-red-800 uppercase tracking-[0.2em] mb-4">Critical Skill Gaps</h4>
                    <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                      {data.missing_keywords.map((kw, i) => (
                        <span key={i} className="px-4 py-2 bg-red-50 text-red-700 rounded-lg text-sm font-black border border-red-100 shadow-sm">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900 p-8 rounded-xl shadow-2xl relative overflow-hidden group">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                      <h4 className="text-xs font-black text-red-500 uppercase tracking-widest">The Bottom Line</h4>
                    </div>
                    <p className="text-xl font-medium leading-relaxed text-slate-100 italic relative z-10">
                      "{data.honest_advice}"
                    </p>
                    <div className="absolute -bottom-4 -right-4 text-white/5 font-black text-8xl italic pointer-events-none lowercase">truth</div>
                  </div>
                </div>
              </div>
            )}

            {/* Nigerian Focus Meta */}
            <div className="text-center pt-8">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-3">
                <span className="w-12 h-px bg-slate-200"></span>
                Optimized for Nigerian Tech Hubs & Corporations
                <span className="w-12 h-px bg-slate-200"></span>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="animate-in slide-in-from-right-4 duration-300">
          <CVPreview 
            cvFacts={data.cv_facts} 
            improvedBullets={data.improved_bullet_points}
            tailoredSummary={data.tailored_summary}
          />
        </div>
      )}
    </div>
  );
};

export default AnalysisResult;
