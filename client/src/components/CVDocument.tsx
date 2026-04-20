import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import type { 
  CVRole, 
  CVFacts, 
  ImprovedBullet 
} from './AnalysisResult';

const styles = StyleSheet.create({
  page: {
    padding: '20mm',
    fontFamily: 'Helvetica',
    fontSize: 10.5,
    color: '#0f172a',
  },
  header: {
    marginBottom: 24,
    textAlign: 'center',
  },
  name: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 22,
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
    marginBottom: 4,
  },
  contact: {
    fontSize: 10.5,
    color: '#334155',
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    borderBottomWidth: 1,
    borderBottomColor: '#cbd5e1',
    paddingBottom: 2,
    marginBottom: 8,
  },
  textJustify: {
    textAlign: 'justify',
    lineHeight: 1.4,
  },
  experienceItem: {
    marginBottom: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  roleTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
  },
  duration: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10,
    color: '#475569',
  },
  company: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10.5,
    color: '#334155',
    marginTop: 2,
    marginBottom: 4,
  },
  bulletPoint: {
    flexDirection: 'row',
    marginBottom: 2,
    paddingLeft: 4,
  },
  bulletSign: {
    width: 12,
    fontSize: 10,
  },
  bulletText: {
    flex: 1,
    fontSize: 10,
    color: '#1e293b',
  },
  projectItem: {
    marginBottom: 10,
  },
  projectLink: {
    fontSize: 9,
    color: '#1d4ed8',
    textDecoration: 'underline',
  },
  projectStack: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    color: '#64748b',
    marginTop: 2,
  },
  educationItem: {
    marginBottom: 8,
  },
  eduMain: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
  },
  eduSub: {
    fontSize: 10.5,
    color: '#475569',
    marginTop: 2,
  },
  coursework: {
    fontSize: 9.5,
    color: '#475569',
    marginTop: 3,
  },
  courseworkLabel: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.5,
    color: '#64748b',
  },
});

interface CVDocumentProps {
  cvFacts: CVFacts;
  improvedBullets: ImprovedBullet[];
  tailoredSummary: string;
  targetRole?: string;
  seniorityLevel?: string;
}

const CVDocument = ({ cvFacts, improvedBullets, tailoredSummary, targetRole, seniorityLevel }: CVDocumentProps) => {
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

  // Reusable section renderers
  const renderEducation = () => (
    cvFacts.education && cvFacts.education.length > 0 ? (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Education</Text>
        {cvFacts.education.map((edu, idx) => (
          <View key={idx} style={styles.educationItem}>
            <View style={styles.rowBetween}>
              <Text style={styles.eduMain}>{edu.degree}</Text>
              <Text style={styles.duration}>
                {edu.start_date} {edu.start_date && edu.end_date ? "–" : ""} {edu.end_date}
              </Text>
            </View>
            <Text style={styles.eduSub}>
              {edu.institution}{edu.grade ? ` — ${edu.grade}` : ''}
            </Text>
            {/* Relevant Coursework */}
            {edu.coursework && edu.coursework.filter(Boolean).length > 0 && (
              <Text style={styles.coursework}>
                <Text style={styles.courseworkLabel}>Relevant Coursework: </Text>
                {edu.coursework.filter(Boolean).join(", ")}
              </Text>
            )}
          </View>
        ))}
      </View>
    ) : null
  );

  const renderProjects = () => (
    cvFacts.projects && cvFacts.projects.length > 0 ? (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {isGraduateTrainee ? 'Academic Projects' : 'Key Projects'}
        </Text>
        {cvFacts.projects.map((proj, idx) => (
          <View key={idx} style={styles.projectItem}>
            <View style={styles.rowBetween}>
              <Text style={styles.roleTitle}>{proj.name}</Text>
              {proj.link && <Text style={styles.projectLink}>{proj.link}</Text>}
            </View>
            <Text style={{ fontSize: 10.5 }}>{proj.description}</Text>
            {proj.tech_stack && proj.tech_stack.length > 0 && (
              <Text style={styles.projectStack}>Stack: {proj.tech_stack.join(", ")}</Text>
            )}
          </View>
        ))}
      </View>
    ) : null
  );

  const renderSkills = () => (
    cvFacts.tools && cvFacts.tools.length > 0 ? (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Core Technical Skills</Text>
        <Text style={{ fontSize: 10.5 }}>{cvFacts.tools.join(", ")}</Text>
      </View>
    ) : null
  );

  const renderExperience = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Professional Experience</Text>
      {cvFacts.roles.map((role, idx) => (
        <View key={idx} style={styles.experienceItem}>
          <View style={styles.rowBetween}>
            <Text style={styles.roleTitle}>{role.title}</Text>
            <Text style={styles.duration}>{role.duration}</Text>
          </View>
          <Text style={styles.company}>{role.company}</Text>
          {getBulletsForRole(role).map((bullet, bIdx) => (
            <View key={bIdx} style={styles.bulletPoint}>
              <Text style={styles.bulletSign}>—</Text>
              <Text style={styles.bulletText}>{bullet}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );

  const renderCertifications = () => (
    cvFacts.certifications && cvFacts.certifications.length > 0 ? (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Certifications</Text>
        {cvFacts.certifications.map((cert, idx) => (
          <View key={idx} style={styles.bulletPoint}>
            <Text style={styles.bulletSign}>—</Text>
            <Text style={styles.bulletText}>{cert}</Text>
          </View>
        ))}
      </View>
    ) : null
  );

  return (
    <Document title={`${cvFacts.contact.name || 'Candidate'}-Optimized-CV`}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.name}>{cvFacts.contact.name || "Candidate Name"}</Text>
          {cvFacts.contact.title && <Text style={styles.title}>{cvFacts.contact.title}</Text>}
          <Text style={styles.contact}>{contactText}</Text>
        </View>

        {/* Professional Statement / Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{summaryLabel}</Text>
          <Text style={[styles.textJustify, { fontSize: 10.5 }]}>{tailoredSummary}</Text>
        </View>

        {/* === Graduate Trainee Order: Education → Academic Projects → Skills → Experience === */}
        {isGraduateTrainee ? (
          <>
            {renderEducation()}
            {renderProjects()}
            {renderSkills()}
            {renderExperience()}
          </>
        ) : (
          <>
            {/* === Standard Order: Skills → Experience → Projects → Education === */}
            {renderSkills()}
            {renderExperience()}
            {renderProjects()}
            {renderEducation()}
          </>
        )}

        {/* Certifications (always last) */}
        {renderCertifications()}
      </Page>
    </Document>
  );
};

export default CVDocument;
