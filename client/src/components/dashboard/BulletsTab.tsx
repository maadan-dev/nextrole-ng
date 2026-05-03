import { useMemo, useState } from 'react';
import type { AnalysisResponse, ImprovedBullet, CVRole } from '../AnalysisResult';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };
  return (
    <button
      onClick={handleCopy}
      title="Copy to clipboard"
      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-white/10 rounded-md flex-shrink-0"
    >
      <span className={`material-symbols-outlined text-xs ${copied ? 'text-emerald-400' : 'text-white/30'}`}>
        {copied ? 'check' : 'content_copy'}
      </span>
    </button>
  );
}

export default function BulletsTab({ data }: { data: AnalysisResponse }) {
  // UI-7: Use role_index for matching when available, fall back to fuzzy matching
  const groupedBullets = useMemo(() => {
    const groups: { role: CVRole; original: string[]; improved: ImprovedBullet[] }[] = [];
    
    for (let ri = 0; ri < data.cv_facts.roles.length; ri++) {
      const role = data.cv_facts.roles[ri];
      
      // Prefer role_index match (backend-assigned), fall back to fuzzy match
      const matched = data.improved_bullet_points.filter(b => {
        // Use role_index if the backend assigned it (>= 0)
        if (b.role_index !== undefined && b.role_index >= 0) {
          return b.role_index === ri;
        }
        // Fuzzy fallback for older cached results
        const br = b.role.toLowerCase();
        const rTitle = role.title.toLowerCase();
        const rCompany = role.company.toLowerCase();
        return (br.includes(rCompany) && br.includes(rTitle)) ||
               (br.includes(rCompany) && rTitle.split(' ').some(w => w.length > 3 && br.includes(w)));
      });
      
      if (matched.length > 0 || role.original_bullets?.length > 0) {
        groups.push({ role, original: role.original_bullets || [], improved: matched });
      }
    }
    
    // Add any unmatched improved bullets (role_index === -1 or truly unmatched)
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
                {/* UI-8: Improved bullet with copy button */}
                <div className="group p-3 bg-accent-500/[0.04] rounded-lg border border-accent-500/10 flex items-start gap-2">
                  <div className="flex-1">
                    <span className="md:hidden text-[9px] font-bold uppercase tracking-widest text-accent-500/60 block mb-1.5">Optimized</span>
                    <p className="text-xs text-white/70 font-semibold leading-relaxed">
                      {bullet.bullet}
                    </p>
                  </div>
                  <CopyButton text={bullet.bullet} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
