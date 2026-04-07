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

interface CVPreviewProps {
  cvFacts: CVFacts;
  improvedBullets: ImprovedBullet[];
  tailoredSummary: string;
}

const CVPreview = ({ cvFacts, improvedBullets, tailoredSummary }: CVPreviewProps) => {
  // Helper to get bullets for a role
  const getBulletsForRole = (role: CVRole) => {
    const roleKey = `${role.title} @ ${role.company}`;
    const tailored = improvedBullets.filter(b => b.role === roleKey);
    if (tailored.length > 0) {
      return tailored.map(b => b.bullet);
    }
    return role.original_bullets;
  };

  return (
    <div className="bg-white p-12 shadow-2xl border border-slate-200 mx-auto max-w-[850px] font-serif text-slate-900 leading-relaxed min-h-[1100px]">
      {/* Header Placeholder */}
      <div className="text-center mb-8 border-b-2 border-slate-900 pb-6">
        <h1 className="text-4xl font-black uppercase tracking-tighter mb-2">Targeted Professional Profile</h1>
        <div className="flex justify-center gap-4 text-xs font-bold font-sans uppercase tracking-widest text-slate-500">
          <span>Lagos, Nigeria</span>
          <span>•</span>
          <span>Confidential Profile</span>
          <span>•</span>
          <span>ATS-Optimized</span>
        </div>
      </div>

      {/* Summary */}
      <section className="mb-10 text-left">
        <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-4 text-slate-900 font-sans">Professional Summary</h2>
        <p className="text-base italic leading-relaxed text-slate-800">
          {tailoredSummary}
        </p>
      </section>

      {/* Experience */}
      <section className="mb-10 text-left">
        <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-6 text-slate-900 font-sans">Professional Experience</h2>
        <div className="space-y-8">
          {cvFacts.roles.map((role, idx) => (
            <div key={idx}>
              <div className="flex justify-between items-baseline mb-2 text-left">
                <h3 className="text-lg font-bold text-slate-900">{role.title}</h3>
                <span className="text-sm font-bold text-slate-500 font-sans">{role.duration}</span>
              </div>
              <p className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-3 font-sans text-left">{role.company}</p>
              <ul className="list-disc ml-5 space-y-2 text-[15px] text-left">
                {getBulletsForRole(role).map((bullet, bIdx) => (
                  <li key={bIdx} className="pl-1">{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Education */}
      {cvFacts.education && cvFacts.education.length > 0 && (
        <section className="mb-10 text-left">
          <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-4 text-slate-900 font-sans">Education</h2>
          <div className="space-y-4">
            {cvFacts.education.map((edu, idx) => (
              <div key={idx} className="flex justify-between items-baseline text-left">
                <div>
                  <h3 className="text-base font-bold text-slate-800 text-left">{edu.degree}</h3>
                  <p className="text-sm text-slate-600 italic text-left">{edu.institution}</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-slate-500 font-sans">{edu.year}</span>
                  {edu.grade && <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">{edu.grade}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills & Tools */}
      {cvFacts.tools && cvFacts.tools.length > 0 && (
        <section className="mb-10 text-left">
          <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-4 text-slate-900 font-sans">Technical Skills & Tools</h2>
          <p className="text-base text-slate-700 leading-relaxed text-left">
            {cvFacts.tools.join(" • ")}
          </p>
        </section>
      )}

      {/* Projects */}
      {cvFacts.projects && cvFacts.projects.length > 0 && (
        <section className="mb-10 text-left">
          <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-4 text-slate-900 font-sans">Key Projects</h2>
          <div className="space-y-5">
            {cvFacts.projects.map((proj, idx) => (
              <div key={idx} className="text-left">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className="text-base font-bold text-slate-800">{proj.name}</h3>
                  {proj.link && <span className="text-[10px] text-blue-500 underline font-sans">{proj.link}</span>}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{proj.description}</p>
                {proj.tech_stack && proj.tech_stack.length > 0 && (
                  <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Stack: {proj.tech_stack.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications */}
      {cvFacts.certifications && cvFacts.certifications.length > 0 && (
        <section className="mb-10 text-left">
          <h2 className="text-sm font-black uppercase tracking-[0.3em] border-b border-slate-200 pb-2 mb-4 text-slate-900 font-sans">Certifications</h2>
          <ul className="list-disc ml-5 space-y-1 text-sm text-slate-700 text-left">
            {cvFacts.certifications.map((cert, idx) => (
              <li key={idx}>{cert}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Footer */}
      <div className="mt-auto pt-10 text-center border-t border-slate-100 italic text-[10px] text-slate-400 font-sans">
        This document is an AI-enhanced career profile tailored for precision impact.
      </div>
    </div>
  );
};

export default CVPreview;
