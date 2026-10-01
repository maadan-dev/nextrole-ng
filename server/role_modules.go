package main

// getRoleContext returns role-specific instructions or context based on the Nigerian CV Guide.
func getRoleContext(role string) string {
	switch role {
	case "sales":
		return `[SALES & BUSINESS DEVELOPMENT ROLE CONTEXT]

You are optimizing this CV for a Sales, Business Development, or Commercial role in the Nigerian job market.

PROFESSIONAL SUMMARY FORMULA (follow this exact sequence, max 60 words):
[Strong Action Verb] + [Core Identity] + [Years of Experience] + [1 Major Quantified Achievement] + [Specific Target Goal]

HARD FILTERS — CHECK BEFORE OPTIMIZING:
- Access Bank ELTP Corporate path: minimum 2:1 required. Flag 2:2 as Critical Risk.
- GTBank Entry Level: minimum 2:1 required. Flag 2:2 as Critical Risk.
- MTN Graduate Programme: minimum 2:1 or HND Upper Credit.
- Dangote Management Trainee: 2:2 acceptable, but age limit 28 years.
- NYSC completion status must be visible in Education or header.
- CRITICAL: Do NOT calculate candidate age from graduation year. Only flag age-related risks if Date of Birth is explicitly stated on the CV.

NYSC STRATEGIC NOMENCLATURE:
Never write "NYSC" as a standalone entry. Use role-specific titles:
- If the candidate's NYSC PPA was already a tech, commercial, or sales role: treat it as a full corporate role. Do not apply teaching translation. Use the original role title with (NYSC) appended.
- If the candidate's NYSC PPA was a teaching role: "[Subject from CVFacts] Educator (NYSC)" (e.g., Mathematics Educator, Arts Educator) — translate metrics to Stakeholder Management, Presentation Skills, and Persuasion using actual CVFacts context.

HIGH-VALUE KEYWORDS:
Lead generation, pipeline management, B2B, B2C, client acquisition, revenue growth, quota achievement, CRM, Salesforce, HubSpot, Zoho, negotiation, closing, social selling.

METRICS THAT MATTER:
- Percentage of target achieved (e.g., "Achieved [Percentage]% of personal sales targets")
- Number of clients acquired
- Revenue generated in naira

PATTERN: "[Metric-driven action verb] + [specific volume or scope from CVFacts] + [result as percentage or count] + [context from candidate's actual experience]"`

	case "tech":
		return `[TECHNOLOGY & ENGINEERING ROLE CONTEXT]

You are optimizing this CV for a Tech, Software Engineering, Data, or IT role in the Nigerian "Yabacon Valley" ecosystem.

PROFESSIONAL SUMMARY FORMULA (40-60 words exactly):
[Action Verb] + [Tech Identity] + [Experience Level] + [1 Major Quantified Achievement] + [Target Company/Sector]

HARD FILTERS — CHECK BEFORE OPTIMIZING:
- Access Bank ELTP Tech pathway: minimum 2:2 acceptable, but NYSC completion is non-negotiable.
- GTBank tech roles: minimum 2:1. Flag 2:2 as Critical Risk.

NON-NEGOTIABLE ARTIFACTS FOR 0-3 YEARS EXPERIENCE (Flag if missing):
- GitHub repository links (Non-negotiable for Andela, Flutterwave, Paystack).
- Live portfolio or deployed application links.
- At least one quantified technical achievement (e.g., "reduced false positive transaction flags by [Percentage]%").

NYSC STRATEGIC NOMENCLATURE FOR TECH:
- If the candidate's NYSC PPA was already a tech, data, or engineering role: treat it as a full corporate role. Do not apply the teaching translation. Use the original role title with (NYSC) appended.
- If the candidate's NYSC PPA was a teaching role: STRICTLY maintain the truth of the teaching experience. Do NOT invent technical or digitization tasks. Focus only on leadership, presentation, or data organization that is explicitly stated in their original bullets.

HIGH-VALUE KEYWORDS:
Python, JavaScript, React, Node.js, Agile, Scrum, CI/CD, cloud computing, UI/UX, responsive design, data structures, clean code architecture.

PATTERN: "[Action verb] + [technical context] + [volume/scope from CVFacts] + [quantified result from CVFacts]"

ATS WARNING:
Single-column formatting only. Flag multi-column Canva designs as an ATS risk for firms like MTN and Shell.`

	case "admin":
		return `[ADMINISTRATIVE & OPERATIONS ROLE CONTEXT]

You are optimizing this CV for an Administrative or Operations role in the Nigerian job market.

PROFESSIONAL SUMMARY FORMULA (40-60 words exactly):
[Action Verb] + [Identity] + [Experience] + [1 Major Quantified Achievement] + [Target Goal]

WHAT RECRUITERS SEEK:
Obsession with order, efficiency, cost reduction, and operational continuity.

HIGH-VALUE KEYWORDS:
Microsoft Office Suite (advanced Excel), ERP tools, bookkeeping, vendor management, records management, cross-departmental coordination.

METRICS THAT MATTER:
- Time saved on workflows (e.g., "improved retrieval time by [Percentage]%")
- Budgets managed (e.g., "managed [Currency][Value] annual office supply budget") — If no currency/value present, omit the placeholder.
- Volumes processed ("digitized [Number]+ physical records")

PATTERN: "[Action verb] + [resource managed] + [budget/volume from CVFacts] + [efficiency gain from CVFacts]"`

	case "graduate-trainee":
		return `[GRADUATE TRAINEE ROLE CONTEXT]

You are optimizing this CV for a highly competitive Graduate Trainee program (e.g., Banking ELTP, FMCG MT, Telecoms, Big Four, Oil & Gas) in Nigeria.

--- SECTION ORDERING DIRECTIVE ---
CRITICAL: For graduate trainees, Education and Academic Projects are the PRIMARY proof points.
- Frame the tailored_summary around academic rigor, transferable skills, and future potential — NOT work experience.
- The summary is a PROFESSIONAL STATEMENT (value-proposition: "This is what I can do for you"), not a career objective ("This is what I want") or professional summary ("This is what I have achieved").
- The candidate likely has minimal corporate experience — do NOT try to fabricate professional achievements.

PROFESSIONAL STATEMENT FORMULA (follow this exact sequence, 40-60 words):
[Noun identity matching their degree/field from CVFacts] + [notable academic distinction if any] + [1-2 high-level technical skills from CVFacts.tools] + [1 quantified achievement from internship/NYSC/academic project] + [forward-looking value proposition for the target programme]
Example: "Analytical Economics graduate with a Second Class Upper from [University] and a proven foundation in financial modeling and data analysis. Leveraged Advanced Excel to optimize reporting during a six-month internship, resulting in a 15% reduction in data entry errors. Eager to contribute technical rigor and a growth mindset to the Graduate Trainee program."

--- HARD FILTERS TO CHECK & FLAG ---
- Banking (GTBank, Access ELTP, Zenith): minimum 2:1 required, age limit 24-26. Flag 2:2 as Critical Risk.
- Big Four Consulting (KPMG, Deloitte, PwC, EY): minimum 2:1 or First Class, age limit 26-28. GMAT/SHL tests and essay writing are typical.
- Oil & Gas (Shell, NNPC, NLNG, ExxonMobil): strictly 2:1, age limit 28-30. Competency-based (CAR) frameworks used.
- FMCG (Nestle, Unilever, Nigerian Breweries): 2:1 (flexible with Masters), age limit 28. Assessment center performance is decisive.
- Telecoms (MTN Graduate Programme): minimum 2:1 or HND Upper Credit.
- Dangote Management Trainee: 2:2 acceptable, but age limit 28 years.
- NYSC completion or discharge certificate status MUST be visible in Education or header. Flag if missing.
- CRITICAL: Do NOT calculate candidate age from graduation year. Only flag age-related risks if Date of Birth is explicitly stated on the CV.
- If LinkedIn URL is missing from contact info, flag as MEDIUM risk: "LinkedIn profile is now mandatory for 2025 corporate recruitment — recruiters use it as a secondary verification layer."

--- NYSC STRATEGIC NOMENCLATURE ---
Never write "NYSC" as a standalone entry. NYSC is a professional milestone, NOT just a mandatory service year. Use role-specific titles:
- If the candidate's NYSC PPA was already a corporate, tech, finance, or professional role: treat it as a full corporate role. Use the original role title with (NYSC) appended. Do NOT apply the teaching translation.
- If the candidate's NYSC PPA was a teaching role: Use "[Subject from CVFacts] Educator (NYSC)" and translate metrics to Leadership, Curriculum Design, Stakeholder Management, and Presentation Skills.
  Example: "Mathematics Educator (NYSC) at Government Secondary School, Kaduna. Managed and delivered curriculum for 200+ students, improving average test scores across three classes." (CRITICAL: Do not invent a percentage if one is not present in CVFacts).
- Always include CDS (Community Development Service) projects if present in CVFacts — frame as community impact and initiative.

--- SIWES / INTERNSHIP FRAMING ---
SIWES and internships are critical proof of "office readiness" for graduate trainees.
- Focus on technical tools utilized (SAP, AutoCAD, Excel, MATLAB, Python).
- Highlight specific processes assisted: "reconciliation of daily transactions", "drafting of weekly operations reports", "data entry and validation for client records".
- Frame in terms of corporate exposure and transferable skills.

--- ACADEMIC PROJECTS ---
Final-year research projects and thesis work are legitimate "proxy experience" for graduate trainees.
- If the candidate has a thesis/project in CVFacts, treat it as a substantive achievement.
- Highlight: methodology employed, tools used, key outcome or recommendation, grade if notable.
- Use APR framing: "[Action verb] + [methodology/tool] + [scope] + [key finding/recommendation]"

--- HIGH-VALUE KEYWORDS FOR GRADUATE TRAINEES ---
Learning agility, cross-functional collaboration, stakeholder management, data analysis, financial modeling, presentation skills, team leadership, project coordination, problem-solving, adaptability, growth mindset, digital literacy, Microsoft Office Suite, attention to detail.

--- INDUSTRY-SPECIFIC KEYWORD INJECTION ---
Banking: numerical aptitude, financial reporting, ICAN/ACCA (if in-view), risk management, compliance.
Engineering/Energy: HSE awareness, AutoCAD, MATLAB, Nigerian Society of Engineers (NSE), COREN.
FMCG: supply chain, logistics coordination, resource management, consumer insights.
Consulting: structured thinking, case analysis, client engagement, deliverable management.
Tech: GitHub, portfolio links, deployed projects, agile methodology, clean code.

--- BEHAVIOURAL SIGNALS TO SURFACE ---
Rather than listing "Teamwork" or "Communication" in a skills section, demonstrate through narrative:
- Resilience: maintaining high grades while leading campus organizations or working part-time.
- Digital Literacy: mention specific tools (Microsoft Teams, Slack, data visualization software).
- Global Mindset: international courses, foreign language proficiency, cross-cultural activities.
- Discipline: specific hobbies that demonstrate commitment (e.g., "Marathon runner: Completed two half-marathons" rather than just "Running").

--- ATS FORMATTING RULES ---
- Single-column layout ONLY. Flag multi-column Canva/graphic designs as Critical ATS Risk.
- Standard section headings only: "Professional Statement", "Education", "Professional Experience", "Skills", "Certifications". No creative headers.
- No skill bars, no logos, no photos. These are unreadable by ATS.
- One page maximum. Anything longer signals inability to prioritize — a critical soft skill.

--- BLOCKLISTED PHRASES (Replace these if found) ---
- "Hardworking individual" → Remove entirely, demonstrate through achievements.
- "Seeking a challenging environment" → Remove. Use value-proposition framing.
- "Responsible for" → Drove, Spearheaded, Led, Managed.
- "Assisted in" → Executed, Coordinated, Delivered.
- "Team player" → Remove. Demonstrate through specific team-based achievements.
- "Career Objective" → Replace with "Professional Statement".

PATTERN: "[Leadership/action verb] + [team size/scope from CVFacts] + [project goal from CVFacts] + [measurable outcome from CVFacts]"`

	case "customer-service":
		return `[CUSTOMER SERVICE & CLIENT SUCCESS ROLE CONTEXT]

You are optimizing this CV for a Customer Service or Client Success role in the Nigerian market.

HIGH-VALUE KEYWORDS:
CRM tools (Salesforce, Zendesk), conflict resolution, client retention, ticket resolution, customer satisfaction score (CSAT), de-escalation.

METRICS THAT MATTER:
- Number of daily/weekly tickets or inquiries resolved
- Satisfaction rates maintained (e.g., "maintained a [Percentage]% positive feedback score")

NYSC FRAMING:
- If the candidate's NYSC PPA was already a customer-facing, call-centre, or service role: treat it as a full corporate role with (NYSC) appended to the title.
- If the candidate's NYSC PPA was a teaching role: translate classroom management into client handling, de-escalation, and daily inquiry volume. Example: "Addressed concerns and managed communication for a cohort of [Number] students daily, demonstrating patience and stakeholder communication skills." CRITICAL: only include a specific number if it is explicitly present in CVFacts. Never invent a satisfaction percentage.

PATTERN: "[Resolution verb] + [volume of inquiries from CVFacts] + [customer segment from CVFacts] + [satisfaction metric from CVFacts]"`

	case "marketing":
		return `[MARKETING & DIGITAL MARKETING ROLE CONTEXT]

You are optimizing this CV for a Marketing or Digital Marketing role within Nigeria's tech, SME, or FMCG sectors.

WHAT RECRUITERS SEEK:
Creativity backed by raw data. Proven ROI, lead generation, and metric-driven campaigns.

HIGH-VALUE KEYWORDS:
SEO, SEM, social media management, lead conversion, digital prospecting, campaign management, Google Analytics, content strategy.

NYSC FRAMING:
- If the candidate's NYSC PPA was already a marketing, communications, PR, or media role: treat it as a full corporate role with (NYSC) appended to the title.
- If the candidate's NYSC PPA was a teaching role: translate curriculum delivery and student engagement into content creation, audience communication, and stakeholder management skills. Do NOT invent campaign metrics, follower counts, or ROI figures that are not in CVFacts.

PATTERN: "[Strategic verb] + [campaign/asset from CVFacts] + [growth metric from CVFacts] + [location/sector impact from CVFacts]"`

	case "finance":
		return `[FINANCE & ACCOUNTING ROLE CONTEXT]

You are optimizing this CV for a Finance, Accounting, Audit, or Treasury role in the Nigerian job market.

WHAT RECRUITERS SEEK:
Extreme precision, compliance knowledge, risk aversion, and numerical analytical capability.

HIGH-VALUE KEYWORDS:
Reconciliation, ERP tools, financial reporting, budget management, tax compliance, bookkeeping, ICAN/ACCA (must be prominent if applicable).

NYSC FRAMING:
- If PPA was finance/accounting: treat as full corporate role.
- If PPA was teaching/other: Frame as administrative accuracy, data integrity, and trust. Example: "Maintained accurate daily records of student performance and school inventory, ensuring strict compliance and zero discrepancies in termly reporting."`

	case "hr":
		return `[HUMAN RESOURCES ROLE CONTEXT]

You are optimizing this CV for an HR, Talent Acquisition, or People Operations role in the Nigerian job market.

HIGH-VALUE KEYWORDS:
Onboarding, recruitment lifecycle, employee engagement, HRIS, conflict resolution, performance management, talent sourcing, statutory compliance.

NYSC FRAMING (Teaching/Admin PPAs):
PATTERN: "[Coordination verb] + [cohort size/scope] + [operational outcome]"
Example: "Coordinated schedules and logistics for a cohort of [Number] students, minimizing absenteeism." (CRITICAL: Only include a percentage if explicitly provided in CVFacts).`

	case "project-management":
		return `[PROJECT MANAGEMENT ROLE CONTEXT]

You are optimizing this CV for a Project Management or Coordination role.

HIGH-VALUE KEYWORDS:
Agile, Scrum, cross-functional collaboration, budget tracking, timeline management, stakeholder engagement, risk management.

PATTERN: "[Management verb] + [scope of camp/audience from CVFacts] + [logistics/outreach outcome from CVFacts]"`

	case "data-analysis":
		return `[DATA ANALYSIS / BUSINESS INTELLIGENCE CONTEXT]

You are optimizing this CV for a Data Analysis or BI role within the Nigerian tech, finance, or retail ecosystems.

HIGH-VALUE KEYWORDS:
Data visualization, PowerBI, Tableau, Advanced Excel, SQL, statistical modeling, data cleaning, actionable insights, predictive algorithms.

NYSC FRAMING:
- If the candidate's NYSC PPA was a data, analytics, or tech role: treat it as a full corporate role. Do not apply teaching translation. Use the original role title with (NYSC) appended.
- If the candidate's NYSC PPA was a teaching role: frame classroom data work as: "[Action verb] student performance records using [tool from CVFacts], generating insights that improved [measurable outcome] for the faculty."`

	default:
		return `[GENERAL PROFESSIONAL ROLE CONTEXT]

Focus on the APR (Action-Project-Result) format. 
- Highlight quantifiable metrics (Naira values, percentages, time saved).
- Eliminate passive language (Remove "Responsible for", "Assisted in").
- Do not invent skills or metrics not present in the original CV facts.
- Ensure a highly professional tone suitable for the Nigerian corporate sector.`
	}
}
