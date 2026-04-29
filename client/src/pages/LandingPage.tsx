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
      <header className="fixed top-0 left-0 right-0 z-50 bg-charcoal-900/80 backdrop-blur-md border-b border-white/5">
        <nav className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center">
            <img src="/logo-transparent.png" alt="NextRole NG" className="h-16 md:h-20 w-auto" />
          </Link>
          <div className="hidden md:flex items-center gap-8 text-xs font-bold uppercase tracking-widest text-white/50">
            <a href="#how-it-works" className="hover:text-accent-500 transition-colors">How It Works</a>
            <a href="#different" className="hover:text-accent-500 transition-colors">Why It's Different</a>
            <Link to="/tool" className="hover:text-accent-500 transition-colors">Start Free</Link>
          </div>
          <div>
            <Link to="/tool" className="btn-primary !px-5 !py-2 !text-sm">Start Free</Link>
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
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-8">
                <span className="w-1.5 h-1.5 bg-accent-500 rounded-full"></span>
                <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">
                  Engineered for Nigeria
                </span>
              </div>

              <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.1] mb-8 tracking-tight">
                Your CV isn&apos;t the problem.<br />
                <span className="text-accent-500">How it&apos;s written is.</span>
              </h1>

              <p className="text-lg md:text-xl text-white/60 mb-10 max-w-xl leading-relaxed">
                NextRole NG rewrites your CV for the Nigerian job market — NYSC framed correctly, keywords matched to your target role, bullets that survive a 6-second recruiter scan.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <Link to="/tool" className="btn-primary text-lg px-10 py-4 shadow-lg shadow-accent-500/20">
                  Start Free
                </Link>

                <div className="flex flex-col justify-center gap-1">
                   <span className="text-xs font-bold text-white/40 uppercase tracking-widest ml-1">No signup required • 2 free credits included</span>
                </div>
              </div>
            </div>

            {/* RIGHT — DYNAMIC CV TRANSFORMATION */}
            <div className="relative flex justify-center items-center animate-fade-up">

              {/* Glow halo */}
              <div className={`absolute w-[420px] h-[420px] bg-accent-500/20 blur-[120px] rounded-full transition-opacity duration-1000 ${
                cvPhase === 'scanning' || cvPhase === 'transforming' ? 'opacity-100' : 'opacity-60'
              }`}></div>

              {/* CV Paper */}
              <div className="relative w-[280px] md:w-[340px] aspect-[210/297] bg-white text-black rounded-sm shadow-[0_40px_120px_rgba(0,0,0,0.6)] overflow-hidden transform transition-all duration-1000">

                {/* Accent top line */}
                <div className={`h-[4px] bg-accent-500 w-full transition-all duration-1000 ${
                  cvPhase === 'optimized' ? 'bg-accent-500' : 'bg-gray-300'
                }`}></div>

                <div className="p-5 text-[10px] leading-tight space-y-3 relative">

                  {/* Header */}
                  <div className="transition-all duration-1000">
                    <h2 className="text-[14px] font-bold text-gray-900">Chukwuemeka Obi</h2>
                    <p className={`text-[10px] transition-all duration-1000 ${
                      cvPhase === 'optimized' ? 'text-accent-600 font-semibold' : 'text-gray-500'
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
                  <div className="absolute inset-0 pointer-events-none z-10">
                    <div
                      className="absolute w-full bg-gradient-to-b from-transparent via-accent-500/30 to-transparent transition-all duration-75"
                      style={{
                        height: '60px',
                        top: `${scanProgress * 0.8}%`,
                        boxShadow: '0 0 20px rgba(20, 184, 166, 0.6)'
                      }}
                    ></div>
                    <div className="absolute top-2 right-2 w-2 h-2 bg-accent-500 rounded-full animate-ping"></div>
                  </div>
                )}

                {/* TRANSFORMATION PARTICLES */}
                {cvPhase === 'transforming' && (
                  <div className="absolute inset-0 pointer-events-none z-10">
                    {[...Array(8)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-1 h-1 bg-accent-500 rounded-full animate-ping"
                        style={{
                          left: `${20 + i * 10}%`,
                          top: `${30 + (i % 3) * 20}%`,
                          animationDelay: `${i * 200}ms`,
                          animationDuration: '1.5s'
                        }}
                      ></div>
                    ))}
                  </div>
                )}

              </div>

              {/* FLOATING IMPROVEMENTS */}
              {showImprovements && (
                <div className="absolute top-10 right-[-160px] space-y-3 text-xs animate-fade-up">
                  <div className="bg-accent-500 text-white px-3 py-2 rounded-lg shadow-lg transform transition-all duration-500 animate-bounce">
                    <span className="font-bold">+65% efficiency</span>
                  </div>
                  <div className="bg-accent-500 text-white px-3 py-2 rounded-lg shadow-lg transform transition-all duration-500 animate-bounce delay-200">
                    <span className="font-bold">Stronger metrics</span>
                  </div>
                  <div className="bg-accent-500 text-white px-3 py-2 rounded-lg shadow-lg transform transition-all duration-500 animate-bounce delay-300">
                    <span className="font-bold">Industry keywords</span>
                  </div>
                  <div className="bg-accent-500 text-white px-3 py-2 rounded-lg shadow-lg transform transition-all duration-500 animate-bounce delay-500">
                    <span className="font-bold">ATS optimized</span>
                  </div>
                </div>
              )}

              {/* Status indicator */}
              <div className="absolute bottom-[-60px] left-1/2 transform -translate-x-1/2">
                <div className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all duration-500 ${
                  cvPhase === 'initial' ? 'bg-gray-500/20 text-gray-400' :
                  cvPhase === 'scanning' ? 'bg-accent-500/20 text-accent-400 animate-pulse' :
                  cvPhase === 'transforming' ? 'bg-accent-500/30 text-accent-300' :
                  'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {cvPhase === 'initial' && 'Ready to scan'}
                  {cvPhase === 'scanning' && 'Analyzing CV...'}
                  {cvPhase === 'transforming' && 'Optimizing content...'}
                  {cvPhase === 'optimized' && '✨ Transformation complete'}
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
