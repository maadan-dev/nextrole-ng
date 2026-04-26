import { useMemo } from 'react';
import type { AnalysisResponse, ImprovedBullet, CVRole } from '../AnalysisResult';

export default function BulletsTab({ data }: { data: AnalysisResponse }) {
  // Match improved bullets to original roles by fuzzy role name matching
  const groupedBullets = useMemo(() => {
    const groups: { role: CVRole; original: string[]; improved: ImprovedBullet[] }[] = [];
    
    for (const role of data.cv_facts.roles) {
      const rTitle = role.title.toLowerCase();
      const rCompany = role.company.toLowerCase();
      
      const matched = data.improved_bullet_points.filter(b => {
        const br = b.role.toLowerCase();
        return (br.includes(rCompany) && br.includes(rTitle)) ||
               (br.includes(rCompany) && rTitle.split(' ').some(w => w.length > 3 && br.includes(w)));
      });
      
      if (matched.length > 0 || role.original_bullets?.length > 0) {
        groups.push({ role, original: role.original_bullets || [], improved: matched });
      }
    }
    
    // Add any unmatched improved bullets
    const matchedIds = new Set(groups.flatMap(g => g.improved.map(b => b.bullet)));
    const unmatched = data.improved_bullet_points.filter(b => !matchedIds.has(b.bullet));
    if (unmatched.length > 0) {
      groups.push({
        role: { title: 'General', company: '', duration: '', original_bullets: [] },
        original: [],
        improved: unmatched
      });
    }
    
    return groups;
  }, [data.cv_facts.roles, data.improved_bullet_points]);

  if (!data.improved_bullet_points?.length) {
    return (
      <div className="minimal-card p-8 text-center animate-fade-up">
        <span className="material-symbols-outlined text-white/20 text-4xl mb-3 block">edit_note</span>
        <p className="text-white/40 font-medium">No bullet improvements available for this analysis.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {groupedBullets.map((group, gi) => (
        <div key={gi} className="minimal-card p-5">
          {/* Role Header */}
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
            <span className="material-symbols-outlined text-accent-500 text-lg">work</span>
            <div>
              <h4 className="text-sm font-bold text-white">{group.role.title}</h4>
              {group.role.company && (
                <p className="text-[10px] text-white/30 font-medium">{group.role.company} • {group.role.duration}</p>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {group.original.length > 0 && (
                <span className="text-[9px] font-bold text-white/20 uppercase tracking-wider">{group.original.length} original</span>
              )}
              <span className="text-[9px] font-bold text-accent-500 uppercase tracking-wider">{group.improved.length} optimized</span>
            </div>
          </div>

          {/* Bullet Comparison */}
          <div className="space-y-0">
            {/* Header row on desktop */}
            <div className="hidden md:grid grid-cols-2 gap-4 mb-2">
              <span className="text-[9px] font-bold uppercase tracking-widest text-white/20">Original</span>
              <span className="text-[9px] font-bold uppercase tracking-widest text-accent-500/60">Optimized</span>
            </div>
            
            {group.improved.map((bullet, bi) => (
              <div key={bi} className="bullet-row">
                {/* Original */}
                <div className="p-3 bg-white/[0.02] rounded-lg border border-white/5">
                  <span className="md:hidden text-[9px] font-bold uppercase tracking-widest text-white/20 block mb-1.5">Original</span>
                  <p className="text-xs text-white/35 font-medium leading-relaxed italic">
                    {group.original[bi] ? `"${group.original[bi]}"` : '—  No original bullet'}
                  </p>
                </div>
                {/* Improved */}
                <div className="p-3 bg-accent-500/[0.04] rounded-lg border border-accent-500/10">
                  <span className="md:hidden text-[9px] font-bold uppercase tracking-widest text-accent-500/60 block mb-1.5">Optimized</span>
                  <p className="text-xs text-white/70 font-semibold leading-relaxed">
                    {bullet.bullet}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
