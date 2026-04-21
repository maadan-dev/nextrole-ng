import { Link } from 'react-router-dom';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-charcoal-900 text-white pb-20">
      <nav className="border-b border-white/5 py-6">
        <div className="max-w-4xl mx-auto px-6 flex justify-between items-center">
          <Link to="/" className="text-xl font-bold tracking-tighter flex items-center gap-2">
            <span className="w-8 h-8 bg-accent-500 rounded-lg flex items-center justify-center">
                <span className="material-symbols-outlined text-white text-lg">bolt</span>
            </span>
            NextRole<span className="text-accent-500">NG</span>
          </Link>
          <Link to="/" className="text-xs font-bold uppercase tracking-widest text-white/40 hover:text-white transition-colors">Back to Home</Link>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 mt-16 animate-fade-up">
        <h1 className="text-4xl font-black mb-4">Privacy Policy</h1>
        <p className="text-white/40 font-medium mb-12 uppercase tracking-[0.2em] text-xs">Last Updated: April 21, 2026</p>

        <div className="space-y-12 text-white/70 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-white mb-4">1. Information We Collect</h2>
            <p className="mb-4">
              NextRole NG is designed as a "privacy-first" tool. We do not require account creation or personal logins. However, to provide our services, we process the following data:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>CV/Resume Data:</strong> When you upload a document, its contents are temporarily extracted and processed to generate analysis. This data is processed in-memory and is not stored permanently in our primary databases.</li>
              <li><strong>Usage Tracking:</strong> We use a unique browser-based ID (UUID) stored in your local storage to manage your analysis credits.</li>
              <li><strong>Feedback:</strong> If you choose to provide feedback, the text you submit is stored along with your usage ID.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white mb-4">2. How We Use Data</h2>
            <p>
              Your data is used exclusively to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2">
              <li>Generate AI-driven CV optimization strategies.</li>
              <li>Maintain your free usage limits.</li>
              <li>Improve the product based on your direct feedback.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white mb-4">3. Data Sharing</h2>
            <p>
              We do not sell or trade your data. Your CV text is sent to Google Gemini AI for processing via their API. By using this tool, you agree to Google's data handling policies regarding their generative AI services.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white mb-4">4. Storage & Security</h2>
            <p>
              Since we do not offer user accounts, we do not store your original CV files. Once your browser session is closed or cleared, your data is no longer accessible by our servers unless you re-upload it.
            </p>
          </section>

          <section className="bg-white/5 p-8 rounded-3xl border border-white/5">
            <h2 className="text-lg font-bold text-white mb-2">Questions?</h2>
            <p className="text-sm">If you have concerns about your privacy, please contact our team via the feedback portal in the application.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
