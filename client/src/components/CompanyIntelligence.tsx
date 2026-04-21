import React, { useMemo } from 'react';
import { companyData } from '../data/companyIntelligence';

interface Props {
  targetRole?: string;
}

const roleSectorMap: Record<string, string[]> = {
  'sales': ['fmcg', 'telecoms', 'banking'],
  'tech': ['tech', 'telecoms', 'banking'],
  'admin': ['consulting', 'fmcg'],
  'graduate-trainee': ['banking', 'oil_and_gas', 'fmcg', 'consulting', 'manufacturing'],
  'customer-service': ['telecoms', 'banking'],
  'marketing': ['fmcg', 'tech'],
  'finance': ['banking', 'consulting', 'public_sector'],
  'hr': ['consulting', 'fmcg', 'banking'],
  'project-management': ['tech', 'manufacturing', 'oil_and_gas'],
  'data-analysis': ['tech', 'banking', 'consulting'],
};

const CompanyIntelligenceCards: React.FC<Props> = ({ targetRole }) => {
  const filteredData = useMemo(() => {
    if (!targetRole || !roleSectorMap[targetRole]) return companyData.slice(0, 3);
    const relevantSectors = roleSectorMap[targetRole];
    return companyData.filter(company => relevantSectors.includes(company.sector)).slice(0, 3);
  }, [targetRole]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="mb-4">
        <h3 className="text-xl font-bold text-white tracking-tight mb-2">Market Intelligence</h3>
        <p className="text-sm text-white/50 leading-relaxed">
          Strategic insights into top-tier Nigerian employers relevant to your profile. Review these before you apply.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredData.map(company => (
          <div key={company.id} className="minimal-card p-5 border border-white/5 hover:border-accent-500/30 transition-all flex flex-col">
            <div className="flex justify-between items-start mb-3">
              <div>
                <h4 className="font-bold text-white">{company.name}</h4>
                <p className="text-[10px] uppercase tracking-widest text-white/40 mt-1">{company.sector.replace('_', ' ')}</p>
              </div>
              {company.tier === 1 && (
                <span className="px-2 py-1 bg-accent-500/10 text-accent-500 text-[9px] font-bold uppercase tracking-widest rounded-md border border-accent-500/20">
                  Tier 1
                </span>
              )}
            </div>

            <p className="text-sm text-white/60 mb-4 line-clamp-4">
              {company.reputation_summary}
            </p>

            <div className="mb-4">
              <h5 className="text-[10px] uppercase tracking-widest text-white/30 mb-2">Known Requirements</h5>
              <div className="grid grid-cols-2 gap-2 text-xs text-white/70">
                <div className="flex items-center gap-1.5 bg-white/5 px-2 py-1.5 rounded-md">
                  <span className="material-symbols-outlined text-[14px] text-white/40">school</span>
                  <span>Min: {company.known_requirements.minimum_grade}</span>
                </div>
                {company.known_requirements.age_limit && (
                  <div className="flex items-center gap-1.5 bg-white/5 px-2 py-1.5 rounded-md">
                    <span className="material-symbols-outlined text-[14px] text-white/40">cake</span>
                    <span>Max Age: {company.known_requirements.age_limit}</span>
                  </div>
                )}
              </div>
              {company.known_requirements.notes && (
                <p className="text-[10px] text-white/40 mt-2 bg-white/5 p-2 rounded-md border border-white/10">
                  <span className="font-bold text-white/60">Note:</span> {company.known_requirements.notes}
                </p>
              )}
            </div>

            <div className="mt-auto pt-4 border-t border-white/10">
              <h5 className="text-[10px] uppercase tracking-widest text-amber-500/70 mb-2 flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">warning</span>
                Straight Talk
              </h5>
              <p className="text-xs text-white/60 italic border-l-2 border-amber-500/30 pl-3">
                "{company.straight_talk}"
              </p>
            </div>
            
            <div className="flex flex-wrap gap-1.5 mt-4">
              {company.culture_signals.map(signal => (
                <span key={signal} className="px-2 py-0.5 bg-white/5 rounded-full text-[9px] font-medium text-white/40 uppercase tracking-wider">
                  {signal}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CompanyIntelligenceCards;
