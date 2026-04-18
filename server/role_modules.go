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

NYSC STRATEGIC NOMENCLATURE:
Never write "NYSC" as a standalone entry. Use role-specific titles:
- If PPA was tech/data/commercial: treat as a full corporate role using the original role title + (NYSC).
- If PPA was teaching: "STEM Educator (NYSC)" — translate metrics to Stakeholder Management, Presentation Skills, and Persuasion.

HIGH-VALUE KEYWORDS:
Lead generation, pipeline management, B2B, B2C, client acquisition, revenue growth, quota achievement, CRM, Salesforce, HubSpot, Zoho, negotiation, closing, social selling.

METRICS THAT MATTER:
- Percentage of target achieved (e.g., "Achieved [Percentage]% of personal sales targets")
- Number of clients acquired
- Revenue generated in naira

BEFORE/AFTER EXAMPLES:
PATTERN: "[Metric-driven action verb] + [specific volume or scope from CVFacts] + [result as percentage or count] + [NYSC context if applicable]"
For example: "Converted [Number]+ daily inquiries into confirmed purchases, exceeding weekly sales targets by [Percentage]% during NYSC deployment"

BLOCKLISTED PHRASES:
Replace "Responsible for" -> Drove, Spearheaded, Converted. Replace "Assisted in" -> Executed, Managed.`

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
- If PPA was tech/data/analytics: treat as a full corporate role using original title + (NYSC).
- If PPA was teaching: Frame as digitization. "Digitized student performance records, improving report generation efficiency by [Percentage]% for the faculty."

HIGH-VALUE KEYWORDS:
Python, JavaScript, React, Node.js, Agile, Scrum, CI/CD, cloud computing, UI/UX, responsive design, data structures, clean code architecture.

BEFORE/AFTER EXAMPLES:
PATTERN: "[Action verb] + [technical context] + [volume/scope] + [quantified result]"
For example: "Utilized [Tool Name] to resolve hardware/software issues for [Number]+ staff, decreasing ticket resolution time by [Percentage]%"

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
- Budgets managed (e.g., "managed [Currency][Value] annual office supply budget")
- Volumes processed ("digitized [Number]+ physical records")

BEFORE/AFTER EXAMPLES:
PATTERN: "[Action verb] + [resource managed] + [budget/volume] + [efficiency gain]"
For example: "Managed a [Currency][Value] annual budget, negotiating [Percentage]% discounts. Digitized [Number]+ records, increasing retrieval efficiency by [Percentage]%"

BLOCKLISTED PHRASES:
Replace "Responsible for" -> Drove, Spearheaded, Converted. Replace "Assisted in" -> Executed, Managed.`

	case "graduate-trainee":
		return `[GRADUATE TRAINEE ROLE CONTEXT]

You are optimizing this CV for a highly competitive Graduate Trainee program (e.g., Banking ELTP, FMCG MT, Telecoms) in Nigeria.

HARD FILTERS TO CHECK & FLAG:
- Minimum 2:1 required for almost all top programs (GTBank, Access ELTP Grad, MTN). Flag 2:2 as a critical risk unless applying to specific Tech/Retail tracks.
- Dangote Management Trainee: 2:2 acceptable, but age limit 28 years.
- NYSC completion status must be heavily prioritized and visible.

NON-NEGOTIABLE ARTIFACTS:
- Education must be moved to the TOP of the CV.
- Emphasize high GPAs, academic honors, relevant coursework, and capstone research projects.
- Highlight leadership in student unions, departmental associations, or NCCF (Nigerian Christian Corpers' Fellowship).

BEFORE/AFTER EXAMPLES:
PATTERN: "[Leadership verb] + [team size/scope] + [project goal] + [measurable outcome]"
For example: "Led a [Number]-person team to design a [Technology], presenting findings to a panel and achieving [Result]"`

	case "customer-service":
		return `[CUSTOMER SERVICE & CLIENT SUCCESS ROLE CONTEXT]

You are optimizing this CV for a Customer Service or Client Success role in the Nigerian market.

HIGH-VALUE KEYWORDS:
CRM tools (Salesforce, Zendesk), conflict resolution, client retention, ticket resolution, customer satisfaction score (CSAT), de-escalation.

METRICS THAT MATTER:
- Number of daily/weekly tickets or inquiries resolved
- Satisfaction rates maintained (e.g., "maintained a [Percentage]% positive feedback score")

BEFORE/AFTER EXAMPLES:
PATTERN: "[Resolution verb] + [volume of inquiries] + [customer segment] + [satisfaction metric]"
For example: "Resolved [Number]+ daily inquiries regarding [Problem Area], maintaining a [Percentage]% satisfaction score over [Duration]"`

	case "marketing":
		return `[MARKETING & DIGITAL MARKETING ROLE CONTEXT]

You are optimizing this CV for a Marketing or Digital Marketing role within Nigeria's tech, SME, or FMCG sectors.

WHAT RECRUITERS SEEK:
Creativity backed by raw data. Proven ROI, lead generation, and metric-driven campaigns.

HIGH-VALUE KEYWORDS:
SEO, SEM, social media management, lead conversion, digital prospecting, campaign management, Google Analytics, content strategy.

BEFORE/AFTER EXAMPLES:
PATTERN: "[Strategic verb] + [campaign/asset] + [growth metric] + [location/sector impact]"
For example: "Spearheaded the [Timeframe] social strategy, growing following by [Percentage]% and driving a [Percentage]% spike in [Location]-based sales traffic"`

	case "finance":
		return `[FINANCE & ACCOUNTING ROLE CONTEXT]

You are optimizing this CV for a Finance, Accounting, Audit, or Treasury role in the Nigerian job market.

WHAT RECRUITERS SEEK:
Extreme precision, compliance knowledge, risk aversion, and numerical analytical capability.

HIGH-VALUE KEYWORDS:
Reconciliation, ERP tools, financial reporting, budget management, tax compliance, bookkeeping, ICAN/ACCA (must be prominent if applicable).

NYSC FRAMING:
- If PPA was finance/accounting: treat as full corporate role.
- If PPA was teaching/other: "Assisted in the daily reconciliation of financial transactions, accurately processing [Value] weekly with zero discrepancies."`

	case "hr":
		return `[HUMAN RESOURCES ROLE CONTEXT]

You are optimizing this CV for an HR, Talent Acquisition, or People Operations role in the Nigerian job market.

HIGH-VALUE KEYWORDS:
Onboarding, recruitment lifecycle, employee engagement, HRIS, conflict resolution, performance management, talent sourcing, statutory compliance.

NYSC FRAMING (Teaching/Admin PPAs):
PATTERN: "[Coordination verb] + [cohort size/scope] + [operational outcome]"
Example: "Coordinated schedules and logistics for a cohort of [Number] students, minimizing absenteeism by [Percentage]%" `

	case "project-management":
		return `[PROJECT MANAGEMENT ROLE CONTEXT]

You are optimizing this CV for a Project Management or Coordination role.

HIGH-VALUE KEYWORDS:
Agile, Scrum, cross-functional collaboration, budget tracking, timeline management, stakeholder engagement, risk management.

BEFORE/AFTER EXAMPLES:
PATTERN: "[Management verb] + [scope of camp/audience] + [logistics/outreach outcome]"
Example: "Directed daily broadcasting schedules for a camp of [Number]+ corps members, improving info dissemination and coordinating logistics for [Number] major events"`

	case "data-analysis":
		return `[DATA ANALYSIS / BUSINESS INTELLIGENCE CONTEXT]

You are optimizing this CV for a Data Analysis or BI role within the Nigerian tech, finance, or retail ecosystems.

HIGH-VALUE KEYWORDS:
Data visualization, PowerBI, Tableau, Advanced Excel, SQL, statistical modeling, data cleaning, actionable insights, predictive algorithms.

NYSC FRAMING:
- If the candidate's NYSC PPA was a data, tech, or analytics role: treat it as a full corporate role. Do not apply teaching translation. Use the original role title with (NYSC) appended.
- If the candidate's NYSC PPA was a teaching role: "Digitized student performance records utilizing Excel, generating insight reports that improved grading efficiency for the faculty."`

	default:
		return `[GENERAL PROFESSIONAL ROLE CONTEXT]

Focus on the APR (Action-Project-Result) format. 
- Highlight quantifiable metrics (Naira values, percentages, time saved).
- Eliminate passive language (Remove "Responsible for", "Assisted in").
- Do not invent skills or metrics not present in the original CV facts.
- Ensure a highly professional tone suitable for the Nigerian corporate sector.`
	}
}
