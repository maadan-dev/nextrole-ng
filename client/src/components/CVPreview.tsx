import { PDFDownloadLink } from '@react-pdf/renderer';
import CVDocument from './CVDocument';
import type { 
  CVRole, 
  CVFacts, 
  ImprovedBullet 
} from './AnalysisResult';

interface CVPreviewProps {
  cvFacts: CVFacts;
  improvedBullets: ImprovedBullet[];
  tailoredSummary: string;
}

const CVPreview = ({ cvFacts, improvedBullets, tailoredSummary }: CVPreviewProps) => {
  const fileName = cvFacts.contact.name 
    ? `${cvFacts.contact.name.replace(/\s+/g, '-').toLowerCase()}-optimized-cv.pdf`
    : 'optimized-cv.pdf';

  // Helper to get bullets for a role
  const getBulletsForRole = (role: CVRole) => {
    const roleKey = `${role.title} @ ${role.company}`;
    const tailored = improvedBullets.filter(b => b.role === roleKey);
    if (tailored.length > 0) {
      return tailored.map(b => b.bullet);
    }
    return role.original_bullets;
  };

  const contactText = [
    cvFacts.contact.location,
    cvFacts.contact.phone,
    cvFacts.contact.email,
    cvFacts.contact.portfolio,
    cvFacts.contact.linkedin
  ].filter(Boolean).join(" | ");

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex justify-end mb-8">
        <PDFDownloadLink
          document={
            <CVDocument 
              cvFacts={cvFacts} 
              improvedBullets={improvedBullets} 
              tailoredSummary={tailoredSummary} 
            />
          }
          fileName={fileName}
          className="btn-primary flex items-center gap-3 py-3 px-8 text-sm shadow-brand-600/40"
        >
          {({ loading }) => (
            <>
              <span className={`material-symbols-outlined text-xl ${loading ? 'animate-spin' : ''}`}>
                {loading ? 'sync' : 'download'}
              </span>
              {loading ? 'Architecting PDF...' : `Download ${cvFacts.contact.name || 'CV'}`}
            </>
          )}
        </PDFDownloadLink>
      </div>
      
      {/* Paper Prototyping Container */}
      <div className="relative group perspective-1000">
        <div className="absolute inset-x-0 -bottom-10 h-20 bg-black/40 blur-3xl opacity-20 -z-10 group-hover:opacity-40 transition-opacity"></div>
        <div 
          className="bg-white shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-slate-200 text-slate-900 text-left transition-transform duration-500 origin-top group-hover:-rotate-x-1"
          style={{
            width: '210mm',
            minHeight: '297mm',
            padding: '24mm',
            fontFamily: "'Inter', 'Calibri', 'Segoe UI', sans-serif"
          }}
        >
      {/* Header */}
      <header className="text-center mb-8">
        <h1 className="font-bold leading-tight" style={{ fontSize: '22pt' }}>
          {cvFacts.contact.name || "Candidate Name"}
        </h1>
        {cvFacts.contact.title && (
          <p className="font-bold mt-1" style={{ fontSize: '11pt' }}>
            {cvFacts.contact.title}
          </p>
        )}
        <p className="mt-2 text-slate-700" style={{ fontSize: '10.5pt' }}>
          {contactText}
        </p>
      </header>

      {/* Professional Summary */}
      <section className="mb-6">
        <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
          Professional Summary
        </h2>
        <p className="mt-2 text-justify" style={{ fontSize: '10.5pt', lineHeight: '1.4' }}>
          {tailoredSummary}
        </p>
      </section>

      {/* Core Technical Skills */}
      {cvFacts.tools && cvFacts.tools.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Core Technical Skills
          </h2>
          <p className="mt-2" style={{ fontSize: '10.5pt' }}>
            {cvFacts.tools.join(", ")}
          </p>
        </section>
      )}

      {/* Professional Experience */}
      <section className="mb-6">
        <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
          Professional Experience
        </h2>
        <div className="mt-3 space-y-5">
          {cvFacts.roles.map((role, idx) => (
            <div key={idx}>
              <div className="flex justify-between items-baseline underline-offset-4">
                <h3 className="font-bold text-slate-900" style={{ fontSize: '11pt' }}>{role.title}</h3>
                <span className="font-bold text-slate-600" style={{ fontSize: '10pt' }}>{role.duration}</span>
              </div>
              <p className="font-bold italic text-slate-700 mt-0.5" style={{ fontSize: '10.5pt' }}>{role.company}</p>
              <ul className="mt-2 space-y-1">
                {getBulletsForRole(role).map((bullet, bIdx) => (
                  <li key={bIdx} className="flex gap-2 text-slate-800" style={{ fontSize: '10pt' }}>
                    <span className="flex-shrink-0">—</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Key Projects */}
      {cvFacts.projects && cvFacts.projects.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Key Projects
          </h2>
          <div className="mt-3 space-y-4">
            {cvFacts.projects.map((proj, idx) => (
              <div key={idx}>
                <div className="flex justify-between items-baseline">
                  <h3 className="font-bold" style={{ fontSize: '11pt' }}>{proj.name}</h3>
                  {proj.link && <span className="text-blue-700 underline" style={{ fontSize: '9pt' }}>{proj.link}</span>}
                </div>
                <p style={{ fontSize: '10.5pt' }}>{proj.description}</p>
                {proj.tech_stack && proj.tech_stack.length > 0 && (
                  <p className="mt-1 font-bold text-slate-500" style={{ fontSize: '9pt' }}>
                    Stack: {proj.tech_stack.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {cvFacts.education && cvFacts.education.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Education
          </h2>
          <div className="mt-3 space-y-3">
            {cvFacts.education.map((edu, idx) => (
              <div key={idx} className="flex justify-between items-baseline">
                <div>
                  <h3 className="font-bold" style={{ fontSize: '11pt' }}>{edu.degree}</h3>
                  <p style={{ fontSize: '10.5pt' }}>
                    <span className="italic text-slate-600 font-medium">{edu.institution}</span>
                    {edu.grade && <span className="italic text-slate-500 ml-2"> — {edu.grade}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-600" style={{ fontSize: '10pt' }}>
                    {edu.start_date} {edu.start_date && edu.end_date ? "–" : ""} {edu.end_date}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications */}
      {cvFacts.certifications && cvFacts.certifications.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Certifications
          </h2>
          <ul className="mt-2 space-y-1">
            {cvFacts.certifications.map((cert, idx) => (
              <li key={idx} className="flex gap-2" style={{ fontSize: '10.5pt' }}>
                <span className="flex-shrink-0">—</span>
                <span>{cert}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
        </div>
      </div>
    </div>
  );
};

export default CVPreview;
