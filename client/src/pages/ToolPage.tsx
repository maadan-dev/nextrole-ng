import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import AnalysisResult from '../components/AnalysisResult'
import type { AnalysisResponse } from '../components/AnalysisResult'
import { useUsageLimit } from '../hooks/useUsageLimit'
import UsageLimitScreen from '../components/UsageLimitScreen'
import Footer from '../components/Footer'

type Step = 'UPLOAD' | 'ROLE_JD' | 'RESULTS' | 'LIMIT'
type InputMode = 'file' | 'paste'

const LOADING_MESSAGES = [
  "Reading your CV...",
  "Extracting your experience and achievements...",
  "Analysing job requirements...",
  "Matching your profile to the role...",
  "Rewriting your bullet points...",
  "Building your tailored CV...",
  "Almost done..."
];

const ROLES_POPULAR = [
  { value: "graduate-trainee", label: "Graduate Trainee", icon: "school" },
  { value: "tech", label: "Tech & Engineering", icon: "code" },
  { value: "sales", label: "Sales & Business Dev", icon: "trending_up" },
];

const ROLES_ALL = [
  { value: "admin", label: "Admin & Operations", icon: "folder_managed" },
  { value: "customer-service", label: "Customer Service", icon: "support_agent" },
  { value: "marketing", label: "Marketing", icon: "campaign" },
  { value: "finance", label: "Finance & Accounting", icon: "account_balance" },
  { value: "hr", label: "HR & People", icon: "groups" },
  { value: "project-management", label: "Project Management", icon: "timeline" },
  { value: "data-analysis", label: "Data Analysis", icon: "bar_chart" },
];

const ROLES_OTHER = [
  { value: "", label: "Other / Not Listed", icon: "more_horiz" },
];

const ROLES = [...ROLES_POPULAR, ...ROLES_ALL, ...ROLES_OTHER];

