import { useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';

const LandingPage = () => {
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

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
          <Link to="/" className="text-2xl font-black tracking-tighter flex items-center gap-3">
            <img src="/logo.png" alt="Logo" className="w-10 h-10 object-contain" />
            NextRole<span className="text-accent-500">NG</span>
          </Link>
          <div className="hidden md:flex items-center gap-8 text-xs font-bold uppercase tracking-widest text-white/50">
            <a href="#how-it-works" className="hover:text-accent-500 transition-colors">Process</a>
            <a href="#demo" className="hover:text-accent-500 transition-colors">Demo</a>
            <Link to="/tool" className="hover:text-accent-500 transition-colors">Optimizer</Link>
          </div>
          <div>
            <Link to="/tool" className="btn-primary !px-5 !py-2 !text-sm">Start Free</Link>
          </div>
        </nav>
      </header>

      <main className="pt-24">
        {/* Hero Section */}
        <section className="relative pt-12 md:pt-24 pb-32 px-4 md:px-6">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
            <div className="text-left animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-8">
                <span className="flex h-1.5 w-1.5 rounded-full bg-accent-500"></span>
                <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">Engineered for Nigeria</span>
              </div>
              <h1 className="text-5xl md:text-7xl font-extrabold font-display tracking-tight leading-[1.1] mb-8">
                Turn one CV into <br />
                <span className="text-accent-500">multiple</span> job-ready applications
              </h1>
              <p className="text-lg md:text-xl text-white/60 mb-10 max-w-xl leading-relaxed font-medium">
                Built for the Nigerian job market. NYSC, GTBank, Dangote, FIRS — we know what local recruiters actually want.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <Link to="/tool" className="btn-primary text-lg px-10 py-4 shadow-lg shadow-accent-500/20">Start Free</Link>
                <div className="flex flex-col justify-center gap-1">
                   <span className="text-xs font-bold text-white/40 uppercase tracking-widest ml-1">No signup required</span>
                   <span className="text-[10px] font-semibold text-accent-500/60 uppercase tracking-wider ml-1">2 free credits included</span>
                </div>
              </div>
            </div>

            {/* Preview Card */}
            <div className="relative animate-fade-up group" style={{ animationDelay: '0.15s' }}>
              <div className="absolute inset-0 bg-accent-500/15 blur-[120px] rounded-full -z-10 group-hover:bg-accent-500/25 transition-colors duration-700"></div>
              
              <div className="relative">
                {/* Creative Labels */}
                <div className="absolute top-6 left-6 z-20 px-3 py-1.5 bg-black/40 backdrop-blur-md border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.2em] text-white/40 select-none">
                  Initial CV
                </div>
                <div className="absolute top-6 right-6 z-20 px-3 py-1.5 bg-accent-500/20 backdrop-blur-md border border-accent-500/30 rounded-full text-[10px] font-black uppercase tracking-[0.2em] text-accent-500 shadow-[0_0_20px_rgba(20,184,166,0.2)] select-none flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-accent-500 rounded-full animate-pulse"></span>
                  Optimized
                </div>

                <div className="minimal-card p-2 md:p-3 shadow-2xl relative overflow-hidden transition-all duration-700 group-hover:border-accent-500/30 group-hover:shadow-accent-500/10">
                  <img 
                    src="/cv-mockup.png" 
                    alt="NextRole CV Transformation Mockup" 
                    className="w-full h-auto rounded-xl opacity-95 group-hover:opacity-100 transition-all duration-700"
                  />
                  
                  {/* Subtle Scan Overlay Effect */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-accent-500/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out pointer-events-none"></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Nigerian Local Context Section — MOVED BEFORE How It Works */}
        <section className="py-32 px-4 md:px-6 bg-white/[0.02] border-y border-white/5">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-6">
                <span className="flex h-1.5 w-1.5 rounded-full bg-accent-500"></span>
                <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">What makes us different</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">
                Engineered for<br /><span className="text-accent-500">Local Context.</span>
              </h2>
              <p className="text-white/40 max-w-xl mx-auto text-lg font-medium">Not just another AI tool — built with deep knowledge of the Nigerian hiring landscape.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: "verified",
                  title: "NYSC Valuation",
                  desc: "Strategic framing of service year achievements for corporate roles. We know how to position your PPA."
                },
                {
                  icon: "location_city",
                  title: "Sector Specifics",
                  desc: "Tailored terminology for Nigerian institutions, banks, and tech hubs — from Yabacon Valley to Victoria Island."
                },
                {
                  icon: "analytics",
                  title: "Honest Alignment",
                  desc: "A realistic match score based on practical hiring metrics — not inflated numbers. We tell you the truth."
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
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">See how it works</h2>
              <p className="text-white/40 max-w-xl mx-auto text-lg font-medium">Three simple steps to a stronger application.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                { icon: "upload_file", title: "Upload CV", desc: "Upload your PDF, Word (.docx), or paste your text — we handle the extraction." },
                { icon: "target", title: "Choose job role", desc: "Select from tech, sales, or banking roles tailored for Nigeria." },
                { icon: "auto_awesome", title: "Get optimized CV", desc: "Download your PDF optimized for ATS and human recruiters." }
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
              <h2 className="text-3xl md:text-5xl font-extrabold mb-4 tracking-tight">Real Output Preview</h2>
              <p className="text-white/40 max-w-xl mx-auto text-lg font-medium">Instant belief through measurable results.</p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {/* Raw */}
              <div className="minimal-card p-8 bg-black/20">
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-6 flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-red-500/40"></span>
                   Raw CV Snippet
                </div>
                <p className="text-sm font-medium italic text-white/40 leading-relaxed">
                  "I was a mathematics teacher for 1 year during my NYSC program. I was responsible for teaching students and marking exam scripts."
                </p>
              </div>

              {/* Optimized */}
              <div className="minimal-card p-8 border-accent-500/20 bg-accent-500/[0.03]">
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-500 mb-6 flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-accent-500 animate-pulse"></span>
                   Optimized Version
                </div>
                <p className="text-sm leading-relaxed font-bold text-white/80">
                  "Managed instruction for 120+ senior students, implementing data-driven curriculum adjustments that resulted in a 15% increase in STEM pass rates across two terms."
                </p>
                <div className="flex flex-wrap gap-2 mt-6">
                   <span className="px-2 py-1 bg-accent-500/10 text-[8px] font-black text-accent-500 border border-accent-500/20 rounded uppercase tracking-widest">Improved summary</span>
                   <span className="px-2 py-1 bg-accent-500/10 text-[8px] font-black text-accent-500 border border-accent-500/20 rounded uppercase tracking-widest">Stronger keywords</span>
                   <span className="px-2 py-1 bg-accent-500/10 text-[8px] font-black text-accent-500 border border-accent-500/20 rounded uppercase tracking-widest">Better positioning</span>
                </div>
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
            <h2 className="text-3xl md:text-4xl font-extrabold mb-6 tracking-tight">Start with 2 free credits</h2>
            <p className="text-white/50 text-lg font-medium leading-relaxed mb-4 max-w-2xl mx-auto">
              Every user gets <span className="text-white font-bold">2 free CV optimizations</span> — no signup, no card required. Earn <span className="text-accent-500 font-bold">+1 extra credit</span> by leaving a quick review, or share your referral link with friends to keep going.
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
              Ready to stand out?
            </h2>
            <p className="text-lg text-accent-950/60 mb-10 font-bold uppercase tracking-widest">Start optimizing your CV now</p>
            <Link to="/tool" className="inline-flex items-center justify-center px-10 py-5 bg-charcoal-900 text-white font-extrabold rounded-2xl shadow-2xl hover:bg-black transition-all">
              Try It Free
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
