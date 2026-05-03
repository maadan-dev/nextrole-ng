import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';

const LandingPage = () => {
  const [cvPhase, setCvPhase] = useState<'initial' | 'scanning' | 'transforming' | 'optimized'>('initial');
  const [scanProgress, setScanProgress] = useState(0);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  // CV transformation animation sequence
  useEffect(() => {
    let cancelled = false;

    const runSequence = () => {
      if (cancelled) return;
      // Clear any previous timeouts before scheduling new ones
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];

      const schedule = (delay: number, action: () => void) => {
        const id = setTimeout(() => { if (!cancelled) action(); }, delay);
        timeoutsRef.current.push(id);
      };

      schedule(2000, () => setCvPhase('scanning'));
      schedule(4000, () => setScanProgress(100));
      schedule(4500, () => setCvPhase('transforming'));
      schedule(8000, () => setCvPhase('optimized'));
      schedule(12000, () => {
        setCvPhase('initial');
        setScanProgress(0);
        runSequence();
      });
    };

    runSequence();

    return () => {
      cancelled = true;
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
    };
  }, []);

  return (
    <div className="relative bg-[#0F1115] min-h-screen text-white font-sans selection:bg-accent-500/30 overflow-x-hidden">
      
      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#0F1115]/80 backdrop-blur-xl border-b border-white/5 transition-all duration-300">
        <nav className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center group">
            <img src="/logo-transparent.png" alt="NextRole NG" className="h-10 md:h-12 w-auto group-hover:opacity-90 transition-opacity" />
          </Link>
          <div className="hidden md:flex items-center gap-10 text-xs font-bold uppercase tracking-widest text-white/60">
            <a href="#how-it-works" className="hover:text-accent-400 transition-colors">How It Works</a>
            <a href="#pricing" className="hover:text-accent-400 transition-colors">Pricing</a>
          </div>
          <div>
            <Link to="/tool" className="btn-primary !px-6 !py-2.5 !text-sm shadow-[0_0_20px_rgba(20,184,166,0.2)] hover:shadow-[0_0_30px_rgba(20,184,166,0.4)] transition-all">Check My CV</Link>
          </div>
        </nav>
      </header>

      <main className="pt-24">
        
        {/* 🔴 HERO SECTION */}
        <section className="relative pt-20 pb-24 md:pb-32 px-4 md:px-6 overflow-hidden">
          <div className="absolute inset-0 bg-accent-500/5 blur-[150px] opacity-60 pointer-events-none"></div>
          
          <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 md:gap-24 items-center relative z-10">
            {/* Left */}
            <div className="animate-fade-up">
              <h1 className="text-5xl md:text-[5rem] font-black leading-[1.05] mb-8 tracking-tighter">
                You're not getting callbacks because of your CV.
              </h1>
              <p className="text-xl md:text-2xl text-white/70 mb-10 font-medium leading-relaxed">
                Not your skills. Not your degree.<br />
                <span className="text-white font-bold">Your CV is misaligned with what Nigerian employers actually look for.</span>
              </p>
              
              <div className="bg-[#1A1D24] border border-red-500/20 rounded-2xl p-6 mb-10 relative overflow-hidden">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500"></div>
                <p className="text-xs font-bold text-red-400 uppercase tracking-widest mb-2">What a recruiter sees when your CV is misaligned:</p>
                <p className="text-xl md:text-2xl font-bold text-white mb-4">"You are a high-risk hire."</p>
                <p className="text-sm md:text-base text-white/60">
                  Most tools give you a fake 90% score and send you on your way. <strong className="text-white">NextRole NG tells you the truth — and shows you exactly what to fix.</strong>
                </p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                <Link to="/tool" className="btn-primary text-lg px-8 py-4 shadow-[0_0_40px_rgba(20,184,166,0.4)] hover:shadow-[0_0_50px_rgba(20,184,166,0.6)] w-full sm:w-auto text-center font-bold">
                  Check My CV — Free <span className="opacity-80 font-normal ml-1">(2 credits)</span>
                </Link>
                <div className="flex flex-col justify-center sm:h-[60px]">
                   <p className="text-xs font-bold text-white/50 text-center sm:text-left">No signup • No card • Takes 2 minutes</p>
                </div>
              </div>
            </div>

            {/* Right - CV Animation */}
            <div className="relative flex justify-center items-center animate-fade-up">
              <div className={`absolute w-[400px] h-[400px] bg-accent-500/20 blur-[100px] rounded-full transition-all duration-1000 pointer-events-none ${
                cvPhase === 'scanning' || cvPhase === 'transforming' ? 'opacity-100 scale-110' : 'opacity-40 scale-100'
              }`}></div>
              
              {/* CV Paper */}
              <div className="relative w-[280px] md:w-[340px] aspect-[210/297] bg-[#F8F9FA] text-gray-800 rounded-lg shadow-2xl overflow-hidden transform transition-all duration-1000 group hover:rotate-1 hover:scale-[1.02]">
                <div className={`relative z-10 h-2 w-full transition-all duration-1000 ${
                  cvPhase === 'optimized' ? 'bg-accent-500' : 'bg-gray-300'
                }`}></div>
                
                <div className="p-6 md:p-8 text-[10px] md:text-[11px] leading-relaxed space-y-4 relative z-10">
                   <div className="transition-all duration-1000 border-b border-gray-200 pb-3">
                    <h2 className="text-[16px] md:text-[18px] font-extrabold text-gray-900 tracking-tight">Adeola Ojo</h2>
                    <p className={`text-[11px] md:text-[12px] mt-1 transition-all duration-1000 uppercase tracking-widest ${
                      cvPhase === 'optimized' ? 'text-accent-600 font-bold' : 'text-gray-500 font-semibold'
                    }`}>
                      {cvPhase === 'optimized' ? 'Digital Marketing Manager' : 'Social Media Exec'}
                    </p>
                  </div>
                  <p className="transition-all duration-1000 text-gray-700">
                    {cvPhase === 'optimized' ? (
                      <>Spearheaded full-funnel digital campaigns targeting <span className="font-bold text-accent-600">Lagos SMEs</span>, driving <span className="font-bold text-accent-600">45% YoY revenue growth</span> and reducing CAC by <span className="font-bold text-accent-600">30%</span>.</>
                    ) : (
                      <>Posted on social media and ran ads for the company. Managed budget and created content.</>
                    )}
                  </p>
                  <div className="transition-all duration-1000">
                    <p className="font-bold mb-1 text-gray-900">Experience</p>
                    <ul className="space-y-1 text-gray-700">
                      {cvPhase === 'optimized' ? (
                        <>
                          <li>• Grew brand Instagram from 2,400 to 11,000 followers in 6 months, generating 200+ qualified MQLs</li>
                          <li>• Optimized Meta Ad campaigns reducing ad spend by 40% while maintaining conversion volume</li>
                          <li>• Executed Q3 content calendar resulting in 15% increase in engagement across all platforms</li>
                        </>
                      ) : (
                        <>
                          <li>• Managed social media accounts for the company</li>
                          <li>• Created graphics using Canva</li>
                          <li>• Responded to customer comments and DMs</li>
                        </>
                      )}
                    </ul>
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
                  </div>
                )}
              </div>
              
              {/* Status indicator */}
              <div className="absolute bottom-[-60px] left-1/2 transform -translate-x-1/2 w-[240px] z-30">
                <div className={`flex items-center justify-center gap-3 px-5 py-3 rounded-xl text-[11px] md:text-xs font-bold uppercase tracking-widest transition-all duration-500 shadow-xl border ${
                  cvPhase === 'initial' ? 'bg-[#1A1D24] border-white/10 text-gray-400' :
                  cvPhase === 'scanning' ? 'bg-[#1A1D24] border-accent-500/40 text-accent-400 shadow-[0_0_25px_rgba(20,184,166,0.25)]' :
                  cvPhase === 'transforming' ? 'bg-[#1A1D24] border-accent-500/60 text-white shadow-[0_0_35px_rgba(20,184,166,0.35)]' :
                  'bg-accent-900 border-accent-500/60 text-accent-400 shadow-[0_0_35px_rgba(20,184,166,0.3)]'
                } backdrop-blur-lg`}>
                  {cvPhase === 'initial' && <><span className="w-2 h-2 rounded-full bg-gray-500"></span>Ready</>}
                  {cvPhase === 'scanning' && <><span className="material-symbols-outlined text-[14px] animate-spin">sync</span>Scanning...</>}
                  {cvPhase === 'transforming' && <><span className="material-symbols-outlined text-[14px] animate-pulse">auto_awesome</span>Rewriting...</>}
                  {cvPhase === 'optimized' && <><span className="material-symbols-outlined text-[14px]">check_circle</span>Optimized</>}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 🟡 SECTION 2 — RELATABLE PAIN */}
        <section className="py-24 bg-[#14171C] border-y border-white/5 relative">
          <div className="max-w-4xl mx-auto px-4 text-center">
            <h2 className="text-3xl md:text-5xl font-bold mb-8 text-white leading-tight">
              You've been applying… <br className="hidden md:block"/>but nothing is happening.
            </h2>
            <div className="flex justify-center gap-4 md:gap-8 mb-12 text-white/50 text-lg md:text-xl font-medium">
              <span className="flex items-center gap-2"><span className="material-symbols-outlined text-red-500">close</span> No callbacks.</span>
              <span className="flex items-center gap-2"><span className="material-symbols-outlined text-red-500">close</span> No interviews.</span>
              <span className="flex items-center gap-2"><span className="material-symbols-outlined text-red-500">close</span> Just silence.</span>
            </div>
            <div className="bg-accent-500/10 border border-accent-500/20 rounded-2xl p-8 max-w-2xl mx-auto transform hover:scale-[1.02] transition-transform">
              <p className="text-xl md:text-2xl font-bold text-white mb-2">It's not because you're not qualified.</p>
              <p className="text-accent-400 text-lg md:text-xl font-medium">It's because your CV isn't speaking the language recruiters expect.</p>
            </div>
          </div>
        </section>

        {/* 🟢 SECTION 3 — WHAT NEXTROLE DOES */}
        <section className="py-32 px-4 md:px-6 relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent-500/5 blur-[150px] rounded-full pointer-events-none"></div>
          <div className="max-w-7xl mx-auto relative z-10">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-black mb-6">NextRole NG rewrites your CV <br/><span className="text-accent-500">for the Nigerian job market.</span></h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
              {[
                { icon: 'join_inner', title: 'Match', desc: 'We match your CV to real job descriptions.' },
                { icon: 'key', title: 'Insert', desc: 'We insert the keywords recruiters filter for.' },
                { icon: 'edit_square', title: 'Rewrite', desc: 'We rewrite your bullets to show impact — not tasks.' },
                { icon: 'gpp_maybe', title: 'Honesty', desc: "We tell you honestly if you're a weak fit." }
              ].map((item, i) => (
                <div key={i} className="bg-[#1A1D24] border border-white/5 rounded-2xl p-8 hover:border-accent-500/30 transition-colors group">
                  <div className="w-12 h-12 bg-accent-500/10 rounded-xl flex items-center justify-center mb-6 text-accent-500 group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined">{item.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3 text-white">{item.title}</h3>
                  <p className="text-white/60 font-medium">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ⚫ SECTION 4 — BEFORE / AFTER */}
        <section className="py-24 bg-black px-4 md:px-6 border-y border-white/5">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-black mb-4">Same experience. <span className="text-accent-500">Different outcome.</span></h2>
              <p className="text-xl text-white/50 font-medium">This is the difference between getting ignored… and getting called.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              {/* Before */}
              <div className="bg-[#14171C] border border-white/5 rounded-3xl p-8 md:p-12 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-red-500/50"></div>
                <div className="inline-block bg-red-500/10 text-red-400 font-bold px-4 py-1.5 rounded-full text-xs tracking-widest mb-6 border border-red-500/20">
                  BEFORE (THE REJECT PILE)
                </div>
                <p className="text-xl md:text-2xl font-medium text-white/50 italic leading-relaxed">
                  "Managed social media accounts for the company"
                </p>
              </div>

              {/* After */}
              <div className="bg-gradient-to-br from-[#1A2624] to-[#0F1A18] border border-accent-500/30 rounded-3xl p-8 md:p-12 shadow-[0_0_50px_rgba(20,184,166,0.15)] relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-accent-500"></div>
                <div className="absolute top-0 right-0 w-32 h-32 bg-accent-500/20 blur-[50px] pointer-events-none"></div>
                <div className="inline-block bg-accent-500/20 text-accent-400 font-bold px-4 py-1.5 rounded-full text-xs tracking-widest mb-6 border border-accent-500/40 flex items-center gap-2 w-fit relative z-10">
                  <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse"></span>
                  AFTER (THE INTERVIEW)
                </div>
                <p className="text-xl md:text-2xl font-bold text-white leading-relaxed relative z-10">
                  "Grew Instagram from 2,400 to 11,000 followers in 6 months targeting <span className="text-accent-400">Lagos SMEs</span>, reducing ad spend by <span className="text-accent-400">40%</span>"
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 🟣 SECTION 5 — WHY NIGERIA-SPECIFIC MATTERS */}
        <section className="py-32 px-4 md:px-6 relative">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl md:text-5xl font-black mb-6">Built for Nigeria. <br/><span className="text-white/40">Not adapted for it.</span></h2>
              <p className="text-xl text-white/60 font-medium mb-8">Most CV tools are built for the US. They don't understand:</p>
              <ul className="space-y-4 mb-10">
                {['NYSC', 'Graduate trainee programs', 'Nigerian hiring filters', 'Local company expectations'].map((item, i) => (
                  <li key={i} className="flex items-center gap-4 text-lg font-bold text-white/80">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-red-500/10 text-red-500 border border-red-500/20">✕</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="bg-accent-500 text-charcoal-900 rounded-3xl p-10 md:p-14 shadow-[0_0_40px_rgba(20,184,166,0.3)]">

              <h4 className="text-5xl font-black mb-10">We do.</h4>
              <p className="text-xl font-bold mb-6 opacity-90">Whether you're applying to:</p>
              <div className="grid grid-cols-2 gap-4 mb-10">
                {['Access Bank ELTP', 'GTBank', 'Nestlé', 'Tech startups'].map((item, i) => (
                  <div key={i} className="bg-white/20 px-4 py-3 rounded-xl font-bold text-center border border-white/20">
                    {item}
                  </div>
                ))}
              </div>
              <p className="text-2xl font-black italic">Your CV is tailored for how THEY hire.</p>
            </div>
          </div>
        </section>

        {/* 🔵 SECTION 6 — KEY DIFFERENTIATORS */}
        <section className="py-24 bg-[#14171C] border-y border-white/5 px-4 md:px-6">
          <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-8">
            <div className="bg-[#1A1D24] p-10 rounded-3xl border border-white/5 hover:border-accent-500/30 transition-colors">
              <div className="w-14 h-14 bg-accent-500/10 rounded-2xl flex items-center justify-center mb-6 text-accent-500">
                <span className="material-symbols-outlined text-3xl">military_tech</span>
              </div>
              <h3 className="text-2xl font-bold mb-4">NYSC Valuation</h3>
              <p className="text-white/60 font-medium leading-relaxed">We don't just list NYSC. We position it the way Nigerian recruiters actually interpret it.</p>
            </div>
            
            <div className="bg-[#1A1D24] p-10 rounded-3xl border border-white/5 hover:border-accent-500/30 transition-colors">
              <div className="w-14 h-14 bg-accent-500/10 rounded-2xl flex items-center justify-center mb-6 text-accent-500">
                <span className="material-symbols-outlined text-3xl">gpp_good</span>
              </div>
              <h3 className="text-2xl font-bold mb-4">Honest Alignment</h3>
              <p className="text-white/60 font-medium leading-relaxed">If your CV is weak for a role, we tell you. No fake scores. No sugarcoating.</p>
            </div>

            <div className="bg-[#1A1D24] p-10 rounded-3xl border border-white/5 hover:border-accent-500/30 transition-colors">
              <div className="w-14 h-14 bg-accent-500/10 rounded-2xl flex items-center justify-center mb-6 text-accent-500">
                <span className="material-symbols-outlined text-3xl">tune</span>
              </div>
              <h3 className="text-2xl font-bold mb-4">Role-Specific Optimization</h3>
              <p className="text-white/60 font-medium leading-relaxed">Banking CV ≠ Tech CV ≠ FMCG CV. We adjust your CV based on your target role.</p>
            </div>
          </div>
        </section>

        {/* 🟠 SECTION 7 — HOW IT WORKS */}
        <section id="how-it-works" className="py-32 px-4 md:px-6">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-black mb-4">3 steps. Under 2 minutes.</h2>
            </div>
            
            <div className="relative">
              {/* Connecting Line */}
              <div className="hidden md:block absolute top-12 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent-500/30 to-transparent"></div>
              
              <div className="grid md:grid-cols-3 gap-12 text-center relative z-10">
                <div>
                  <div className="w-24 h-24 mx-auto bg-[#1A1D24] border-2 border-accent-500/30 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(20,184,166,0.15)] text-accent-400">
                    <span className="text-3xl font-black">1</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3">Upload CV</h3>
                  <p className="text-white/50 font-medium">PDF, DOCX, or paste it.</p>
                </div>
                
                <div>
                  <div className="w-24 h-24 mx-auto bg-[#1A1D24] border-2 border-accent-500/30 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(20,184,166,0.15)] text-accent-400">
                    <span className="text-3xl font-black">2</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3">Choose role</h3>
                  <p className="text-white/50 font-medium">Tech, Banking, Graduate Trainee, FMCG, etc.</p>
                </div>
                
                <div>
                  <div className="w-24 h-24 mx-auto bg-accent-500 border-2 border-accent-400 rounded-full flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(20,184,166,0.4)] text-white">
                    <span className="text-3xl font-black">3</span>
                  </div>
                  <h3 className="text-2xl font-bold mb-3">Get results</h3>
                  <p className="text-white/50 font-medium flex flex-col gap-1 items-center">
                    <span>• Optimized CV (PDF)</span>
                    <span>• Honest feedback</span>
                    <span>• Alignment score</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 🟤 SECTION 8 — PRICING */}
        <section id="pricing" className="py-24 bg-[#14171C] border-y border-white/5 px-4 md:px-6">
          <div className="max-w-3xl mx-auto bg-[#1A1D24] border border-white/10 rounded-3xl p-10 md:p-14 text-center shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-accent-500/10 blur-[80px] pointer-events-none"></div>
            
            <h2 className="text-4xl font-black mb-4 relative z-10">Start free. <span className="text-accent-500">No commitment.</span></h2>
            
            <div className="bg-black/30 border border-white/5 rounded-2xl p-8 mb-10 max-w-lg mx-auto relative z-10">
              <ul className="text-left space-y-4">
                <li className="flex items-center gap-4 text-xl font-bold text-white">
                  <span className="w-8 h-8 rounded-full bg-accent-500/20 text-accent-500 flex items-center justify-center text-sm">✓</span>
                  2 free CV checks
                </li>
                <li className="flex items-center gap-4 text-xl font-bold text-white/80">
                  <span className="w-8 h-8 rounded-full bg-accent-500/20 text-accent-500 flex items-center justify-center text-sm">+</span>
                  +1 credit for feedback
                </li>
                <li className="flex items-center gap-4 text-xl font-bold text-white/80">
                  <span className="w-8 h-8 rounded-full bg-accent-500/20 text-accent-500 flex items-center justify-center text-sm">+</span>
                  +2 credits per referral
                </li>
              </ul>
            </div>
            
            <div className="relative z-10">
              <p className="text-white/60 font-medium mb-4">Need more credits?</p>
              <a href="https://wa.me/2347067801645?text=Hi,%20I'd%20like%20to%20get%20more%20credits%20on%20NextRole%20NG" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold py-4 px-8 rounded-xl transition-colors">
                <img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" alt="WhatsApp" className="w-6 h-6" />
                Chat with us on WhatsApp →
              </a>
            </div>
          </div>
        </section>

        {/* 🟢 SECTION 9 — TRUST */}
        <section className="py-24 px-4 md:px-6">
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-2 gap-8">
              <div className="bg-[#1A1D24] p-8 rounded-3xl border border-white/5 relative">
                <span className="absolute top-4 left-4 text-6xl text-white/5 font-serif">"</span>
                <p className="text-xl font-bold text-white/90 italic leading-relaxed mb-6 relative z-10">
                  "The feedback was brutally honest — and accurate."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600"></div>
                  <div>
                    <p className="font-bold text-sm">Product Manager Candidate</p>
                    <p className="text-xs text-white/40">Lagos, Nigeria</p>
                  </div>
                </div>
              </div>
              
              <div className="bg-[#1A1D24] p-8 rounded-3xl border border-white/5 relative">
                <span className="absolute top-4 left-4 text-6xl text-white/5 font-serif">"</span>
                <p className="text-xl font-bold text-white/90 italic leading-relaxed mb-6 relative z-10">
                  "The ATS score rating is actually really helpful."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-400 to-accent-600"></div>
                  <div>
                    <p className="font-bold text-sm">Graduate Trainee Applicant</p>
                    <p className="text-xs text-white/40">Abuja, Nigeria</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 🔴 FINAL CTA */}
        <section className="py-32 px-4 md:px-6 bg-gradient-to-b from-transparent to-accent-500/10 border-t border-accent-500/20 text-center relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjAsIDE4NCwgMTY2LCAwLjEpIi8+PC9zdmc+')] [mask-image:linear-gradient(to_bottom,transparent,black_80%)]"></div>
          <div className="max-w-3xl mx-auto relative z-10">
            <h2 className="text-4xl md:text-6xl font-black mb-6 tracking-tight text-white">
              Stop submitting CVs that <span className="text-accent-500">disappear into silence.</span>
            </h2>
            <p className="text-xl md:text-2xl text-white/60 mb-12 font-medium">
              Find out exactly what's wrong — and fix it in minutes.
            </p>
            <div className="flex flex-col items-center gap-6">
              <Link to="/tool" className="inline-flex items-center justify-center px-10 py-5 bg-accent-500 hover:bg-accent-400 text-charcoal-900 text-lg font-black rounded-2xl shadow-[0_0_40px_rgba(20,184,166,0.4)] hover:scale-105 transition-all">
                Optimize My CV — It's Free →
              </Link>
              <p className="text-sm font-bold text-white/40 uppercase tracking-widest flex items-center gap-3">
                <span>No signup</span> • <span>No card</span> • <span className="text-accent-500">Just clarity</span>
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      
      {/* Custom animations */}
      <style>
        {`
          @keyframes fade-up {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .animate-fade-up {
            animation: fade-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          }
        `}
      </style>
    </div>
  );
};

export default LandingPage;
