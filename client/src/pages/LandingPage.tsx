import { Link } from 'react-router-dom';

const LandingPage = () => {
  return (
    <div className="relative bg-white min-h-screen text-brand-950 font-sans selection:bg-brand-100 overflow-x-hidden">

      {/* Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
        <nav className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-600 rounded-lg flex items-center justify-center">
              <span className="material-symbols-outlined text-white font-bold text-xl">architecture</span>
            </div>
            <span className="text-xl font-black tracking-tight text-brand-950 font-display">NextRole <span className="text-brand-600">NG</span></span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-gray-600">
            <a href="#how-it-works" className="hover:text-brand-600 transition-colors">How it Works</a>
            <a href="#features" className="hover:text-brand-600 transition-colors">Intelligence</a>
            <Link to="/tool" className="text-brand-600 hover:text-brand-800 transition-colors">Optimizer</Link>
          </div>
          <div className="flex gap-4">
            <Link to="/tool" className="btn-primary !px-4 !py-2 text-sm md:!px-6 md:!py-2.5 md:text-base">Get Started</Link>
          </div>
        </nav>
      </header>

      <main className="pt-24">
        {/* Hero Section */}
        <section className="relative pt-8 md:pt-20 pb-32 px-4 md:px-6">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 mb-8">
              <span className="flex h-2 w-2 rounded-full bg-emerald-600 animate-pulse"></span>
              <span className="text-xs font-bold tracking-widest text-emerald-700 uppercase">Built for Nigerian Professionals</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-black font-display tracking-tight leading-tight mb-8 text-brand-950">
              One CV. Every Role. <br />
              <span className="text-brand-600">Built for Nigeria.</span>
            </h1>
            <p className="text-xl text-gray-600 mb-12 max-w-2xl leading-relaxed mx-auto font-medium">
              Stop sending the same CV to every job. NextRole NG tailors your CV to match each role in minutes — no fake experience, just smarter positioning.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/tool" className="btn-primary text-lg px-8 py-4">Start Optimizing</Link>
              <a href="#how-it-works" className="btn-secondary text-lg px-8 py-4">View Process</a>
            </div>
            <p className="mt-8 text-sm text-gray-500 font-medium">🔒 Your CV is never stored on our servers or used to train AI models.</p>
          </div>
        </section>

        {/* How it Works */}
        <section id="how-it-works" className="py-24 px-4 md:px-6 bg-gray-50 border-y border-gray-200">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-black mb-4 tracking-tight">The Three-Phase Process</h2>
              <p className="text-gray-600 max-w-2xl mx-auto text-lg">Three simple steps to a stronger application.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                { step: "01", icon: "upload_file", title: "Upload CV", desc: "Upload your CV as a PDF — we extract everything automatically." },
                { step: "02", icon: "psychology", title: "Paste Job Description", desc: "Paste the job description from Jobberman, LinkedIn, or anywhere." },
                { step: "03", icon: "architecture", title: "Download Tailored CV", desc: "Download a tailored PDF ready to send — honest, clean, no invented experience." }
              ].map((item, idx) => (
                <div key={idx} className="minimal-card p-10 relative overflow-hidden group">
                  <div className="text-8xl font-black text-gray-100 absolute -top-4 -right-4 transition-colors group-hover:text-brand-50">{item.step}</div>
                  <div className="w-14 h-14 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center mb-8 relative z-10 transition-colors group-hover:bg-brand-100">
                    <span className="material-symbols-outlined text-brand-600 text-2xl">{item.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-3 relative z-10">{item.title}</h3>
                  <p className="text-gray-600 leading-relaxed font-medium relative z-10">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Intelligence Breakdown */}
        <section id="features" className="py-24 px-4 md:px-6 relative bg-white">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-16 items-center">
            <div className="md:w-1/2">
              <h2 className="text-3xl md:text-5xl font-black mb-8 leading-tight">Engineered for <br /> <span className="text-emerald-600">Local Context</span>.</h2>
              <div className="space-y-8">
                {[
                  { icon: "verified", title: "NYSC Valuation", desc: "Strategic framing of service year achievements for corporate roles." },
                  { icon: "location_city", title: "Sector Specifics", desc: "Tailored terminology for Nigerian Institutions and Tech hubs." },
                  { icon: "analytics", title: "Honest Alignment", desc: "A realistic match score based on practical hiring metrics." }
                ].map((f, i) => (
                  <div key={i} className="flex items-start gap-5">
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center border border-gray-200">
                      <span className="material-symbols-outlined text-gray-700">{f.icon}</span>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold mb-1 text-brand-950">{f.title}</h4>
                      <p className="text-gray-600 leading-relaxed text-sm font-medium">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:w-1/2 w-full">
              <div className="minimal-card p-8 border-l-4 border-l-emerald-500 rounded-xl relative bg-white overflow-hidden shadow-xl shadow-gray-200/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full -z-10"></div>
                <div className="flex justify-between items-center mb-8 border-b border-gray-100 pb-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-gray-500">System Output</span>
                  <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">Live Analysis</span>
                </div>
                <div className="space-y-6">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="text-[10px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Raw Input</div>
                    <p className="text-sm font-medium italic text-gray-600">"Taught Mathematics to students and marked exam scripts during NYSC."</p>
                  </div>
                  <div className="bg-brand-50 p-5 rounded-lg border border-brand-100 relative">
                    <span className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 bg-white border-2 border-brand-500 rounded-full"></span>
                    <div className="text-[10px] font-black tracking-widest text-brand-600 mb-2 ml-4">OPTIMIZED OUTPUT</div>
                    <p className="text-sm leading-relaxed font-semibold text-brand-900 ml-4">"Managed daily instruction for 100+ secondary students, implementing structured performance tracking that improved pass rates by 15% over two academic terms."</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-32 px-4 md:px-6 bg-brand-950 text-center">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-4xl md:text-6xl font-black mb-6 tracking-tight text-white">
              Ready to stand out?
            </h2>
            <p className="text-lg text-gray-300 mb-10 font-medium">Built for Nigerian graduates applying smarter.</p>
            <Link to="/tool" className="btn-primary text-lg px-10 py-5 bg-brand-600 hover:bg-brand-500 text-white shadow-xl">
              Tailor My CV Free
            </Link>
          </div>
        </section>
      </main>

      <footer className="py-12 px-4 md:px-6 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center text-center md:text-left gap-8">
          <div>
            <div className="text-xl font-black tracking-tight mb-2 text-brand-950">NextRole <span className="text-brand-600">NG</span></div>
            <p className="text-gray-500 text-sm font-medium">Built for Nigerian job seekers.</p>
          </div>
          <div className="text-sm font-medium text-gray-500 mt-1 md:mt-0">
            © 2026 NextRole NG
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
