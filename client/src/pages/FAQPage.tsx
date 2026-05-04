import { Link } from 'react-router-dom';
import Icon from '../components/Icon';

const FAQS = [
  {
    q: "How many free analyses do I get?",
    a: "Every new user gets 2 free analyses — no signup, no card required. You can earn more by referring a friend (+2 credits when they complete their first analysis) or leaving a review after your first analysis (+1 credit)."
  },
  {
    q: "What file types can I upload?",
    a: "NextRole NG accepts PDF and DOCX files. You can also paste your CV text directly if you prefer. For best results, upload a single-column PDF — complex layouts like Canva templates may affect extraction quality."
  },
  {
    q: "Is my CV data stored or shared?",
    a: "No. Your CV content is processed in memory to generate your analysis and is not stored in our database. We use Google Gemini AI to power the analysis — by using NextRole NG you agree to Google's data handling policies for their AI services. Your usage ID and score are stored to manage your credits."
  },
  {
    q: "Why is my score low?",
    a: "Your score reflects how well your current CV aligns with the role you selected — based on keyword match, bullet quality, and Nigerian market standards for that role. A low score means there are specific gaps the analysis has identified. Read your Straight Talk section — it names exactly what's holding you back and what to do about it. A low score with honest feedback is more useful than a fake high score."
  },
  {
    q: "What makes NextRole NG different from other CV tools?",
    a: "Most CV tools are built for generic international markets. NextRole NG is built specifically for Nigeria — it understands NYSC, knows that GTBank requires a 2:1, knows the difference between a Lagos tech CV and a graduate trainee application for Dangote. The role modules are built with real Nigerian HR context, not generic advice."
  },
  {
    q: "What roles does NextRole NG support?",
    a: "Graduate Trainee, Tech & Engineering, Sales & Business Development, Admin & Operations, Customer Service, Marketing, Finance & Accounting, HR & People, Project Management, Data Analysis, and Other."
  },
  {
    q: "I refreshed the page and lost my results. What happened?",
    a: "Your results are saved locally in your browser. If you cleared your browser data or switched devices, the results won't be available. Your credit has still been used. If this happens, contact us on WhatsApp and we'll restore your credit manually."
  },
  {
    q: "How do I get more credits?",
    a: "Three ways: refer a friend using your unique referral link on the results page (+2 credits automatically when they complete their first analysis), leave a review after your analysis (+1 credit), or message us on WhatsApp to purchase additional credits."
  },
  {
    q: "Can I use NextRole NG on my phone?",
    a: "Yes. NextRole NG works on mobile browsers. Chrome on Android gives the best experience."
  }
];

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-charcoal-900 text-white pb-20">
      <nav className="border-b border-white/5 py-6">
        <div className="max-w-4xl mx-auto px-6 flex justify-between items-center">
          <Link to="/" className="text-xl font-bold tracking-tighter flex items-center gap-3">
            <img src="/logo-transparent.webp" alt="NextRole NG" className="w-8 h-8 object-contain" width={200} height={76} />
            NextRole<span className="text-accent-500">NG</span>
          </Link>
          <Link to="/" className="text-xs font-bold uppercase tracking-widest text-white/40 hover:text-white transition-colors">Back to Home</Link>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 mt-16 animate-fade-up">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-black mb-4 tracking-tight">FAQ</h1>
          <p className="text-white/40 font-medium">Everything you need to know about NextRole NG.</p>
        </div>

        <div className="space-y-6">
          {FAQS.map((faq, idx) => (
            <div key={idx} className="bg-white/5 border border-white/5 rounded-2xl p-8 hover:border-white/10 transition-all">
              <h3 className="text-lg font-bold text-white mb-3 flex items-start gap-3">
                <span className="text-accent-500">Q:</span>
                {faq.q}
              </h3>
              <p className="text-white/60 leading-relaxed pl-8">
                {faq.a}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-20 p-8 bg-accent-500/10 rounded-3xl border border-accent-500/20 text-center">
          <h2 className="text-xl font-bold text-white mb-2">Still have questions?</h2>
          <p className="text-white/60 text-sm mb-6">We're here to help you land your next role.</p>
          <a href="https://wa.me/2347067801635" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-400 text-white px-6 py-3 rounded-xl font-bold transition-all active:scale-95">
            <Icon name="chat" className="text-base" />
            Message on WhatsApp
          </a>
        </div>
      </main>
    </div>
  );
}
