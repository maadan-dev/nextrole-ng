import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-charcoal-900 border-t border-white/5 pt-20 pb-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid md:grid-cols-4 gap-12 mb-16">
          <div className="md:col-span-2">
            <Link to="/" className="text-2xl font-bold tracking-tighter flex items-center gap-3 mb-6">
              <img src="/logo.png" alt="NextRole NG" className="w-10 h-10 rounded-xl object-contain bg-white" />
              NextRole<span className="text-accent-500">NG</span>
            </Link>
            <p className="text-white/40 max-w-sm leading-relaxed text-sm">
              The AI-powered CV optimization platform tailored for the Nigerian labor market. Build strategies, fix resumes, and land your next role.
            </p>
          </div>
          
          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white mb-6">Platform</h4>
            <ul className="space-y-4 text-sm text-white/40">
              <li><Link to="/tool" className="hover:text-accent-500 transition-colors">Analyzer</Link></li>
              <li><Link to="/" className="#features" className="hover:text-accent-500 transition-colors">Features</Link></li>
              <li><Link to="/admin/login" className="hover:text-accent-500 transition-colors">Admin Panel</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white mb-6">Legal</h4>
            <ul className="space-y-4 text-sm text-white/40">
              <li><Link to="/privacy" className="hover:text-accent-500 transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-accent-500 transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-white/5 gap-4 text-[10px] font-bold uppercase tracking-widest text-white/20">
          <p>© {currentYear} NextRole NG. All rights reserved.</p>
          <div className="flex gap-6">
            <span>Powered by Gemini AI</span>
            <span>Made for Nigeria</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
