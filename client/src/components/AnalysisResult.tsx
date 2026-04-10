import { useState } from 'react';
import CVPreview from './CVPreview';
import { PDFDownloadLink } from '@react-pdf/renderer';
import CVDocument from './CVDocument';

export interface CVContact {
  name: string;
  title: string;
  location: string;
  phone: string;
  email: string;
  portfolio: string;
  linkedin: string;
}

export interface CVRole {
  title: string;
  company: string;
  duration: string;
  original_bullets: string[];
}

export interface Education {
  institution: string;
  degree: string;
  start_date: string;
  end_date: string;
  grade: string;
  coursework: string[];
}

export interface Project {
  name: string;
  description: string;
  tech_stack: string[];
  link: string;
}

export interface CVFacts {
  contact: CVContact;
  roles: CVRole[];
  achievements: string[];
  tools: string[];
  numbers: string[];
  education: Education[];
  certifications: string[];
  projects: Project[];
}

export interface ImprovedBullet {
  role: string;
  bullet: string;
}

export interface AnalysisResponse {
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
    <div className="space-y-8 animate-in fade-in duration-700 text-left">
      {/* Clean Tab Switcher */}
      <div className="flex p-1.5 bg-gray-200 rounded-xl w-fit border-2 border-gray-300 shadow-sm">
        <button
          onClick={() => setActiveTab('report')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all duration-200 ${
            activeTab === 'report'
              ? 'bg-white text-brand-950 shadow-md border border-gray-300'
              : 'text-gray-600 hover:text-brand-950'
          }`}
        >
          <span className="material-symbols-outlined text-sm">analytics</span>
          Analysis Report
        </button>
        <button
          onClick={() => setActiveTab('cv')}
          className={`hidden md:flex items-center gap-2 px-6 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all duration-200 ${
            activeTab === 'cv'
              ? 'bg-white text-brand-950 shadow-md border border-gray-300'
              : 'text-gray-600 hover:text-brand-950'
          }`}
        >
          <span className="material-symbols-outlined text-sm">description</span>
          Optimized CV
        </button>
      </div>

      {activeTab === 'report' ? (
        <div className="space-y-10 animate-in slide-in-from-left-6 duration-500">
          {/* ATS Readability Alert */}
          {isAtsRisk && (
            <div className="minimal-card border-l-8 border-l-amber-500 border-2 border-amber-200 bg-amber-50 p-8 shadow-lg">
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-amber-100 border-2 border-amber-200 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-amber-700 font-bold text-2xl">warning</span>
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tight text-amber-950 mb-2">Readability Constraint Identified ({data.ats_readability_score}%)</h3>
                  <p className="text-amber-900 text-base leading-relaxed font-semibold">
                    Your current CV layout may fail automated tracking systems. 
                    <span className="block mt-2 font-black text-amber-700 bg-amber-100/50 p-2 rounded border border-amber-200">Action Required: Use our provided clean CV format to ensure 100% parsing accuracy.</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Core Metrics & Summary */}
          <div className="minimal-card p-12 border-2 border-gray-200 shadow-xl overflow-hidden relative">
            <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-16">
              {/* Circular Progress */}
              <div className="relative flex items-center justify-center flex-shrink-0">
                <svg className="w-40 h-40 lg:w-48 lg:h-48 transform -rotate-90" viewBox="0 0 192 192">
                  <circle
                    className="text-gray-200"
                    strokeWidth="14"
                    stroke="currentColor"
                    fill="transparent"
                    r="84"
                    cx="96"
                    cy="96"
                  />
                  <circle
                    className={`transition-all duration-1000 ease-out ${data.match_score > 70 ? 'text-emerald-600' : 'text-brand-600'}`}
                    strokeWidth="14"
                    strokeDasharray={527}
                    strokeDashoffset={527 - (data.match_score / 100) * 527}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="84"
                    cx="96"
                    cy="96"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-4xl lg:text-5xl font-black text-brand-950 leading-none">{data.match_score}%</span>
                  <span className="text-[10px] lg:text-xs font-black text-brand-600 uppercase tracking-widest mt-2">Match Rating</span>
                </div>
              </div>
              
              <div className="flex-1 text-left space-y-4 lg:space-y-6">
                <div className="inline-flex px-3 py-1 bg-brand-50 border-2 border-brand-200 rounded-full text-[10px] lg:text-xs font-black text-brand-700 uppercase tracking-widest">
                  Strategic Profile Alignment
                </div>
                <h3 className="text-2xl lg:text-3xl font-black text-brand-950 leading-tight">Executive Summary</h3>
                <p className="text-base lg:text-xl text-gray-800 leading-relaxed font-bold bg-white lg:bg-gray-50 border-l-4 lg:border-l-8 border-brand-500 p-4 lg:p-6 rounded-r-2xl not-italic md:italic shadow-sm lg:shadow-inner">
                  "{data.tailored_summary}"
                </p>
              </div>
            </div>

            {/* Gaps Analysis */}
            <div className="mt-12 p-8 rounded-2xl bg-gray-100 border-2 border-gray-200 shadow-inner">
              <div className="flex items-center gap-3 mb-4">
                <span className="material-symbols-outlined text-brand-700 font-bold">query_stats</span>
                <h4 className="text-base font-black uppercase tracking-widest text-brand-950">Critical Gap Analysis</h4>
              </div>
              <p className="text-gray-800 leading-relaxed font-bold text-lg">
                {data.gaps_analysis}
              </p>
            </div>
          </div>

          {!isLowMatch ? (
            <div className="space-y-10">
              {/* Keywords Matrix */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="minimal-card p-10 border-t-8 border-t-emerald-600 border-2 border-gray-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between mb-8">
                    <h4 className="text-sm font-black uppercase tracking-widest text-emerald-800">Matched Competencies</h4>
                    <span className="text-2xl font-black text-emerald-700 px-4 py-2 bg-emerald-50 rounded-xl border-2 border-emerald-100">{data.matched_keywords.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {data.matched_keywords.map((kw, i) => (
                      <span key={i} className="px-4 py-2 bg-emerald-50 text-emerald-900 rounded-lg text-sm font-black border-2 border-emerald-200 shadow-sm">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="minimal-card p-10 border-t-8 border-t-brand-700 border-2 border-gray-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between mb-8">
                    <h4 className="text-sm font-black uppercase tracking-widest text-brand-900">Missing Requirements</h4>
                    <span className="text-2xl font-black text-brand-700 px-4 py-2 bg-brand-50 rounded-xl border-2 border-brand-100">{data.missing_keywords.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {data.missing_keywords.map((kw, i) => (
                      <span key={i} className="px-4 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm font-black border-2 border-gray-200 shadow-sm">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Skills Claiming Section */}
              <div className="minimal-card p-10 border-2 border-gray-200 shadow-lg bg-white overflow-hidden">
                <div className="flex items-center gap-4 mb-10 border-b-2 border-gray-100 pb-6">
                  <div className="w-14 h-14 bg-brand-100 rounded-2xl flex items-center justify-center text-brand-700 border-2 border-brand-200 shadow-sm">
                    <span className="material-symbols-outlined text-3xl font-bold">bolt</span>
                  </div>
                  <div>
                    <h3 className="text-2xl font-black tracking-tight text-brand-950">Technical Framing</h3>
                    <p className="text-sm font-black text-brand-600 uppercase tracking-widest mt-1">Institutional Authority Verbs & Skills</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {data.skills_to_add.map((skill, i) => (
                    <div key={i} className="p-5 bg-gray-50 rounded-xl border-2 border-gray-200 shadow-sm flex gap-4 hover:border-brand-300 transition-colors">
                      <span className="material-symbols-outlined text-brand-600 font-bold text-xl mt-0.5">check_circle</span>
                      <p className="text-base text-gray-900 font-bold leading-relaxed">{skill}</p>
                    </div>
                  ))}
                </div>
              </div>

                <div className="minimal-card p-6 lg:p-12 bg-[#0C111D] border-none text-white shadow-2xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-brand-600/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                  <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 relative z-10">
                    <div className="lg:w-1/3">
                      <div className="inline-flex items-center gap-3 px-3 py-1.5 bg-emerald-500/20 rounded-full mb-4 lg:mb-6 border-2 border-emerald-500/30">
                        <span className="flex h-2 w-2 lg:h-2.5 lg:w-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span className="text-[8px] lg:text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Expert Strategy</span>
                      </div>
                      <h4 className="text-2xl lg:text-4xl font-black mb-3 lg:mb-4 tracking-tighter text-white">Straight Talk</h4>
                      <p className="text-[10px] lg:text-xs font-black text-brand-300 uppercase tracking-[0.3em] mb-2">Insider HR Context</p>
                    </div>
                    <div className="lg:w-2/3 border-l-4 lg:border-l-8 border-brand-500 pl-6 lg:pl-10 text-left">
                      <blockquote className="text-lg lg:text-2xl font-bold leading-relaxed italic text-gray-100">
                        "{data.honest_advice}"
                      </blockquote>
                    </div>
                  </div>
                </div>
            </div>
          ) : (
            /* Warning: Low Match Card */
            <div className="minimal-card p-16 border-red-300 border-2 bg-red-50 text-center space-y-8 animate-in zoom-in-95 duration-700 shadow-2xl">
               <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mx-auto shadow-xl border-4 border-red-100">
                 <span className="material-symbols-outlined text-6xl text-red-600 font-bold">error</span>
               </div>
               <div className="space-y-4 max-w-2xl mx-auto">
                 <h3 className="text-4xl font-black tracking-tight text-red-950">Strategic Gap Identified</h3>
                 <p className="text-red-900 text-xl font-bold leading-relaxed">
                   Your current professional profile does not meet the minimum operational threshold for this role.
                 </p>
               </div>
               
               <div className="p-8 bg-white rounded-2xl border-2 border-red-200 text-left shadow-lg max-w-3xl mx-auto mt-12 relative">
                 <div className="absolute top-0 left-12 transform -translate-y-1/2 px-4 py-1 bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">Judgement</div>
                 <div className="flex items-center gap-3 mb-6 border-b-2 border-gray-100 pb-4">
                   <span className="material-symbols-outlined text-red-600 text-2xl font-bold">gavel</span>
                   <h4 className="text-sm font-black uppercase tracking-widest text-brand-900">The Professional Verdict</h4>
                 </div>
                 <p className="text-2xl font-bold leading-relaxed text-brand-950 italic">
                   "{data.honest_advice}"
                 </p>
               </div>

               <div className="flex flex-col items-center gap-6 mt-12 pt-12 border-t-2 border-red-100">
                 <p className="text-sm font-black text-red-950 uppercase tracking-widest">Missing Key Requirements</p>
                 <div className="flex flex-wrap gap-3 justify-center">
                   {data.missing_keywords.slice(0, 5).map((kw, i) => (
                     <span key={i} className="px-5 py-2.5 bg-white rounded-xl text-sm font-black text-red-800 border-2 border-red-200 shadow-md transform hover:scale-105 transition-all">{kw}</span>
                   ))}
                 </div>
               </div>
            </div>
          )}

          {/* Mobile Download Button */}
          <div className="md:hidden py-12">
            <PDFDownloadLink
              document={
                <CVDocument 
                  cvFacts={data.cv_facts} 
                  improvedBullets={data.improved_bullet_points} 
                  tailoredSummary={data.tailored_summary} 
                />
              }
              fileName={data.cv_facts.contact.name ? `${data.cv_facts.contact.name.replace(/\s+/g, '-').toLowerCase()}-optimized-cv.pdf` : 'optimized-cv.pdf'}
              className="btn-primary w-full flex justify-center items-center gap-3 py-4 text-base shadow-xl"
            >
              {({ loading }) => (
                <>
                  <span className={`material-symbols-outlined text-xl ${loading ? 'animate-spin' : ''}`}>
                    {loading ? 'sync' : 'download'}
                  </span>
                  {loading ? 'Architecting PDF...' : `Download ${data.cv_facts.contact.name || 'CV'}`}
                </>
              )}
            </PDFDownloadLink>
          </div>
        </div>
      ) : (
        <div className="animate-in slide-in-from-right-8 duration-700">
          <div className="p-4 bg-gray-200 rounded-3xl border-2 border-gray-300 shadow-inner">
            <CVPreview 
              cvFacts={data.cv_facts} 
              improvedBullets={data.improved_bullet_points}
              tailoredSummary={data.tailored_summary}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisResult;
