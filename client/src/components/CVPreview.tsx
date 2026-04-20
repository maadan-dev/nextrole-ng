import { useState, useEffect } from 'react';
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
  targetRole?: string;
  seniorityLevel?: string;
}

const Editable = ({ 
  value, 
  onSave, 
  className = "", 
  multiline = false,
  style = {}
}: {
  value: string;
  onSave: (val: string) => void;
  className?: string;
  multiline?: boolean;
  style?: React.CSSProperties;
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [currValue, setCurrValue] = useState(value);

  // Sync with value if it changes from outside (e.g. reset)
  useEffect(() => {
    setCurrValue(value);
  }, [value]);

  const handleBlur = () => {
    setIsEditing(false);
    if (currValue !== value) {
      onSave(currValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!multiline && e.key === 'Enter') {
      handleBlur();
    }
    if (e.key === 'Escape') {
      setCurrValue(value);
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return multiline ? (
      <textarea
        autoFocus
        value={currValue}
        onChange={(e) => setCurrValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={`w-full p-1 bg-brand-50 border-2 border-brand-200 rounded focus:outline-none focus:border-brand-500 font-sans ${className}`}
        style={{ ...style, resize: 'vertical' }}
      />
    ) : (
      <input
        autoFocus
        value={currValue}
        onChange={(e) => setCurrValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={`w-full p-1 bg-brand-50 border-2 border-brand-200 rounded focus:outline-none focus:border-brand-500 font-sans ${className}`}
        style={style}
      />
    );
  }

  return (
    <div 
      onClick={() => setIsEditing(true)}
      className={`relative group/item cursor-text hover:bg-brand-50/50 rounded -m-1 p-1 transition-colors ${className}`}
      style={style}
    >
      {value || <span className="text-gray-300 italic font-normal">Empty</span>}
      <span className="material-symbols-outlined text-[16px] absolute -right-6 top-1/2 -translate-y-1/2 opacity-0 group-hover/item:opacity-40 text-brand-600 pointer-events-none font-normal">edit</span>
    </div>
  );
};

const CVPreview = ({ cvFacts, improvedBullets, tailoredSummary, targetRole, seniorityLevel }: CVPreviewProps) => {
  const isGraduateTrainee = targetRole === 'graduate-trainee';

  // Seniority-aware summary label
  const getSummaryLabel = () => {
    if (isGraduateTrainee) return 'Professional Statement';
    if (seniorityLevel) {
      const level = seniorityLevel.toLowerCase();
      if (level.includes('senior') || level.includes('executive') || level.includes('director') || level.includes('lead')) return 'Executive Summary';
    }
    return 'Professional Summary';
  };
  const summaryLabel = getSummaryLabel();
  // Live UI state
  const [draftFacts, setDraftFacts] = useState(cvFacts);
  const [draftBullets, setDraftBullets] = useState(improvedBullets);
  const [draftSummary, setDraftSummary] = useState(tailoredSummary);

  // PDF generation state (syncs on blur)
  const [pdfFacts, setPdfFacts] = useState(cvFacts);
  const [pdfBullets, setPdfBullets] = useState(improvedBullets);
  const [pdfSummary, setPdfSummary] = useState(tailoredSummary);

  const [isOriginal, setIsOriginal] = useState(true);

  const handleReset = () => {
    setDraftFacts(cvFacts);
    setDraftBullets(improvedBullets);
    setDraftSummary(tailoredSummary);
    setPdfFacts(cvFacts);
    setPdfBullets(improvedBullets);
    setPdfSummary(tailoredSummary);
    setIsOriginal(true);
  };

  const fileName = draftFacts.contact.name 
    ? `${draftFacts.contact.name.replace(/\s+/g, '-').toLowerCase()}-optimized-cv.pdf`
    : 'optimized-cv.pdf';

  // Helper to get bullets for a role
  const normalizeStr = (str: string) => str.toLowerCase().replace(/\s+/g, " ").trim();

  const getTailoredBullets = (role: CVRole) => {
    const roleKey = `${role.title} @ ${role.company}`;
    return draftBullets.filter(b => {
      if (normalizeStr(b.role) === normalizeStr(roleKey)) return true;
      const normalizedBulletRole = normalizeStr(b.role);
      const normalizedTitle = normalizeStr(role.title);
      const normalizedCompany = normalizeStr(role.company);
      return (
        normalizedBulletRole.includes(normalizedTitle) &&
        normalizedBulletRole.includes(normalizedCompany)
      );
    });
  };

  const contactText = [
    draftFacts.contact.location,
    draftFacts.contact.phone,
    draftFacts.contact.email,
    draftFacts.contact.portfolio,
    draftFacts.contact.linkedin
  ].filter(Boolean).join(" | ");

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex justify-end items-center gap-4 mb-8">
        {!isOriginal && (
          <button 
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-3 text-sm font-bold text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-xl transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-xl">restart_alt</span>
            Reset to Original
          </button>
        )}
        <PDFDownloadLink
          document={
            <CVDocument 
              cvFacts={pdfFacts} 
              improvedBullets={pdfBullets} 
              tailoredSummary={pdfSummary}
              targetRole={targetRole}
              seniorityLevel={seniorityLevel}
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
              {loading ? 'Architecting PDF...' : `Download ${draftFacts.contact.name || 'CV'}`}
            </>
          )}
        </PDFDownloadLink>
      </div>
      
      {/* Paper Prototyping Container */}
      <div className="relative group w-full flex justify-center px-4 lg:px-0">
        <div className="absolute inset-x-0 -bottom-10 h-20 bg-black/40 blur-3xl opacity-20 -z-10 group-hover:opacity-40 transition-opacity"></div>
        <div 
          className="bg-white shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-slate-200 text-slate-900 text-left transition-all duration-500 origin-top w-full max-w-[210mm] min-h-[297mm] p-6 lg:p-[24mm]"
          style={{
            fontFamily: "'Inter', 'Calibri', 'Segoe UI', sans-serif"
          }}
        >
      {/* Header */}
      <header className="text-center mb-8">
        <h1 className="font-bold leading-tight" style={{ fontSize: '22pt' }}>
          <Editable 
            value={draftFacts.contact.name || "Candidate Name"} 
            onSave={(val) => {
              const next = { ...draftFacts, contact: { ...draftFacts.contact, name: val } };
              setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
            }} 
            className="inline-block"
          />
        </h1>
        <div className="flex justify-center mt-1">
          <Editable 
            value={draftFacts.contact.title || "Job Title"} 
            onSave={(val) => {
              const next = { ...draftFacts, contact: { ...draftFacts.contact, title: val } };
              setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
            }} 
            className="font-bold inline-block"
            style={{ fontSize: '11pt' }}
          />
        </div>
        <p className="mt-2 text-slate-700 flex justify-center gap-1" style={{ fontSize: '10.5pt' }}>
          <Editable 
            value={contactText} 
            onSave={(val) => {
              // This is a complex one as it's a joined string. 
              // We'll just allow editing the whole line for simplicity in this demo, 
              // but ideally we'd edit individual fields.
              const parts = val.split(" | ");
              const next = { ...draftFacts, contact: { 
                ...draftFacts.contact, 
                location: parts[0] || "",
                phone: parts[1] || "",
                email: parts[2] || "",
                portfolio: parts[3] || "",
                linkedin: parts[4] || ""
              } };
              setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
            }} 
          />
        </p>
      </header>

      {/* === SECTION: Professional Summary / Statement === */}
      <section className="mb-6">
        <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
          {summaryLabel}
        </h2>
        <div className="mt-2 text-justify" style={{ fontSize: '10.5pt', lineHeight: '1.4' }}>
          <Editable 
            value={draftSummary} 
            multiline 
            onSave={(val) => {
              setDraftSummary(val); setPdfSummary(val); setIsOriginal(false);
            }} 
          />
        </div>
      </section>

      {/* === Graduate Trainee: Education FIRST === */}
      {isGraduateTrainee && draftFacts.education && draftFacts.education.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Education
          </h2>
          <div className="mt-3 space-y-3">
            {draftFacts.education.map((edu, idx) => (
              <div key={idx}>
                <div className="flex justify-between items-baseline">
                  <div>
                    <h3 className="font-bold" style={{ fontSize: '11pt' }}>
                      <Editable 
                        value={edu.degree} 
                        onSave={(val) => {
                          const newEdu = [...draftFacts.education];
                          newEdu[idx] = { ...edu, degree: val };
                          const next = { ...draftFacts, education: newEdu };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </h3>
                    <div style={{ fontSize: '10.5pt' }}>
                      <span className="italic text-slate-600 font-medium">
                        <Editable 
                          value={edu.institution} 
                          onSave={(val) => {
                            const newEdu = [...draftFacts.education];
                            newEdu[idx] = { ...edu, institution: val };
                            const next = { ...draftFacts, education: newEdu };
                            setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                          }} 
                          className="inline-block"
                        />
                      </span>
                      {edu.grade && (
                         <span className="italic text-slate-500 ml-2 flex inline-flex gap-1">
                          — 
                          <Editable 
                            value={edu.grade} 
                            onSave={(val) => {
                              const newEdu = [...draftFacts.education];
                              newEdu[idx] = { ...edu, grade: val };
                              const next = { ...draftFacts, education: newEdu };
                              setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                            }} 
                          />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-600" style={{ fontSize: '10pt' }}>
                      <Editable 
                        value={`${edu.start_date} ${edu.start_date && edu.end_date ? "–" : ""} ${edu.end_date}`} 
                        onSave={(val) => {
                          const parts = val.split(/[–-]/);
                          const newEdu = [...draftFacts.education];
                          newEdu[idx] = { ...edu, start_date: parts[0]?.trim() || "", end_date: parts[1]?.trim() || "" };
                          const next = { ...draftFacts, education: newEdu };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </div>
                  </div>
                </div>
                {/* Relevant Coursework */}
                {edu.coursework && edu.coursework.filter(Boolean).length > 0 && (
                  <div className="mt-1.5 text-slate-600" style={{ fontSize: '9.5pt' }}>
                    <span className="font-bold text-slate-500">Relevant Coursework: </span>
                    <Editable
                      value={edu.coursework.filter(Boolean).join(", ")}
                      onSave={(val) => {
                        const newEdu = [...draftFacts.education];
                        newEdu[idx] = { ...edu, coursework: val.split(",").map(c => c.trim()).filter(Boolean) };
                        const next = { ...draftFacts, education: newEdu };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }}
                      className="inline"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === Graduate Trainee: Academic Projects SECOND === */}
      {isGraduateTrainee && draftFacts.projects && draftFacts.projects.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Academic Projects
          </h2>
          <div className="mt-3 space-y-4">
            {draftFacts.projects.map((proj, idx) => (
              <div key={idx}>
                <div className="flex justify-between items-baseline">
                  <h3 className="font-bold" style={{ fontSize: '11pt' }}>
                    <Editable 
                      value={proj.name} 
                      onSave={(val) => {
                        const newProjs = [...draftFacts.projects];
                        newProjs[idx] = { ...proj, name: val };
                        const next = { ...draftFacts, projects: newProjs };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }} 
                    />
                  </h3>
                  {proj.link && (
                    <span className="text-blue-700 underline" style={{ fontSize: '9pt' }}>
                      <Editable 
                        value={proj.link} 
                        onSave={(val) => {
                          const newProjs = [...draftFacts.projects];
                          newProjs[idx] = { ...proj, link: val };
                          const next = { ...draftFacts, projects: newProjs };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '10.5pt' }}>
                  <Editable 
                    value={proj.description} 
                    multiline
                    onSave={(val) => {
                      const newProjs = [...draftFacts.projects];
                      newProjs[idx] = { ...proj, description: val };
                      const next = { ...draftFacts, projects: newProjs };
                      setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                    }} 
                  />
                </div>
                {proj.tech_stack && proj.tech_stack.length > 0 && (
                  <div className="mt-1 font-bold text-slate-500 flex gap-1" style={{ fontSize: '9pt' }}>
                    <span>Stack:</span>
                    <Editable 
                      value={proj.tech_stack.join(", ")} 
                      onSave={(val) => {
                        const newProjs = [...draftFacts.projects];
                        newProjs[idx] = { ...proj, tech_stack: val.split(",").map(s => s.trim()).filter(Boolean) };
                        const next = { ...draftFacts, projects: newProjs };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }} 
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === Core Technical Skills === */}
      {draftFacts.tools && draftFacts.tools.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Core Technical Skills
          </h2>
          <div className="mt-2" style={{ fontSize: '10.5pt' }}>
            <Editable 
              value={draftFacts.tools.join(", ")} 
              onSave={(val) => {
                const next = { ...draftFacts, tools: val.split(",").map(t => t.trim()).filter(Boolean) };
                setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
              }} 
            />
          </div>
        </section>
      )}

      {/* === Professional Experience === */}
      <section className="mb-6">
        <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
          Professional Experience
        </h2>
        <div className="mt-3 space-y-5">
          {draftFacts.roles.map((role, idx) => (
            <div key={idx}>
              <div className="flex justify-between items-baseline underline-offset-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900" style={{ fontSize: '11pt' }}>
                    <Editable 
                      value={role.title} 
                      onSave={(val) => {
                        const oldKey = `${role.title} @ ${role.company}`;
                        const newRoles = [...draftFacts.roles];
                        newRoles[idx] = { ...role, title: val };
                        const newKey = `${val} @ ${role.company}`;
                        const nextFacts = { ...draftFacts, roles: newRoles };
                        const nextBullets = draftBullets.map(b => b.role === oldKey ? { ...b, role: newKey } : b);
                        setDraftFacts(nextFacts); setPdfFacts(nextFacts);
                        setDraftBullets(nextBullets); setPdfBullets(nextBullets);
                        setIsOriginal(false);
                      }} 
                    />
                  </h3>
                  {getTailoredBullets(role).length === 0 && role.original_bullets.length > 0 && (
                    <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-200 rounded text-[7pt] font-bold uppercase tracking-wider print:hidden select-none">
                      Original bullets
                    </span>
                  )}
                </div>
                <span className="font-bold text-slate-600" style={{ fontSize: '10pt' }}>
                  <Editable 
                    value={role.duration} 
                    onSave={(val) => {
                      const newRoles = [...draftFacts.roles];
                      newRoles[idx] = { ...role, duration: val };
                      const next = { ...draftFacts, roles: newRoles };
                      setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                    }} 
                  />
                </span>
              </div>
              <div className="font-bold italic text-slate-700 mt-0.5" style={{ fontSize: '10.5pt' }}>
                <Editable 
                  value={role.company} 
                  onSave={(val) => {
                    const oldKey = `${role.title} @ ${role.company}`;
                    const newRoles = [...draftFacts.roles];
                    newRoles[idx] = { ...role, company: val };
                    const newKey = `${role.title} @ ${val}`;
                    const nextFacts = { ...draftFacts, roles: newRoles };
                    const nextBullets = draftBullets.map(b => b.role === oldKey ? { ...b, role: newKey } : b);
                    setDraftFacts(nextFacts); setPdfFacts(nextFacts);
                    setDraftBullets(nextBullets); setPdfBullets(nextBullets);
                    setIsOriginal(false);
                  }} 
                />
              </div>
              <ul className="mt-2 space-y-1">
                {(getTailoredBullets(role).length > 0 
                  ? getTailoredBullets(role).map(b => b.bullet) 
                  : role.original_bullets
                ).map((bullet, bIdx) => (
                  <li key={bIdx} className="flex gap-2 text-slate-800" style={{ fontSize: '10pt' }}>
                    <span className="flex-shrink-0">—</span>
                    <Editable 
                      value={bullet} 
                      multiline
                      onSave={(val) => {
                        const tailored = getTailoredBullets(role);
                        if (tailored.length > 0) {
                          const targetBulletObj = tailored[bIdx];
                          const nextBullets = draftBullets.map(b => 
                            b === targetBulletObj ? { ...b, bullet: val } : b
                          );
                          setDraftBullets(nextBullets); setPdfBullets(nextBullets);
                        } else {
                          const newRoles = [...draftFacts.roles];
                          const newOriginalBullets = [...role.original_bullets];
                          newOriginalBullets[bIdx] = val;
                          newRoles[idx] = { ...role, original_bullets: newOriginalBullets };
                          const next = { ...draftFacts, roles: newRoles };
                          setDraftFacts(next); setPdfFacts(next);
                        }
                        setIsOriginal(false);
                      }} 
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* === Non-Graduate: Key Projects (after Experience) === */}
      {!isGraduateTrainee && draftFacts.projects && draftFacts.projects.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Key Projects
          </h2>
          <div className="mt-3 space-y-4">
            {draftFacts.projects.map((proj, idx) => (
              <div key={idx}>
                <div className="flex justify-between items-baseline">
                  <h3 className="font-bold" style={{ fontSize: '11pt' }}>
                    <Editable 
                      value={proj.name} 
                      onSave={(val) => {
                        const newProjs = [...draftFacts.projects];
                        newProjs[idx] = { ...proj, name: val };
                        const next = { ...draftFacts, projects: newProjs };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }} 
                    />
                  </h3>
                  {proj.link && (
                    <span className="text-blue-700 underline" style={{ fontSize: '9pt' }}>
                      <Editable 
                        value={proj.link} 
                        onSave={(val) => {
                          const newProjs = [...draftFacts.projects];
                          newProjs[idx] = { ...proj, link: val };
                          const next = { ...draftFacts, projects: newProjs };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '10.5pt' }}>
                  <Editable 
                    value={proj.description} 
                    multiline
                    onSave={(val) => {
                      const newProjs = [...draftFacts.projects];
                      newProjs[idx] = { ...proj, description: val };
                      const next = { ...draftFacts, projects: newProjs };
                      setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                    }} 
                  />
                </div>
                {proj.tech_stack && proj.tech_stack.length > 0 && (
                  <div className="mt-1 font-bold text-slate-500 flex gap-1" style={{ fontSize: '9pt' }}>
                    <span>Stack:</span>
                    <Editable 
                      value={proj.tech_stack.join(", ")} 
                      onSave={(val) => {
                        const newProjs = [...draftFacts.projects];
                        newProjs[idx] = { ...proj, tech_stack: val.split(",").map(s => s.trim()).filter(Boolean) };
                        const next = { ...draftFacts, projects: newProjs };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }} 
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === Non-Graduate: Education (after Experience + Projects) === */}
      {!isGraduateTrainee && draftFacts.education && draftFacts.education.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Education
          </h2>
          <div className="mt-3 space-y-3">
            {draftFacts.education.map((edu, idx) => (
              <div key={idx}>
                <div className="flex justify-between items-baseline">
                  <div>
                    <h3 className="font-bold" style={{ fontSize: '11pt' }}>
                      <Editable 
                        value={edu.degree} 
                        onSave={(val) => {
                          const newEdu = [...draftFacts.education];
                          newEdu[idx] = { ...edu, degree: val };
                          const next = { ...draftFacts, education: newEdu };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </h3>
                    <div style={{ fontSize: '10.5pt' }}>
                      <span className="italic text-slate-600 font-medium">
                        <Editable 
                          value={edu.institution} 
                          onSave={(val) => {
                            const newEdu = [...draftFacts.education];
                            newEdu[idx] = { ...edu, institution: val };
                            const next = { ...draftFacts, education: newEdu };
                            setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                          }} 
                          className="inline-block"
                        />
                      </span>
                      {edu.grade && (
                         <span className="italic text-slate-500 ml-2 flex inline-flex gap-1">
                          — 
                          <Editable 
                            value={edu.grade} 
                            onSave={(val) => {
                              const newEdu = [...draftFacts.education];
                              newEdu[idx] = { ...edu, grade: val };
                              const next = { ...draftFacts, education: newEdu };
                              setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                            }} 
                          />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-600" style={{ fontSize: '10pt' }}>
                      <Editable 
                        value={`${edu.start_date} ${edu.start_date && edu.end_date ? "–" : ""} ${edu.end_date}`} 
                        onSave={(val) => {
                          const parts = val.split(/[–-]/);
                          const newEdu = [...draftFacts.education];
                          newEdu[idx] = { ...edu, start_date: parts[0]?.trim() || "", end_date: parts[1]?.trim() || "" };
                          const next = { ...draftFacts, education: newEdu };
                          setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                        }} 
                      />
                    </div>
                  </div>
                </div>
                {/* Relevant Coursework */}
                {edu.coursework && edu.coursework.filter(Boolean).length > 0 && (
                  <div className="mt-1.5 text-slate-600" style={{ fontSize: '9.5pt' }}>
                    <span className="font-bold text-slate-500">Relevant Coursework: </span>
                    <Editable
                      value={edu.coursework.filter(Boolean).join(", ")}
                      onSave={(val) => {
                        const newEdu = [...draftFacts.education];
                        newEdu[idx] = { ...edu, coursework: val.split(",").map(c => c.trim()).filter(Boolean) };
                        const next = { ...draftFacts, education: newEdu };
                        setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                      }}
                      className="inline"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === Certifications === */}
      {draftFacts.certifications && draftFacts.certifications.length > 0 && (
        <section className="mb-6">
          <h2 className="uppercase font-bold mb-1 border-b border-slate-300" style={{ fontSize: '9pt', letterSpacing: '0.15em' }}>
            Certifications
          </h2>
          <ul className="mt-2 space-y-1">
            {draftFacts.certifications.map((cert, idx) => (
              <li key={idx} className="flex gap-2" style={{ fontSize: '10.5pt' }}>
                <span className="flex-shrink-0">—</span>
                <Editable 
                  value={cert} 
                  onSave={(val) => {
                    const nextCerts = [...draftFacts.certifications];
                    nextCerts[idx] = val;
                    const next = { ...draftFacts, certifications: nextCerts };
                    setDraftFacts(next); setPdfFacts(next); setIsOriginal(false);
                  }} 
                />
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
