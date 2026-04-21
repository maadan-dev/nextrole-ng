import { Link } from 'react-router-dom';

const LandingPage = () => {
  return (
    <div className="relative bg-charcoal-900 min-h-screen text-white font-sans selection:bg-accent-500/30 overflow-x-hidden">

      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-charcoal-900/80 backdrop-blur-md border-b border-white/5">
        <nav className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-accent-500 rounded-lg flex items-center justify-center">
              <span className="material-symbols-outlined text-white font-bold text-lg">architecture</span>
            </div>
            <span className="text-lg font-bold tracking-tight text-white font-display">NextRole <span className="text-accent-500">NG</span></span>
          </div>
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
                Tailor your CV to any role in minutes. Apply smarter, not harder. Focus on getting hired, let AI handle the positioning.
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
            <div className="relative animate-fade-up" style={{ animationDelay: '0.15s' }}>
              <div className="absolute inset-0 bg-accent-500/20 blur-[100px] rounded-full -z-10"></div>
              <div className="minimal-card p-4 md:p-6 shadow-2xl relative overflow-hidden">
                <div className="flex gap-4 items-stretch h-[400px]">
                  {/* Before */}
                  <div className="flex-1 bg-white/5 rounded-xl p-4 border border-white/5 grayscale opacity-40">
                    <div className="w-12 h-2 bg-white/20 mb-4"></div>
                    <div className="space-y-2">
                       <div className="w-full h-1.5 bg-white/10"></div>
                       <div className="w-full h-1.5 bg-white/10"></div>
                       <div className="w-3/4 h-1.5 bg-white/10"></div>
                    </div>
                    <div className="mt-8 text-[8px] font-bold uppercase tracking-widest text-white/30 text-center">Before</div>
                  </div>
                  {/* After */}
                  <div className="flex-1 bg-white/10 rounded-xl p-4 border border-accent-500/30 ring-1 ring-accent-500/20">
                     <div className="w-16 h-2 bg-accent-500/40 mb-4 rounded-full"></div>
                     <div className="space-y-3">
                        <div className="w-full h-2 bg-white/20 rounded-full"></div>
                        <div className="w-full h-2 bg-white/20 rounded-full"></div>
                        <div className="w-5/6 h-2 bg-accent-500/30 rounded-full"></div>
                        <div className="w-full h-2 bg-white/20 rounded-full"></div>
                     </div>
                     <div className="mt-12 space-y-2">
                        <div className="w-full h-1.5 bg-white/10 rounded-full"></div>
                        <div className="w-3/4 h-1.5 bg-white/10 rounded-full"></div>
                     </div>
                     <div className="mt-12 text-[10px] font-black uppercase tracking-[0.2em] text-accent-500 text-center">Optimized for Sales Role</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proof Section */}
        <section id="how-it-works" className="py-32 px-4 md:px-6 bg-white/[0.02] border-y border-white/5">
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

        {/* Nigerian Local Context Section */}
        <section className="py-32 px-4 md:px-6">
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


        <section id="demo" className="py-32 px-4 md:px-6">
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

        {/* Waitlist / Pricing Teaser */}
        <section className="py-24 px-4 md:px-6 bg-white/[0.02] border-y border-white/5">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/20 mb-8">
              <span className="flex h-1.5 w-1.5 rounded-full bg-accent-500 animate-pulse"></span>
              <span className="text-[10px] font-bold tracking-[0.2em] text-accent-500 uppercase">Early Access</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold mb-6 tracking-tight">Start with 2 free credits</h2>
            <p className="text-white/50 text-lg font-medium leading-relaxed mb-4 max-w-2xl mx-auto">
              Every user gets <span className="text-white font-bold">2 free credits</span> — no signup, no card required. Plus, get <span className="text-accent-500 font-bold">+1 extra credit</span> just by leaving a quick review after your first optimization.
            </p>
            <p className="text-white/40 text-base font-medium leading-relaxed mb-10 max-w-2xl mx-auto">
              We're building premium plans with unlimited optimizations and priority processing. Join the waitlist for early access and launch pricing.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-10">
              <Link to="/tool" className="btn-primary text-base px-8 py-4">Try It Free Now</Link>
            </div>
            <div className="max-w-xl mx-auto minimal-card p-6 border-accent-500/20">
              <iframe
                src="https://tally.so/embed/ob7okN?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1"
                width="100%"
                height="400"
                frameBorder="0"
                title="Join Waitlist"
                loading="lazy"
                style={{ border: 'none' }}
              ></iframe>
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

      <footer className="py-12 px-4 md:px-6 border-t border-white/5 bg-charcoal-950">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center text-center md:text-left gap-8">
          <div>
            <div className="text-lg font-extrabold tracking-tight mb-2 text-white">NextRole <span className="text-accent-500">NG</span></div>
            <p className="text-white/30 text-[10px] font-bold uppercase tracking-widest">Built for Nigerian job seekers.</p>
          </div>
          <div className="text-[10px] font-bold text-white/20 uppercase tracking-widest">
            © 2026 NextRole NG
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
