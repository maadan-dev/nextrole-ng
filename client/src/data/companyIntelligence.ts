export type CompanyIntelligence = {
  id: string;
  name: string;
  sector: string;
  tier: number;
  headquarters: string;
  size: string;
  known_requirements: {
    minimum_grade: string;
    age_limit: number | null;
    degree_required: boolean;
    nysc_required: boolean;
    notes: string;
  };
  graduate_programmes: Array<{
    name: string;
    cadence: string;
    typical_intake_month: string;
    application_url: string;
  }>;
  culture_signals: string[];
  reputation_summary: string;
  straight_talk: string;
  last_known_active: string;
};

export const companyData: CompanyIntelligence[] = [
  {
    "id": "access-bank",
    "name": "Access Bank PLC",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Strictly prefers First Class or a GPA of 3.9/5.0 and above for core banking tracks."
    },
    "graduate_programmes": [],
    "culture_signals": ["high-performance", "aggressive growth", "meritocratic"],
    "reputation_summary": "Access Bank is known for a high-intensity work environment that rewards results over seniority. The training school is exceptionally rigorous, serving as a gateway to rapid career advancement across its African subsidiaries.",
    "straight_talk": "Candidates often underestimate the intensity of the School of Banking Excellence; it is essentially a four-month academic and professional bootcamp where failure leads to immediate termination of the offer.",
    "last_known_active": "2025"
  },
  {
    "id": "gtbank",
    "name": "Guaranty Trust Bank (GTBank)",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts 2:2 but prioritizes high scores in the 5-stage recruitment process."
    },
    "graduate_programmes": [],
    "culture_signals": ["polished", "customer-centric", "technological leadership"],
    "reputation_summary": "GTBank offers one of the most prestigious brands on a Nigerian CV. The culture is formal but highly efficient, with a strong focus on maintaining a 'premium' customer experience and digital dominance.",
    "straight_talk": "The recruitment process includes an essay writing stage and a one-on-one interview with an Executive Management member—passion for the brand is as important as numerical skill.",
    "last_known_active": "2025"
  },
  {
    "id": "zenith-bank",
    "name": "Zenith Bank PLC",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Strictly enforces age and grade requirements; rarely wavers on the 2:1 threshold."
    },
    "graduate_programmes": [],
    "culture_signals": ["conservative", "innovation-driven", "institutional"],
    "reputation_summary": "Working at Zenith provides immense professional stability and a structured pathway for growth. The culture is highly professional and values people who can work within established hierarchies to drive massive ideation.",
    "straight_talk": "While they are innovative, the daily work culture is very traditional—expect strict dress codes and a formal communication style that mirrors its 'corporate giant' status.",
    "last_known_active": "2025"
  },
  {
    "id": "first-bank",
    "name": "First Bank of Nigeria",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 27,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts HND Upper Credit. Age limit is slightly more generous (27) compared to other Tier-1 banks."
    },
    "graduate_programmes": [],
    "culture_signals": ["legacy-focused", "systemic", "resilient"],
    "reputation_summary": "FirstBank offers an incredibly broad platform with exposure to every facet of Nigerian commerce. It is a resilient institution with a culture that balances traditional values with a modernizing management layer.",
    "straight_talk": "The bank is huge; career mobility depends heavily on your initial department and your ability to network within its vast directorate structure.",
    "last_known_active": "2024"
  },
  {
    "id": "uba",
    "name": "United Bank for Africa (UBA)",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "International passport is often requested early in the process to facilitate African subsidiary rotations."
    },
    "graduate_programmes": [],
    "culture_signals": ["pan-African", "entrepreneurial", "dynamic"],
    "reputation_summary": "UBA provides a unique opportunity to understand banking on a continental scale. The work environment is fast-paced, and it values employees who demonstrate a high level of adaptability and cultural intelligence.",
    "straight_talk": "UBA's 'Lion King' persona is real; they value bold, assertive communicators who can represent the bank effectively across diverse markets.",
    "last_known_active": "2025"
  },
  {
    "id": "stanbic-ibtc",
    "name": "Stanbic IBTC Bank",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires proficiency in MS Office; tech-specific tracks require programming knowledge."
    },
    "graduate_programmes": [],
    "culture_signals": ["blue-chip", "investment-driven", "global standards"],
    "reputation_summary": "Consistently ranked as one of the best places to work in Nigeria due to its global training standards and professional work-life integration. It is the premier destination for graduates interested in wealth management and pensions.",
    "straight_talk": "They are data-obsessed. Even in non-tech roles, you'll be expected to demonstrate a high level of analytical competence and comfort with spreadsheets.",
    "last_known_active": "2025"
  },
  {
    "id": "fidelity-bank",
    "name": "Fidelity Bank",
    "sector": "banking",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts 2:2 for specialized sales/retail tracks; 2:1 is preferred for core operations."
    },
    "graduate_programmes": [],
    "culture_signals": ["customer-focused", "results-oriented", "collaborative"],
    "reputation_summary": "Fidelity is on a rapid growth trajectory and offers a dynamic environment for graduates who enjoy customer-facing roles. The bank provides strong support for personal capacity development through its academy.",
    "straight_talk": "Early career at Fidelity is very target-driven; expect to spend a significant amount of time in the field building a client portfolio.",
    "last_known_active": "2025"
  },
  {
    "id": "fcmb",
    "name": "First City Monument Bank (FCMB)",
    "sector": "banking",
    "tier": 2,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 28,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts HND Upper Credit. Age limit of 28 is more inclusive than peers."
    },
    "graduate_programmes": [],
    "culture_signals": ["entrepreneurial", "inclusive", "community-centric"],
    "reputation_summary": "FCMB is known for its friendly corporate culture and strong emphasis on financial inclusion. It offers a unique opportunity to work in a bank that feels like a family-owned legacy institution but operates at scale.",
    "straight_talk": "While the entry requirements are more inclusive, the 'Sales Programme' is intense and success depends entirely on your ability to close deals and manage retail portfolios.",
    "last_known_active": "2025"
  },
  {
    "id": "shell",
    "name": "Shell Nigeria",
    "sector": "oil_and_gas",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 25,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts graduates with up to 3 years post-graduation experience. Very strict cognitive testing."
    },
    "graduate_programmes": [],
    "culture_signals": ["safety-obsessed", "innovation-driven", "global excellence"],
    "reputation_summary": "Shell offers the most comprehensive technical training in the energy sector. The brand name provides instant global credibility, and the compensation package is among the best in Africa.",
    "straight_talk": "The cognitive tests are 'blind' and extremely difficult; your university reputation will not save you if you cannot pass their numerical and spatial reasoning hurdles.",
    "last_known_active": "2026"
  },
  {
    "id": "totalenergies",
    "name": "TotalEnergies Nigeria",
    "sector": "oil_and_gas",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires less than 1 year of work experience to qualify for the international rotation track."
    },
    "graduate_programmes": [],
    "culture_signals": ["internationalist", "high-performance", "diverse"],
    "reputation_summary": "Famed for its 6+12 month structure (6 months local, 12 months abroad). It provides unparalleled exposure to global energy markets and a salary that is nearly double the sector average.",
    "straight_talk": "The age limit of 26 is a hard cutoff. If you are 27 on the date of application, your profile will be automatically rejected by the system.",
    "last_known_active": "2025"
  },
  {
    "id": "nnpc",
    "name": "NNPC Limited",
    "sector": "oil_and_gas",
    "tier": 1,
    "headquarters": "Abuja",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 28,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts 2:2 or HND Upper Credit only if the candidate also possesses a Master's degree."
    },
    "graduate_programmes": [],
    "culture_signals": ["patriotic", "evolving", "stable"],
    "reputation_summary": "NNPC offers immense job security and excellent fringe benefits. The new corporate structure is driving a shift toward a more performance-oriented culture, though remnants of public sector bureaucracy remain.",
    "straight_talk": "The application portal often experiences massive traffic; candidates must apply within the first 48 hours to avoid technical glitches during the biennial window.",
    "last_known_active": "2024"
  },
  {
    "id": "chevron",
    "name": "Chevron Nigeria",
    "sector": "oil_and_gas",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 30,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Values the Student Industrial Work Experience Scheme (SIWES) and postgraduate research experience."
    },
    "graduate_programmes": [
      {
        "name": "Chevron Nigeria Internship Program (Undergraduate/Graduate)",
        "cadence": "rolling",
        "typical_intake_month": "Various",
        "application_url": "https://careers.chevron.com/nigeria"
      }
    ],
    "culture_signals": ["ingenuity", "team-centric", "safety-first"],
    "reputation_summary": "Chevron offers a highly respectful work environment with a strong focus on technical ingenuity. The company is known for its generous relocation allowances and international training opportunities in the U.S. and beyond.",
    "straight_talk": "Chevron hires a large percentage of its entry-level staff from its own pool of interns. Securing an internship there during your degree is the most reliable way to enter the company.",
    "last_known_active": "2025"
  },
  {
    "id": "mtn",
    "name": "MTN Nigeria",
    "sector": "telecoms",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Must have a valid international passport for potential regional learning rotations."
    },
    "graduate_programmes": [],
    "culture_signals": ["fast-paced", "African-led", "collaborative"],
    "reputation_summary": "MTN provides a high-energy environment with the chance to work on products like MoMo that impact millions. The culture is very modern and values individuals with a 'can-do' attitude and strong digital literacy.",
    "straight_talk": "The program is bespoke and fast-tracks you into critical roles; however, you will be expected to work across different African regions, which requires high geographic mobility.",
    "last_known_active": "2025"
  },
  {
    "id": "airtel",
    "name": "Airtel Nigeria",
    "sector": "telecoms",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Specifically looks for Computer Science, Engineering, or Business-related degrees."
    },
    "graduate_programmes": [],
    "culture_signals": ["execution-driven", "mentorship-heavy", "competitive"],
    "reputation_summary": "Airtel is excellent for those who want to understand the commercial side of telecoms. Reviews highlight a fantastic supportive environment where senior staff are accessible for mentorship.",
    "straight_talk": "Airtel values 'street' intelligence and execution over abstract PowerPoint skills; you will be introduced to daily responsibilities and real targets very early in the program.",
    "last_known_active": "2026"
  },
  {
    "id": "glo",
    "name": "Globacom (Glo)",
    "sector": "telecoms",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Recruitment is often intermittent; they collect biodata through third-party platforms and Google Forms."
    },
    "graduate_programmes": [],
    "culture_signals": ["ambitious", "secretive", "indigenous"],
    "reputation_summary": "Working at Glo provides a unique look at a massive home-grown brand. The culture is very demanding and can be stressful, but it offers a sense of pride in contributing to an indigenous success story.",
    "straight_talk": "Glo's recruitment cycles are unpredictable and often less structured than MTN's; networking and submitting your CV via their official towers are still common practices.",
    "last_known_active": "2024"
  },
  {
    "id": "nestle",
    "name": "Nestlé Nigeria",
    "sector": "fmcg",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts HND Upper Credit; technical programs are 18 months in duration."
    },
    "graduate_programmes": [],
    "culture_signals": ["quality-focused", "structured", "mentorship-led"],
    "reputation_summary": "Nestlé is regarded as the world's best management school. The culture is built on 'Goal Zero' safety and high ethical standards. It's a great place to build a lifetime career in manufacturing or marketing.",
    "straight_talk": "You will be expected to 'roll up your sleeves'; even HR and Finance trainees spend significant time in the factories at Agbara or Flower Mills to understand the core business.",
    "last_known_active": "2025"
  },
  {
    "id": "nigerian-breweries",
    "name": "Nigerian Breweries PLC",
    "sector": "fmcg",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires less than 2 years of work experience for the GMDS track."
    },
    "graduate_programmes": [],
    "culture_signals": ["social", "performance-driven", "professional"],
    "reputation_summary": "NB offers a sophisticated, social culture with a very strong alumni network. It provides top-tier benefits and a structured pathway to becoming a senior manager in the global Heineken ecosystem.",
    "straight_talk": "The 'NYSC Route' is the most effective back-door; many of their best trainees are hired directly from corps members serving at the firm.",
    "last_known_active": "2024"
  },
  {
    "id": "unilever",
    "name": "Unilever Nigeria",
    "sector": "fmcg",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Recruitment is primarily via the Unilever Future Leaders Programme (UFLP)."
    },
    "graduate_programmes": [
      {
        "name": "Unilever Future Leaders Programme (UFLP)",
        "cadence": "annual",
        "typical_intake_month": "Q1",
        "application_url": "https://careers.unilever.com/en/location/nigeria-jobs"
      }
    ],
    "culture_signals": ["purpose-led", "diverse", "innovative"],
    "reputation_summary": "Unilever is ideal for graduates who value sustainability and social impact. The UFLP is globally synchronized, meaning you'll be trained alongside peers from around the world using the same curriculum.",
    "straight_talk": "The recruitment process is entirely digital—including video interviews and gamified assessments. If you aren't comfortable with digital tools, you will struggle with the screening.",
    "last_known_active": "2026"
  },
  {
    "id": "pz-cussons",
    "name": "PZ Cussons Nigeria",
    "sector": "fmcg",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Prefers Mechanical, Electrical, and Chemical Engineering graduates for its Aba and Lagos sites."
    },
    "graduate_programmes": [],
    "culture_signals": ["hands-on", "industrial", "multinational"],
    "reputation_summary": "PZ Cussons offers a highly practical environment where graduates get to work on large-scale production projects. It’s an intensive program that mentors you through the nuances of multinational manufacturing.",
    "straight_talk": "They require 1-3 years of work experience even for trainee roles, often prioritizing those who have worked in similar large industrial organizations during their service year.",
    "last_known_active": "2025"
  },
  {
    "id": "interswitch",
    "name": "Interswitch Group",
    "sector": "tech",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Values candidates who have completed its Job Shadowing or Academy programs."
    },
    "graduate_programmes": [
      {
        "name": "Interswitch Academy Programme",
        "cadence": "quarterly",
        "typical_intake_month": "Various",
        "application_url": "https://interswitchgroup.com/company/careers"
      }
    ],
    "culture_signals": ["innovative", "stretching", "collaborative"],
    "reputation_summary": "Interswitch is often called the 'Interswitch School of Technology' because of how much you'll learn. It is a high-pressure, vibrant organization that is truly the home of Nigerian payments innovation.",
    "straight_talk": "It's a place where you will be stretched; meeting deadlines is high-stress, but the exit opportunities to global tech firms are unmatched.",
    "last_known_active": "2025"
  },
  {
    "id": "flutterwave",
    "name": "Flutterwave",
    "sector": "tech",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Open to candidates who graduated between 2020 and 2024 with <16 months experience."
    },
    "graduate_programmes": [],
    "culture_signals": ["global-ambition", "inclusive", "fast-paced"],
    "reputation_summary": "Highly prestigious for those wanting to enter the unicorn ecosystem. Culture is modern, with a clear sense of purpose. Great benefits and a focus on solving real-world global problems.",
    "straight_talk": "The interview process includes a panel and an executive/final interview stage; they look for executors who can turn ideas into functional products quickly.",
    "last_known_active": "2025"
  },
  {
    "id": "paystack",
    "name": "Paystack",
    "sector": "tech",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "medium",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Highly values a portfolio of work and previous contributions to the tech ecosystem."
    },
    "graduate_programmes": [],
    "culture_signals": ["transparent", "engineering-first", "polished"],
    "reputation_summary": "The gold standard for engineering culture in Nigeria. Paystack is low-ego, highly efficient, and offers a work environment that is frequently described as the best in the country.",
    "straight_talk": "They don't do massive annual 'trainee' waves; they hire junior roles as the need arises. You have to be exceptionally good to get through their technical assessments.",
    "last_known_active": "2025"
  },
  {
    "id": "moniepoint",
    "name": "Moniepoint Inc.",
    "sector": "tech",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "DreamDevs program specifically targets budding software engineering talent."
    },
    "graduate_programmes": [],
    "culture_signals": ["execution-focused", "entrepreneurial", "community-led"],
    "reputation_summary": "Moniepoint is incredibly fast-paced and is the best place to learn how money moves in the offline Nigerian economy. It offers a unique mix of high-tech and real-world field operations.",
    "straight_talk": "Expect a 4-step interview process including a preliminary phone screen, a technical assessment, and a final executive interview—they hire for long-term potential.",
    "last_known_active": "2025"
  },
  {
    "id": "kpmg",
    "name": "KPMG Nigeria",
    "sector": "consulting",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 28,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires 5 O-Level credits in max 2 sittings; Law grads need 2:1 from Law School."
    },
    "graduate_programmes": [],
    "culture_signals": ["meritocratic", "sporty", "high-standards"],
    "reputation_summary": "KPMG is the 'Training Firm' of choice. The culture is performance-driven but values play and healthy competition. The alumni network is unparalleled in the Nigerian banking sector.",
    "straight_talk": "If you fail the aptitude test, you must wait 12 months before you can retake it. You only get two chances in a lifetime to write their test.",
    "last_known_active": "2026"
  },
  {
    "id": "pwc",
    "name": "PwC Nigeria",
    "sector": "consulting",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Sets a minimum GPA benchmark (often 3.5/5.0) which is strictly enforced."
    },
    "graduate_programmes": [],
    "culture_signals": ["ethical", "impact-focused", "diverse"],
    "reputation_summary": "PwC offers the opportunity to work on the most complex public sector reforms and audits in the country. It is widely regarded as a more 'human' consulting firm with a strong focus on community impact.",
    "straight_talk": "The technical interview is conducted by a partner and is a major hurdle; you must demonstrate industry-specific knowledge relevant to your chosen service line.",
    "last_known_active": "2025"
  },
  {
    "id": "deloitte",
    "name": "Deloitte Nigeria",
    "sector": "consulting",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 26,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires 5 O-Level credits in one sitting only; very strict on this requirement."
    },
    "graduate_programmes": [],
    "culture_signals": ["leadership-led", "global-exposure", "innovation-heavy"],
    "reputation_summary": "Deloitte is excellent for graduates who want to lead. They invest heavily in cutting-edge tech solutions and offer their trainees significant cross-functional project opportunities across their global footprint.",
    "straight_talk": "Deloitte's 'one sitting' requirement for O-levels is a frequent disqualifier for otherwise qualified candidates. Check your certificates before applying.",
    "last_known_active": "2025"
  },
  {
    "id": "dangote",
    "name": "Dangote Group",
    "sector": "manufacturing",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 28,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Accepts HND Upper Credit. For technical roles, an 18-month program is the standard."
    },
    "graduate_programmes": [],
    "culture_signals": ["industrial", "multicultural", "hard-working"],
    "reputation_summary": "Dangote offers an unmatched scale of operation. Trainees get hands-on experience in massive industrial projects, making them some of the most sought-after plant engineers and logistics specialists in Africa.",
    "straight_talk": "Be ready for the field; many roles are plant-based (Cement/Refinery), meaning you could be deployed to sites in Obajana, Ibeshe, or Epe.",
    "last_known_active": "2025"
  },
  {
    "id": "lafarge",
    "name": "Lafarge Africa",
    "sector": "manufacturing",
    "tier": 1,
    "headquarters": "Lagos",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:2",
      "age_limit": 28,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Requires proficiency in digital tools and remote collaboration platforms."
    },
    "graduate_programmes": [],
    "culture_signals": ["safety", "performance-driven", "multinational"],
    "reputation_summary": "Lafarge offers a very structured 12-month program. It is highly regarded for its commitment to safety standards and its pairing of every trainee with an experienced industry expert for career guidance.",
    "straight_talk": "They prioritize candidates with some plant environment exposure during their degree; industrial chemistry and engineering graduates have a significant advantage.",
    "last_known_active": "2025"
  },
  {
    "id": "firs",
    "name": "Federal Inland Revenue Service (FIRS)",
    "sector": "public_sector",
    "tier": 1,
    "headquarters": "Abuja",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": 27,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Graduate Tax Officer (Officer II) positions are very strictly filtered by age (27 or younger)."
    },
    "graduate_programmes": [],
    "culture_signals": ["principled", "regulatory", "national"],
    "reputation_summary": "FIRS offers a prestigious and stable career at the heart of Nigeria's fiscal infrastructure. The environment is currently being digitized, making it a great place for tech-savvy finance graduates.",
    "straight_talk": "Applications are often location-specific (e.g., Abia, Lagos, Ekiti). You can only apply for one location per recruitment cycle—choose wisely based on where you reside.",
    "last_known_active": "2025"
  },
  {
    "id": "cbn",
    "name": "Central Bank of Nigeria (CBN)",
    "sector": "public_sector",
    "tier": 1,
    "headquarters": "Abuja",
    "size": "large",
    "known_requirements": {
      "minimum_grade": "2:1",
      "age_limit": null,
      "degree_required": true,
      "nysc_required": true,
      "notes": "Direct entry-level ads are rare; often recruits via the Collaborative Postgraduate Programme (CBN-CPP)."
    },
    "graduate_programmes": [],
    "culture_signals": ["academic", "policy-driven", "exclusive"],
    "reputation_summary": "The pinnacle of the Nigerian financial sector. Working at the CBN provides immense professional prestige and an unparalleled understanding of monetary policy and systemic stability.",
    "straight_talk": "The most effective way to enter the CBN is through their collaborative master's programs; graduates from these tracks are often given priority in recruitment pipelines.",
    "last_known_active": "2025"
  }
];