function ToolPage() {
  const [currentStep, setCurrentStep] = useState<Step>('UPLOAD')
  const [inputMode, setInputMode] = useState<InputMode>('file')
  const [file, setFile] = useState<File | null>(null)
  const [pastedText, setPastedText] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [tosNudge, setTosNudge] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hasCompletedAnalysis, setHasCompletedAnalysis] = useState(false)

  const tosRef = useRef<HTMLLabelElement>(null);

  // Load saved results from localStorage on mount
  useEffect(() => {
    const savedResult = localStorage.getItem('nr_last_analysis_result');
    if (savedResult) {
      try {
        const parsedResult = JSON.parse(savedResult);
        setResult(parsedResult);
        setCurrentStep('RESULTS');
      } catch (e) {
        console.warn('Failed to parse saved analysis result:', e);
        localStorage.removeItem('nr_last_analysis_result');
      }
    }
  }, []);

  // Save results to localStorage when they change
  useEffect(() => {
    if (result) {
      localStorage.setItem('nr_last_analysis_result', JSON.stringify(result));
    }
  }, [result]);

  const hasCV = inputMode === 'file' ? !!file : pastedText.trim().length >= 100;

  const { userId, usageLimit, hasReachedLimit, creditsLeft, incrementUsage, unlockWithFeedback, unlockedByFeedback, fetchUsage } = useUsageLimit()

  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingMessageIdx, setLoadingMessageIdx] = useState(0)
  const [showUploadAnim, setShowUploadAnim] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const phaseRef = useRef<'phase1' | 'phase2'>('phase1');
  const abortControllerRef = useRef<AbortController | null>(null);
  const timeoutRef = useRef<any>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleCancel = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setLoading(false);
    setCurrentStep('ROLE_JD');
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref && !localStorage.getItem('nr_referred_by')) {
      localStorage.setItem('nr_referred_by', ref);
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep, loading]);

  useEffect(() => {
    let interval: any;
    if (loading) {
      setLoadingMessageIdx(0);
      setLoadingProgress(0);
      phaseRef.current = 'phase1';

      interval = setInterval(() => {
        setLoadingProgress((prev) => {
          const max = phaseRef.current === 'phase1' ? 45 : 95;
          let newProgress = prev;
          if (prev < max) {
            newProgress = prev + (max - prev) * 0.05 + 0.3; // Eases towards max
          }
          
          let newIdx = 0;
          if (newProgress > 15) newIdx = 1;
          if (newProgress > 30) newIdx = 2;
          if (phaseRef.current === 'phase2') {
             if (newProgress > 50) newIdx = 3;
             if (newProgress > 65) newIdx = 4;
             if (newProgress > 80) newIdx = 5;
          }
          setLoadingMessageIdx(newIdx);

          return newProgress;
        });
      }, 500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // If user unblocks via feedback while stuck on LIMIT step, let them continue or restart
  useEffect(() => {
    if (!hasReachedLimit && currentStep === 'LIMIT') {
      setCurrentStep(hasCV ? 'ROLE_JD' : 'UPLOAD');
    }
  }, [hasReachedLimit, currentStep, hasCV]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setShowUploadAnim(true)
      setTimeout(() => setShowUploadAnim(false), 500)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setShowUploadAnim(true);
      setTimeout(() => setShowUploadAnim(false), 500);
    }
  }

  const handleContinueToRoleJD = () => {
    if (hasCV) {
      setCurrentStep('ROLE_JD');
      setError(null);
    }
  }

  const handleBackToUpload = () => {
    setCurrentStep('UPLOAD');
    setError(null);
  }

  const handleStartNew = () => {
    setCurrentStep('UPLOAD');
    setFile(null);
    setPastedText('');
    setJobDescription('');
    setTargetRole('');
    setResult(null);
    setError(null);
    setLoading(false);
    localStorage.removeItem('nr_last_analysis_result');
  }

  const handleSubmit = async () => {
    if (hasReachedLimit) {
      setCurrentStep('LIMIT')
      return
    }

    if (!hasCV) {
      setError('Please upload your CV or paste your CV text.')
      return
    }

    setCurrentStep('RESULTS')
    setLoading(true)
    setError(null)
    setResult(null)

    const formData = new FormData()
    if (inputMode === 'file' && file) {
      formData.append('file', file)
    } else if (inputMode === 'paste') {
      formData.append('cv_text', pastedText)
    }
    formData.append('job_description', jobDescription)
    formData.append('target_role', targetRole)
    const storedUserId = localStorage.getItem("nr_user_id") || "";
    formData.append("user_id", storedUserId);
    formData.append('referred_by', localStorage.getItem('nr_referred_by') || '');

    const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')
    
    // Initialize AbortController and Timeout
    abortControllerRef.current = new AbortController();
    timeoutRef.current = setTimeout(() => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        setError('Analysis is taking too long. Please try again.');
        setLoading(false);
      }
    }, 120000);

    try {
      const response = await fetch(`${apiBaseUrl}/process`, {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current.signal,
      })
 
      if (!response.ok) {
        let errMessage = `Server error: ${response.statusText}`
        try {
          const errData = await response.json()
          if (errData.error === 'free_limit_reached') {
            errMessage = 'free_limit_reached'
          } else if (errData.error === 'unreadable_cv') {
            errMessage = 'unreadable_cv'
          } else if (errData.message) {
            errMessage = errData.message
          }
        } catch {
          // ignore parsing error
        }
        throw new Error(errMessage)
      }

      // SSE Streaming Reader
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;

          if (trimmedLine.startsWith("event: ")) {
            currentEvent = trimmedLine.slice(7).trim();
          } else if (trimmedLine.startsWith("data: ")) {
            const data = JSON.parse(trimmedLine.slice(6));

            if (currentEvent === "phase1_complete") {
              // Extraction complete - Update UI immediately
              setLoadingMessageIdx(ROLES.findIndex(r => r.value === targetRole) >= 0 ? 3 : 2); // Transition to Analysing role fit
              setLoadingProgress(45);
              phaseRef.current = 'phase2';
              console.log("Phase 1 Complete:", data);
            } else if (currentEvent === "phase2_complete") {
              // Strategy & Generation complete
              setResult(data);
              setHasCompletedAnalysis(true);
              incrementUsage();
              // Re-fetch usage state slightly after to ensure DB is updated
              setTimeout(() => fetchUsage(), 1500);
              setLoadingProgress(100);
            } else if (currentEvent === "error") {
              if (data.error === "free_limit_reached") {
                throw new Error("free_limit_reached");
              }
              throw new Error(data.message);
            }
            // We usually don't reset currentEvent here in standard SSE if multiple data lines can follow,
            // but since our backend sends event: for every data: block, it's fine. 
            // However, resetting it safely after processing data is good practice.
            currentEvent = "";
          }
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Processing failure. Please try again.')
    } finally {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setTimeout(() => setLoading(false), 400);
    }
  }

  // Step indicator
  const steps: { key: Step; label: string; num: number }[] = [
    { key: 'UPLOAD', label: 'Upload', num: 1 },
    { key: 'ROLE_JD', label: 'Role & JD', num: 2 },
    { key: 'RESULTS', label: 'Results', num: 3 },
  ];
  const stepOrder: Step[] = ['UPLOAD', 'ROLE_JD', 'RESULTS'];
  const currentIdx = stepOrder.indexOf(currentStep);

  return (
    <div className="min-h-screen bg-charcoal-900 text-white font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-charcoal-900/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="w-9 h-9 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center transition-all border border-white/10 active:scale-90">
              <span className="material-symbols-outlined text-white/60 text-sm">arrow_back</span>
            </Link>
            <Link to="/" className="flex items-center">
              <img src="/logo-transparent.webp" alt="NextRole NG" className="h-10 md:h-14 w-auto" fetchPriority="high" width={200} height={76} />
            </Link>
          </div>

          {/* Step Indicator & Credits Left */}
          <div className="flex items-center gap-3 md:gap-6">
            {(hasCompletedAnalysis || result || currentStep === 'LIMIT') && (
              <div className="flex items-center gap-1.5 px-2 md:px-3 py-1 bg-white/5 rounded-lg border border-white/10 text-[10px] md:text-xs font-bold text-white/50">
                <span className="material-symbols-outlined text-[12px] md:text-[14px] text-accent-500">generating_tokens</span>
                <span className="text-white">{creditsLeft}</span> <span className="hidden sm:inline">{creditsLeft === 1 ? 'credit' : 'credits'} left</span>
              </div>
            )}
            
            {(currentStep === 'LIMIT' || currentStep === 'RESULTS' || currentStep === 'ROLE_JD' || currentStep === 'UPLOAD') && (
              <div className="step-indicator">
                {steps.map((step, idx) => (
              <div key={step.key} className="flex items-center gap-2">
                <div className={`step-dot ${
                  idx < currentIdx ? 'step-dot-complete' :
                  idx === currentIdx ? 'step-dot-active' :
                  'step-dot-pending'
                }`}>
                  {idx < currentIdx ? (
                    <span className="material-symbols-outlined text-xs">check</span>
                  ) : step.num}
                </div>
                <span className={`hidden md:inline text-[10px] font-bold uppercase tracking-widest ${
                  idx <= currentIdx ? 'text-white/60' : 'text-white/20'
                }`}>{step.label}</span>
                {idx < steps.length - 1 && (
                  <div className={`step-line ${idx < currentIdx ? 'step-line-active' : 'step-line-pending'}`}></div>
                )}
              </div>
            ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`mx-auto px-4 md:px-6 py-8 md:py-16 ${currentStep === 'RESULTS' ? 'max-w-6xl' : 'max-w-3xl'}`}>
        {/* ─── LIMIT SCREEN OVERLAY ─── */}
        {currentStep === 'LIMIT' && (
          <UsageLimitScreen userId={userId} usageLimit={usageLimit} unlockWithFeedback={unlockWithFeedback} unlockedByFeedback={unlockedByFeedback} />
        )}

        {/* ─── STEP 1: UPLOAD ─── */}
        {currentStep === 'UPLOAD' && (
          <div className="animate-fade-up space-y-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-3">Upload your CV</h2>
              <p className="text-white/40 text-base font-medium">Upload a PDF, DOCX, or paste your CV text to get started.</p>
            </div>

            {/* Input mode toggle */}
            <div className="flex justify-center mb-6">
              <div className="flex p-1 bg-white/5 rounded-xl border border-white/10">
                <button
                  onClick={() => setInputMode('file')}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                    inputMode === 'file'
                      ? 'bg-accent-500 text-white shadow-md'
                      : 'text-white/40 hover:text-white/60'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">upload_file</span>
                  PDF / DOCX
                </button>
                <button
                  onClick={() => setInputMode('paste')}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                    inputMode === 'paste'
                      ? 'bg-accent-500 text-white shadow-md'
                      : 'text-white/40 hover:text-white/60'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">content_paste</span>
                  Paste Text
                </button>
              </div>
            </div>

            {inputMode === 'file' ? (
              <div className="minimal-card p-8 md:p-12">
                <div
                  className={`relative transition-all duration-300 group overflow-hidden rounded-2xl ${
                    isDragging ? 'ring-2 ring-accent-500/40 scale-[1.01]' : file ? 'ring-2 ring-accent-500/20' : ''
                  }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    title=""
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-30"
                  />
                  <div className={`p-10 md:p-16 border-2 border-dashed rounded-2xl text-center relative overflow-hidden transition-all ${
                    isDragging ? 'bg-accent-500/10 border-accent-500/40' :
                    file ? 'bg-accent-500/5 border-accent-500/30' :
                    'bg-white/[0.02] border-white/10 group-hover:bg-white/[0.04] group-hover:border-accent-500/30'
                  }`}>
                    {/* Upload Animation Overlay */}
                    <div className={`absolute top-0 left-0 h-full bg-accent-500 z-10 transition-all duration-500 ease-out flex items-center justify-center overflow-hidden ${showUploadAnim ? 'w-full opacity-100' : 'w-0 opacity-0'}`}>
                      <div className="w-full h-full absolute inset-0 flex items-center justify-center min-w-[300px]">
                        <span className="material-symbols-outlined text-white text-6xl drop-shadow-md">check_circle</span>
                      </div>
                    </div>

                    <div className="relative z-0">
                      <span className={`material-symbols-outlined text-5xl md:text-6xl mb-4 block transition-transform group-hover:scale-110 ${file ? 'text-accent-500' : 'text-white/20'}`}>
                        {file ? 'task_alt' : 'cloud_upload'}
                      </span>
                      <p className="text-base md:text-lg font-bold text-white mb-1 leading-tight px-2 truncate">
                        {file ? file.name : 'Drop your CV here or click to browse'}
                      </p>
                      <p className="text-xs text-white/30 font-semibold uppercase tracking-widest mt-2">
                        {file ? 'Click to replace' : 'PDF or DOCX format'}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-white/25 font-medium mt-4 text-center">🔒 Your CV file is not stored. Analysis results are cached temporarily and deleted within 24 hours.</p>
              </div>
            ) : (
              <div className="minimal-card p-8 md:p-12">
                <textarea
                  rows={14}
                  className="input-field text-sm font-medium leading-relaxed resize-none"
                  placeholder="Paste your full CV text here...&#10;&#10;Include your name, contact info, work experience, education, and skills."
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                />
                <div className="flex justify-between items-center mt-3">
                  <p className="text-xs text-white/25 font-medium">🔒 Your CV file is not stored. Results are cached temporarily.</p>
                  <span className={`text-[10px] font-bold tracking-widest uppercase ${
                    pastedText.trim().length >= 100 ? 'text-accent-500' : 'text-white/20'
                  }`}>
                    {pastedText.trim().length >= 100 ? '✓ Ready' : `${pastedText.length} chars (min 100)`}
                  </span>
                </div>
              </div>
            )}

            {/* Continue button */}
            <div className="flex justify-center pt-4">
              <button
                onClick={handleContinueToRoleJD}
                disabled={!hasCV}
                className={`btn-primary text-base px-12 py-4 gap-3 ${
                  !hasCV ? 'opacity-30 cursor-not-allowed !transform-none !shadow-none' : ''
                }`}
              >
                Continue
                <span className="material-symbols-outlined text-lg">arrow_forward</span>
              </button>
            </div>
          </div>
        )}

        {/* ─── STEP 2: ROLE & JD ─── */}
        {currentStep === 'ROLE_JD' && (
          <div className="animate-fade-up space-y-10">
            <div className="text-center mb-8">
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-3">Target Role & Job Description</h2>
              <p className="text-white/40 text-base font-medium">Select a role category and paste the JD you're applying to.</p>
            </div>

            {/* Role Grid */}
            <div>
              <label className="text-xs font-bold text-white/50 uppercase tracking-widest block mb-4">Role Category</label>
              <div className="flex flex-wrap gap-3">
                {/* Popular */}
                <div className="w-full text-[9px] font-black uppercase tracking-[0.2em] text-white/20 mb-1">— Popular —</div>
                {ROLES_POPULAR.map((role) => (
                  <button
                    key={role.value}
                    onClick={() => setTargetRole(role.value)}
                    className={`role-chip ${targetRole === role.value ? 'role-chip-active' : ''}`}
                  >
                    <span className="material-symbols-outlined text-base">{role.icon}</span>
                    {role.label}
                  </button>
                ))}

                {/* All Roles */}
                <div className="w-full text-[9px] font-black uppercase tracking-[0.2em] text-white/20 mt-2 mb-1">— All Roles —</div>
                {ROLES_ALL.map((role) => (
                  <button
                    key={role.value}
                    onClick={() => setTargetRole(role.value)}
                    className={`role-chip ${targetRole === role.value ? 'role-chip-active' : ''}`}
                  >
                    <span className="material-symbols-outlined text-base">{role.icon}</span>
                    {role.label}
                  </button>
                ))}

                {/* Other */}
                <div className="w-full text-[9px] font-black uppercase tracking-[0.2em] text-white/20 mt-2 mb-1">— Other —</div>
                {ROLES_OTHER.map((role) => (
                  <button
                    key={role.value || '__other'}
                    onClick={() => setTargetRole(role.value)}
                    className={`role-chip ${targetRole === role.value ? 'role-chip-active' : ''}`}
                  >
                    <span className="material-symbols-outlined text-base">{role.icon}</span>
                    {role.label}
                  </button>
                ))}
              </div>
              {/* Role Intelligence Nudge */}
              {targetRole === '' ? (
                <div className="mt-4 p-4 bg-amber-500/5 border border-amber-500/15 rounded-xl flex items-start gap-3">
                  <span className="material-symbols-outlined text-amber-400 text-lg mt-0.5 flex-shrink-0">lightbulb</span>
                  <div>
                    <p className="text-sm font-bold text-amber-300/90 mb-1">You're using generic mode</p>
                    <p className="text-xs text-white/40 font-medium leading-relaxed">
                      Picking a specific role unlocks <span className="text-white/60 font-bold">industry-specific intelligence</span> — tailored keywords, recruiter insights, NYSC framing rules, and formatting standards for your sector.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[10px] text-white/25 font-medium flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-accent-500 text-xs">check_circle</span>
                  Role-specific intelligence will be applied to your analysis.
                </p>
              )}
            </div>

            {/* JD Input */}
            <div>
              <div className="flex justify-between items-center mb-4">
                <label className="text-xs font-bold text-white/50 uppercase tracking-widest block">Job Description</label>
                <span className={`text-[10px] font-bold tracking-widest uppercase ${
                  jobDescription.length >= 5000 ? 'text-red-400' : 'text-white/20'
                }`}>
                  {jobDescription.length} / 5000
                </span>
              </div>
              <textarea
                rows={6}
                maxLength={5000}
                className="input-field text-sm font-medium leading-relaxed resize-none"
                placeholder="Paste the job description for best results, or leave blank for a general optimization..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
              {!jobDescription.trim() && (
                <div className="mt-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-amber-400 text-sm mt-0.5 flex-shrink-0">info</span>
                  <p className="text-xs text-white/40 font-medium leading-relaxed">
                    <span className="text-amber-300/80 font-bold">Optional but recommended.</span> Adding a real job description produces significantly more accurate keyword matching and tailored bullet points.
                  </p>
                </div>
              )}
            </div>

            {/* Error display */}
            {error && error !== 'free_limit_reached' && error !== 'unreadable_cv' && (
              <div className="minimal-card p-5 border-red-500/30 bg-red-500/5 flex items-start gap-3">
                <span className="material-symbols-outlined text-red-400 text-xl">report</span>
                <div className="text-sm font-bold text-red-300">{error}</div>
              </div>
            )}

            {/* Legal Disclaimer with Checkbox — ABOVE the CTA */}
            <div className="flex flex-col items-center pt-4 pb-2">
              <label ref={tosRef} className="flex items-start gap-3 cursor-pointer group max-w-xs">
                <div className="relative mt-0.5">
                  <input 
                    type="checkbox" 
                    className="sr-only" 
                    checked={agreedToTerms}
                    onChange={(e) => {
                      setAgreedToTerms(e.target.checked);
                      if (e.target.checked) setTosNudge(false);
                    }}
                  />
                  <div className={`w-5 h-5 rounded border transition-all flex items-center justify-center ${
                    agreedToTerms ? 'bg-accent-500 border-accent-500' : tosNudge ? 'bg-red-500/10 border-red-500/50' : 'bg-white/5 border-white/10 group-hover:border-white/20'
                  }`}>
                    {agreedToTerms && <span className="material-symbols-outlined text-white text-[14px] font-bold">check</span>}
                  </div>
                </div>
                <span className="text-[10px] md:text-xs font-medium text-white/30 leading-relaxed text-left">
                  I agree to the <a href="/terms" target="_blank" className="text-white/50 hover:text-accent-500 underline transition-colors">Terms of Service</a> and <a href="/privacy" target="_blank" className="text-white/50 hover:text-accent-500 underline transition-colors">Privacy Policy</a>.
                </span>
              </label>
              {tosNudge && (
                <p className="text-xs font-bold text-red-400 mt-2 animate-fade-in flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  Please accept the terms to continue
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-between pt-2">
              <button
                onClick={handleBackToUpload}
                disabled={loading}
                className="btn-secondary gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                Back
              </button>
              <div className="flex flex-col items-center sm:items-end">
                <button
                  onClick={() => {
                    if (!agreedToTerms) {
                      setTosNudge(true);
                      tosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      return;
                    }
                    handleSubmit();
                  }}
                  disabled={loading}
                  className={`btn-primary text-base px-10 py-4 gap-3 ${
                    loading ? 'opacity-30 cursor-not-allowed !transform-none !shadow-none' : !agreedToTerms ? 'opacity-60' : ''
                  }`}
                >
                  {loading ? (
                    <>
                      <span className="material-symbols-outlined text-lg animate-spin">refresh</span>
                      Processing...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg">architecture</span>
                      Tailor My CV
                    </>
                  )}
                </button>
                {!agreedToTerms && !loading && (
                  <span className="text-[10px] text-white/20 font-medium mt-2 md:hidden">Accept terms above to enable</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── STEP 3: RESULTS ─── */}
        {currentStep === 'RESULTS' && (
          <div className="animate-fade-up">
            {loading ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-xl mx-auto">
                <div className="minimal-card p-10 md:p-16 text-center w-full relative overflow-hidden animate-scale-in">
                  {/* Progress bar */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
                    <div
                      className="h-full bg-accent-500 transition-all duration-700 ease-out shadow-[0_0_15px_rgba(20,184,166,0.4)]"
                      style={{ width: `${loadingProgress}%` }}
                    ></div>
                  </div>

                  <div className="w-20 h-20 bg-accent-500/10 rounded-2xl flex items-center justify-center mx-auto mb-8 border border-accent-500/20">
                    <span className="material-symbols-outlined text-accent-500 text-4xl animate-pulse">model_training</span>
                  </div>

                  <h3 className="text-xl md:text-2xl font-bold text-white mb-3 tracking-tight">
                    {LOADING_MESSAGES[loadingMessageIdx]}
                  </h3>
                  {loadingMessageIdx === LOADING_MESSAGES.length - 1 && (
                    <p className="text-sm text-accent-500 font-semibold mb-6 animate-fade-up">
                      This can take up to 2 minutes — your CV is being carefully tailored.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-4 mt-8">
                    <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5 flex flex-col items-center">
                      <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest mb-1">Status</span>
                      <span className="text-xs font-bold text-accent-500 uppercase">Active</span>
                    </div>
                    <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5 flex flex-col items-center">
                      <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest mb-1">Progress</span>
                      <span className="text-xs font-bold text-accent-500">{Math.round(loadingProgress)}%</span>
                    </div>
                  </div>

                  <button 
                    onClick={handleCancel}
                    className="mt-8 px-6 py-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white/40 transition-all flex items-center gap-2 mx-auto"
                  >
                    <span className="material-symbols-outlined text-sm">close</span>
                    Cancel Analysis
                  </button>
                </div>
              </div>
            ) : error === 'free_limit_reached' ? (
              <div className="max-w-md mx-auto text-center space-y-8 py-12">
                <div className="space-y-4">
                  <p className="text-xl font-bold text-white">You've used your {usageLimit} free credits.</p>
                  <p className="text-white/50 font-medium text-lg">Want more? Message me directly.</p>
                </div>
                <div className="flex flex-col gap-4">
                  <a 
                    href="https://wa.me/2347067801635" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="btn-primary py-4 text-base flex justify-center gap-2 items-center"
                  >
                    <span className="material-symbols-outlined">chat</span>
                    Message on WhatsApp
                  </a>
                  <button onClick={handleStartNew} className="btn-secondary py-3 text-sm">
                    Start New
                  </button>
                </div>
              </div>
            ) : error === 'unreadable_cv' ? (
              <div className="max-w-lg mx-auto">
                <div className="minimal-card p-10 border-amber-500/20 bg-amber-500/5 text-center space-y-6">
                  <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center mx-auto border border-amber-500/20">
                    <span className="material-symbols-outlined text-amber-400 text-3xl">warning</span>
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight mb-3">CV Unreadable</h3>
                    <p className="text-white/50 font-medium leading-relaxed text-base">
                      We could not fully read your CV. This usually happens with scanned images or non-standard PDFs.
                    </p>
                    <p className="text-white/40 font-medium text-sm mt-3">
                      Try exporting from <span className="text-white font-bold">Google Docs</span> or <span className="text-white font-bold">Microsoft Word</span> as a standard PDF, or use the <span className="text-accent-500 font-bold">Paste Text</span> option.
                    </p>
                  </div>
                  <button onClick={handleStartNew} className="btn-primary w-full py-4 text-base">
                    Try Again
                  </button>
                </div>
              </div>
            ) : error ? (
              <div className="max-w-lg mx-auto">
                <div className="minimal-card p-10 border-red-500/20 bg-red-500/5 text-center space-y-6">
                  <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto border border-red-500/20">
                    <span className="material-symbols-outlined text-red-400 text-3xl">error</span>
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight mb-3">Something went wrong</h3>
                    <p className="text-white/50 font-medium leading-relaxed text-base">{error}</p>
                  </div>
                  <button onClick={handleStartNew} className="btn-primary w-full py-4 text-base">
                    Try Again
                  </button>
                </div>
              </div>
            ) : result ? (
              <div className="animate-fade-up">
                <AnalysisResult data={result} targetRole={targetRole} onStartNew={handleStartNew} />
              </div>
            ) : null}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default ToolPage
