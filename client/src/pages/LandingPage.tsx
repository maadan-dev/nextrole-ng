import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';

const LandingPage = () => {
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);
  const [cvPhase, setCvPhase] = useState<'initial' | 'scanning' | 'transforming' | 'optimized'>('initial');
  const [scanProgress, setScanProgress] = useState(0);
  const [showImprovements, setShowImprovements] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  // CV transformation animation sequence
  useEffect(() => {
    const runSequence = () => {
      const sequence = [
        { delay: 2000, action: () => setCvPhase('scanning') },
        { delay: 4000, action: () => setScanProgress(100) },
        { delay: 4500, action: () => setCvPhase('transforming') },
        { delay: 6500, action: () => setShowImprovements(true) },
        { delay: 8000, action: () => setCvPhase('optimized') },
        { delay: 12000, action: () => {
          // Reset and restart the animation
          setCvPhase('initial');
          setScanProgress(0);
          setShowImprovements(false);
          runSequence(); // Restart the sequence
        }},
      ];

      sequence.forEach(({ delay, action }) => {
        setTimeout(action, delay);
      });
    };

    runSequence(); // Start the sequence
  }, []);

  const handleNotify = async () => {
    if (notifyEmail.trim() && notifyEmail.includes('@')) {
      try {
        await fetch(`${apiBaseUrl}/waitlist`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: notifyEmail.trim(), source: 'landing' })
        });
      } catch (err) {
        console.error('Waitlist submit failed:', err);
      }
      setNotifySubmitted(true);
    }
  };

  return (
    <div className="relative bg-charcoal-900 min-h-screen text-white font-sans selection:bg-accent-500/30 overflow-x-hidden">

      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-charcoal-900/70 backdrop-blur-xl border-b border-white/5 transition-all duration-300">
        <nav className="max-w-7xl mx-auto px-4 md:px-8 py-4 md:py-5 flex justify-between items-center">
          <Link to="/" className="flex items-center group">
            <img src="/logo-transparent.png" alt="NextRole NG" className="h-14 md:h-16 w-auto group-hover:opacity-90 transition-opacity" />
          </Link>
          <div className="hidden md:flex items-center gap-10 text-xs font-bold uppercase tracking-widest text-white/50">
            <a href="#how-it-works" className="hover:text-white transition-colors relative after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-0 after:h-[2px] after:bg-accent-500 hover:after:w-full after:transition-all after:duration-300">How It Works</a>
            <a href="#different" className="hover:text-white transition-colors relative after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-0 after:h-[2px] after:bg-accent-500 hover:after:w-full after:transition-all after:duration-300">Why It's Different</a>
            <Link to="/tool" className="hover:text-white transition-colors relative after:content-[''] after:absolute after:-bottom-2 after:left-0 after:w-0 after:h-[2px] after:bg-accent-500 hover:after:w-full after:transition-all after:duration-300">Start Free</Link>
          </div>
          <div>
            <Link to="/tool" className="btn-primary !px-6 !py-2.5 !text-sm shadow-[0_0_20px_rgba(20,184,166,0.2)] hover:shadow-[0_0_30px_rgba(20,184,166,0.4)] transition-all">Start Free</Link>
          </div>
        </nav>
      </header>

      <main className="pt-24">
        {/* Hero Section */}
        <section className="relative pt-20 md:pt-28 pb-32 px-4 md:px-6 overflow-hidden">

          {/* Background glow */}
          <div className="absolute inset-0 bg-accent-500/10 blur-[160px] opacity-40"></div>

          <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-20 items-center relative z-10">

            {/* LEFT */}
            <div className="animate-fade-up lg:pr-10">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 mb-8 shadow-[0_0_15px_rgba(20,184,166,0.1)]">
                <span className="w-2 h-2 bg-accent-500 rounded-full animate-pulse"></span>
                <span className="text-[10px] md:text-xs font-bold tracking-[0.2em] text-accent-500 uppercase">
                  Engineered for Nigeria
                </span>
              </div>

              <h1 className="text-5xl md:text-[5.5rem] font-extrabold leading-[1.05] mb-8 tracking-tight">
                Your CV isn&apos;t the problem.<br />
                <span className="text-accent-500">How it&apos;s written is.</span>
              </h1>

              <p className="text-lg md:text-xl text-white/60 mb-12 max-w-xl leading-relaxed font-medium">
                NextRole NG rewrites your CV for the Nigerian job market — NYSC framed correctly, keywords matched to your target role, bullets that survive a 6-second recruiter scan.
              </p>

              <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                <Link to="/tool" className="btn-primary text-lg px-10 py-4 shadow-[0_0_30px_rgba(20,184,166,0.3)] hover:shadow-[0_0_40px_rgba(20,184,166,0.5)] w-full sm:w-auto text-center">
                  Start Free
                </Link>

                <div className="flex flex-col justify-center gap-1 sm:h-[60px]">
                   <span className="text-xs font-bold text-white/40 uppercase tracking-widest text-center sm:text-left">No signup required<br/>2 free credits included</span>
                </div>
              </div>
            </div>

            {/* RIGHT — DYNAMIC CV TRANSFORMATION */}
            <div className="relative flex justify-center items-center animate-fade-up">

              {/* Glow halo */}
              <div className={`absolute w-[500px] h-[500px] bg-accent-500/20 blur-[120px] rounded-full transition-all duration-1000 pointer-events-none ${
                cvPhase === 'scanning' || cvPhase === 'transforming' ? 'opacity-100 scale-110' : 'opacity-60 scale-100'
              }`}></div>

              {/* CV Paper */}
              <div className="relative w-[280px] md:w-[360px] aspect-[210/297] bg-[#FCFCFC] text-gray-800 rounded-lg shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.2)] overflow-hidden transform transition-all duration-1000 group hover:rotate-1 hover:scale-[1.02]">

                {/* Accent top line */}
                <div className={`relative z-10 h-[6px] w-full transition-all duration-1000 ${
                  cvPhase === 'optimized' ? 'bg-gradient-to-r from-accent-500 to-teal-400' : 'bg-gray-300'
                }`}></div>

                <div className="p-6 md:p-8 text-[10px] md:text-[11px] leading-relaxed space-y-4 relative z-10">

                  {/* Header */}
                  <div className="transition-all duration-1000 border-b border-gray-200 pb-3">
                    <h2 className="text-[16px] md:text-[18px] font-extrabold text-gray-900 tracking-tight">Chukwuemeka Obi</h2>
                    <p className={`text-[11px] md:text-[12px] mt-1 transition-all duration-1000 uppercase tracking-widest ${
                      cvPhase === 'optimized' ? 'text-accent-600 font-bold' : 'text-gray-500 font-semibold'
                    }`}>
                      {cvPhase === 'optimized' ? 'Senior Data Analyst' : 'Data Analyst'}
                    </p>
                  </div>

                  {/* Summary */}
                  <p className="transition-all duration-1000 text-gray-700">
                    {cvPhase === 'optimized' ? (
                      <>Led data analytics initiatives processing <span className="font-bold text-accent-600">50,000+ transactions</span> monthly, delivering actionable insights that improved operational efficiency by <span className="font-bold text-accent-600">65%</span> and reduced reporting time by <span className="font-bold text-accent-600">40%</span>.</>
                    ) : (
                      <>Analyzed transactions and created reports to help the team make better decisions. Used Excel and some basic data tools.</>
                    )}
                  </p>

                  {/* Experience */}
                  <div className="transition-all duration-1000">
                    <p className="font-bold mb-1 text-gray-900">Experience</p>
                    <ul className="space-y-1 text-gray-700">
                      {cvPhase === 'optimized' ? (
                        <>
                          <li>• Architected Power BI dashboards serving 200+ stakeholders, implementing DAX measures that automated KPI tracking</li>
                          <li>• Optimized ETL pipelines reducing data processing time by 60%, enabling real-time business intelligence</li>
                          <li>• Delivered predictive analytics models using Python and SQL, identifying $2M+ in cost-saving opportunities</li>
                        </>
                      ) : (
                        <>
                          <li>• Created some charts in Excel</li>
                          <li>• Made reports for management</li>
                          <li>• Helped with data entry</li>
                        </>
                      )}
                    </ul>
                  </div>

                  {/* Skills */}
                  <div className="transition-all duration-1000">
                    <p className="font-bold mb-1 text-gray-900">Skills</p>
                    <p className="text-gray-700">
                      {cvPhase === 'optimized' ? (
                        <>Python • SQL • Power BI • Tableau • Excel • Machine Learning • ETL • Data Visualization</>
                      ) : (
                        <>Excel • Word • Basic computer skills</>
                      )}
                    </p>
                  </div>

                  {/* Education */}
                  <div className="transition-all duration-1000">
                    <p className="font-bold mb-1 text-gray-900">Education</p>
                    <p className="text-gray-700">
                      {cvPhase === 'optimized' ? (
                        <>B.Sc. Statistics, University of Lagos • NYSC Completed (PPA: Data Analytics Unit, Lagos)</>
                      ) : (
                        <>B.Sc. Statistics, University of Lagos</>
                      )}
                    </p>
                  </div>

                </div>

                {/* SCAN EFFECT */}
                {cvPhase === 'scanning' && (
                  <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden rounded-lg">
                    <div
                      className="absolute w-full transition-all duration-75"
                      style={{
                        height: '140px',
                        top: `calc(${scanProgress * 0.8}% - 70px)`,
                        background: 'linear-gradient(to bottom, transparent, rgba(20, 184, 166, 0.05) 50%, rgba(20, 184, 166, 0.4) 95%, #14B8A6 100%)',
                        boxShadow: '0 2px 20px rgba(20, 184, 166, 0.5), 0 0 50px rgba(20, 184, 166, 0.2)'
                      }}
                    >
                      <div className="absolute bottom-0 left-0 w-full h-[2px] bg-white shadow-[0_0_10px_#fff]"></div>
                    </div>
                    {/* Corner scanning brackets */}
                    <div className="absolute top-4 left-4 w-8 h-8 border-t-[3px] border-l-[3px] border-accent-500/80 rounded-tl-sm"></div>
                    <div className="absolute top-4 right-4 w-8 h-8 border-t-[3px] border-r-[3px] border-accent-500/80 rounded-tr-sm"></div>
                    <div className="absolute bottom-4 left-4 w-8 h-8 border-b-[3px] border-l-[3px] border-accent-500/80 rounded-bl-sm"></div>
                    <div className="absolute bottom-4 right-4 w-8 h-8 border-b-[3px] border-r-[3px] border-accent-500/80 rounded-br-sm"></div>
                  </div>
                )}

                {/* TRANSFORMATION PARTICLES */}
                {cvPhase === 'transforming' && (
                  <div className="absolute inset-0 pointer-events-none z-20">
                    {[...Array(12)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-1.5 h-1.5 bg-accent-500 rounded-full animate-ping shadow-[0_0_10px_rgba(20,184,166,0.8)]"
                        style={{
                          left: `${15 + Math.random() * 70}%`,
                          top: `${20 + Math.random() * 60}%`,
                          animationDelay: `${i * 150}ms`,
                          animationDuration: '1.2s'
                        }}
                      ></div>
                    ))}
                  </div>
                )}

              </div>

              {/* FLOATING IMPROVEMENTS */}
              {showImprovements && (
                <div className="absolute top-12 right-[-140px] md:right-[-180px] space-y-4 text-[11px] md:text-xs z-30 pointer-events-none">
                  <div className="bg-charcoal-800/90 backdrop-blur-md border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl transform transition-all duration-500 animate-fade-up flex items-center gap-3">
                    <span className="material-symbols-outlined text-accent-500 text-sm">trending_up</span>
                    <span className="font-bold tracking-wide">+65% efficiency</span>
                  </div>
                  <div className="bg-charcoal-800/90 backdrop-blur-md border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl transform transition-all duration-500 animate-fade-up delay-200 flex items-center gap-3">
                    <span className="material-symbols-outlined text-accent-500 text-sm">analytics</span>
                    <span className="font-bold tracking-wide">Stronger metrics</span>
                  </div>
                  <div className="bg-charcoal-800/90 backdrop-blur-md border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl transform transition-all duration-500 animate-fade-up delay-300 flex items-center gap-3">
                    <span className="material-symbols-outlined text-accent-500 text-sm">key</span>
                    <span className="font-bold tracking-wide">Industry keywords</span>
                  </div>
                  <div className="bg-charcoal-800/90 backdrop-blur-md border border-accent-500/30 text-white px-4 py-3 rounded-xl shadow-[0_0_30px_rgba(20,184,166,0.2)] transform transition-all duration-500 animate-fade-up delay-500 flex items-center gap-3 relative overflow-hidden">
                    <div className="absolute inset-0 bg-accent-500/10"></div>
                    <span className="material-symbols-outlined text-accent-500 text-sm relative z-10">verified</span>
                    <span className="font-bold tracking-wide text-accent-400 relative z-10">ATS optimized</span>
                  </div>
                </div>
              )}

              {/* Status indicator */}
              <div className="absolute bottom-[-70px] left-1/2 transform -translate-x-1/2 w-[240px] z-30">
                <div className={`flex items-center justify-center gap-3 px-5 py-3 rounded-2xl text-[11px] md:text-xs font-bold uppercase tracking-widest transition-all duration-500 shadow-2xl border ${
                  cvPhase === 'initial' ? 'bg-charcoal-800/80 border-white/5 text-gray-400' :
                  cvPhase === 'scanning' ? 'bg-charcoal-800/90 border-accent-500/40 text-accent-400 shadow-[0_0_25px_rgba(20,184,166,0.25)]' :
                  cvPhase === 'transforming' ? 'bg-charcoal-800/90 border-accent-500/60 text-white shadow-[0_0_35px_rgba(20,184,166,0.35)]' :
                  'bg-[#064E3B]/80 border-emerald-500/60 text-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.3)]'
                } backdrop-blur-lg`}>
                  {cvPhase === 'initial' && <><span className="w-2 h-2 rounded-full bg-gray-500"></span>Ready to scan</>}
                  {cvPhase === 'scanning' && <><span className="material-symbols-outlined text-[14px] animate-spin">sync</span>Analyzing CV...</>}
                  {cvPhase === 'transforming' && <><span className="material-symbols-outlined text-[14px] animate-pulse">auto_awesome</span>Optimizing...</>}
                  {cvPhase === 'optimized' && <><span className="material-symbols-outlined text-[14px]">check_circle</span>Complete</>}
                </div>
              </div>

            </div>
          </div>

          {/* Custom animations */}
          <style>
            {`
              @keyframes fade-up {
                from { opacity: 0; transform: translateY(20px); }
                to { opacity: 1; transform: translateY(0); }
              }
              .animate-fade-up {
                animation: fade-up 0.8s ease-out forwards;
              }
              .delay-200 { animation-delay: 0.2s; }
              .delay-300 { animation-delay: 0.3s; }
              .delay-500 { animation-delay: 0.5s; }
            `}
          </style>
        </section>

        {/* Social Proof Strip */}
        <div className="w-full py-4 bg-accent-500/5 border-y border-accent-500/10 flex justify-center items-center">
          <p className="text-xs md:text-sm font-medium italic text-accent-500/80">
            &quot;The ATS score rating is actually really helpful&quot; — NextRole NG user, April 2026
          </p>
        </div>

        {/* Nigerian Local Context Section — MOVED BEFORE How It Works */}
        <section id="different" className="py-32 px-4 md:px-6 bg-white/[0.02] border-y border-white/5">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-6">
                <span className="flex h-1.5 w-1.5 rounded-full bg-accent-500"></span>
                <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">What makes us different</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">
                Built for Nigeria.<br /><span className="text-accent-500">Not adapted for it.</span>
              </h2>
              <p className="text-white/40 max-w-xl mx-auto text-lg font-medium">Most AI CV tools are built for LinkedIn in San Francisco. NextRole NG was built for someone applying to Access Bank&apos;s ELTP, serving their NYSC year, or targeting a graduate trainee role at Nestlé Agbara.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: "verified",
                  title: "NYSC Valuation",
                  desc: "We know the difference between a teaching PPA and a corporate PPA. We frame your service year the way Nigerian HRs actually read it."
                },
                {
                  icon: "location_city",
                  title: "Sector Specifics",
                  desc: "Each role module knows what Tier-1 employers in that sector actually look for — from GTBank&apos;s 5-stage process to Shell&apos;s cognitive test requirements."
                },
                {
                  icon: "analytics",
                  title: "Honest Alignment",
                  desc: "We tell you the truth. If your CV is a weak match for the role you want, we tell you exactly why and what to fix — not a fake 90% to make you feel good."
                }
              ].map((item, idx) => (
                <div key={idx} className="minimal-card minimal-card-hover p-10 text-center group">
                  <div className="w-14 h-14 rounded-2xl bg-accent-500/10 flex items-center justify-center mb-8 mx-auto border border-accent-500/10 group-hover:border-accent-500/30 transition-all">
                    <span className="material-symbols-outlined text-accent-500 text-3xl">{item.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                  <p className="text-white/50 leading-relaxed font-medium">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="py-32 px-4 md:px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">Three steps. Under 2 minutes.</h2>
              <p className="text-white/40 max-w-xl mx-auto text-lg font-medium">Three simple steps to a stronger application.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                { icon: "upload_file", title: "Upload CV", desc: "PDF, DOCX, or paste your text. We handle the extraction — even Canva-formatted CVs." },
                { icon: "target", title: "Choose your target role", desc: "Graduate Trainee, Tech, Banking, FMCG, Consulting and more. We apply role-specific Nigerian market intelligence to your CV." },
                { icon: "auto_awesome", title: "Get your optimized CV", desc: "Download a clean, ATS-ready PDF with improved bullets, a tailored summary, and an honest alignment score. No fluff, no fake metrics." }
              ].map((item, idx) => (
                <div key={idx} className="minimal-card minimal-card-hover p-10">
                  <div className="w-12 h-12 rounded-xl bg-accent-500/10 flex items-center justify-center mb-8">
                    <span className="material-symbols-outlined text-accent-500 text-2xl">{item.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                  <p className="text-white/50 leading-relaxed font-medium">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Section */}
        <section id="demo" className="py-32 px-4 md:px-6 bg-white/[0.02] border-y border-white/5">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight text-accent-500 italic">REAL OUTPUT PREVIEW</h2>
              <h2 className="text-3xl md:text-4xl font-extrabold mb-4 tracking-tight">See what changes.</h2>
            </div>

            <div className="grid lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {/* Raw */}
              <div className="minimal-card p-8 bg-black/20">
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-6 flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-red-500/40"></span>
                   BEFORE
                </div>
                <p className="text-sm font-medium italic text-white/40 leading-relaxed">
                  &quot;Managed social media accounts for the company&quot;
                </p>
              </div>

              {/* Optimized */}
              <div className="minimal-card p-8 border-accent-500/20 bg-accent-500/[0.03]">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-500 mb-6 flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-accent-500 animate-pulse"></span>
                   AFTER
                </div>
                <p className="text-sm leading-relaxed font-bold text-white/80">
                  &quot;Grew brand Instagram from 2,400 to 11,000 followers in 6 months executing a content calendar targeting Lagos SME owners, reducing paid ad spend by 40%&quot;
                </p>
                <p className="text-center text-[10px] font-bold text-white/20 mt-6 uppercase tracking-widest">Same experience. Rewritten for impact.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Credits & Pricing Teaser */}
        <section className="py-24 px-4 md:px-6">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-8">
              <span className="flex h-1.5 w-1.5 rounded-full bg-accent-500 animate-pulse"></span>
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">Early Access</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold mb-6 tracking-tight">Start free. Earn more.</h2>
            <p className="text-white/50 text-lg font-medium leading-relaxed mb-4 max-w-2xl mx-auto">
              Every user gets <span className="text-white font-bold">2 free analyses</span> — no signup, no card required. Share your referral link and get <span className="text-accent-500 font-bold">+2 credits</span> when a friend completes their first analysis. Leave a review after your first optimisation for <span className="text-accent-500 font-bold">+1 credit</span>. Paid credits coming soon.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-10">
              <Link to="/tool" className="btn-primary text-base px-8 py-4">Try It Free Now</Link>
            </div>
            
            {/* Simplified Notify Form */}
            <div className="max-w-md mx-auto">
              <p className="text-white/30 text-sm font-medium mb-4">💳 Paid plans coming soon.</p>
              {notifySubmitted ? (
                <div className="flex items-center justify-center gap-2 py-3 px-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">check_circle</span>
                  <span className="text-sm font-bold text-emerald-400">You're on the list!</span>
                </div>
              ) : (
                <div className="flex gap-3">
                  <input
                    type="email"
                    placeholder="your@email.com"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    className="flex-1 bg-charcoal-800/50 border border-white/10 text-sm rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:border-accent-500/50 focus:outline-none focus:ring-1 focus:ring-accent-500/30 transition-all font-medium"
                  />
                  <button
                    onClick={handleNotify}
                    disabled={!notifyEmail.trim() || !notifyEmail.includes('@')}
                    className={`py-3 px-6 bg-accent-500 hover:bg-accent-400 text-white rounded-xl font-bold text-sm transition-all flex items-center gap-2 active:scale-[0.98] ${
                      (!notifyEmail.trim() || !notifyEmail.includes('@')) ? 'opacity-40 cursor-not-allowed' : ''
                    }`}
                  >
                    Notify Me
                    <span className="material-symbols-outlined text-base">arrow_forward</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-32 px-4 md:px-6 bg-accent-500 text-center">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-4xl md:text-5xl font-extrabold mb-6 tracking-tight text-white italic">
              Your next role starts with the right CV.
            </h2>
            <p className="text-lg text-accent-950/60 mb-10 font-bold uppercase tracking-widest">Stop submitting CVs that disappear into silence. NextRole NG tells you exactly where you stand and exactly what to fix.</p>
            <Link to="/tool" className="inline-flex items-center justify-center px-10 py-5 bg-charcoal-900 text-white font-extrabold rounded-2xl shadow-2xl hover:bg-black transition-all">
              Optimize My CV — It&apos;s Free →
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
