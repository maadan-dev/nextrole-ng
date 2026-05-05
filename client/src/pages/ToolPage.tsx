import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import AnalysisResult from '../components/AnalysisResult'
import type { AnalysisResponse } from '../components/AnalysisResult'
import { useUsageLimit } from '../hooks/useUsageLimit'
import UsageLimitScreen from '../components/UsageLimitScreen'
import Footer from '../components/Footer'
import Icon, { type IconName } from '../components/Icon'

type Step = 'UPLOAD' | 'ROLE_JD' | 'RESULTS' | 'LIMIT'
type InputMode = 'file' | 'paste'

type RoleOption = { value: string; label: string; icon: IconName }

const LOADING_STEPS = [
  { id: 'extracting', label: "Extracting your CV", status: 'pending' },
  { id: 'understanding', label: "Understanding your experience", status: 'pending' },
  { id: 'matching', label: "Matching to Nigerian job requirements", status: 'pending' },
  { id: 'rewriting', label: "Rewriting your bullet points", status: 'pending' },
  { id: 'calculating', label: "Calculating your match score", status: 'pending' }
];

const SAMPLE_CV = `ADEOLA OJO
Lagos, Nigeria | +234 800 000 0000 | adeola.ojo@email.com

EXPERIENCE
Social Media Executive | Creative Agency Lagos | 2021 – Present
- Managed social media accounts for the company
- Created graphics using Canva
- Responded to customer comments and DMs
- Posted on social media and ran ads for the company

Education
B.Sc. Mass Communication | University of Lagos | 2020

Skills
- Social Media Management
- Content Creation
- Customer Service
- Basic Graphic Design`;

const ROLES_POPULAR: RoleOption[] = [
  { value: "graduate-trainee", label: "Graduate Trainee", icon: "school" },
  { value: "tech", label: "Tech & Engineering", icon: "code" },
  { value: "sales", label: "Sales & Business Dev", icon: "trending_up" },
];

const ROLES_ALL: RoleOption[] = [
  { value: "admin", label: "Admin & Operations", icon: "folder_managed" },
  { value: "customer-service", label: "Customer Service", icon: "support_agent" },
  { value: "marketing", label: "Marketing", icon: "campaign" },
  { value: "finance", label: "Finance & Accounting", icon: "account_balance" },
  { value: "hr", label: "HR & People", icon: "groups" },
  { value: "project-management", label: "Project Management", icon: "timeline" },
  { value: "data-analysis", label: "Data Analysis", icon: "bar_chart" },
];

const ROLES_OTHER: RoleOption[] = [
  { value: "", label: "Other / Not Listed", icon: "more_horiz" },
];

const ROLES = [...ROLES_POPULAR, ...ROLES_ALL, ...ROLES_OTHER];

function ToolPage() {
  const [currentStep, setCurrentStep] = useState<Step>('UPLOAD')
  const [inputMode, setInputMode] = useState<InputMode>('paste') // Default to paste
  const [file, setFile] = useState<File | null>(null)
  const [pastedText, setPastedText] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hasCompletedAnalysis, setHasCompletedAnalysis] = useState(false)
  const [isFormStarted, setIsFormStarted] = useState(false)
  const [loadingStepIdx, setLoadingStepIdx] = useState(0)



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
      setLoadingStepIdx(0);
      setLoadingProgress(0);
      phaseRef.current = 'phase1';

      interval = setInterval(() => {
        setLoadingProgress((prev) => {
          const max = phaseRef.current === 'phase1' ? 40 : 95;
          let newProgress = prev;
          if (prev < max) {
            newProgress = prev + (max - prev) * 0.05 + 0.3;
          }
          
          let newIdx = 0;
          if (newProgress > 15) newIdx = 1;
          if (newProgress > 30) newIdx = 2;
          if (phaseRef.current === 'phase2') {
             if (newProgress > 55) newIdx = 3;
             if (newProgress > 80) newIdx = 4;
          }
          setLoadingStepIdx(newIdx);

          return newProgress;
        });
      }, 600);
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
    } else {
      setError('Please upload your CV or paste your CV text.');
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
    setIsFormStarted(false);
    localStorage.removeItem('nr_last_analysis_result');
  }

  const handleUseSample = () => {
    setInputMode('paste');
    setPastedText(SAMPLE_CV);
    setIsFormStarted(true);
    // Smooth scroll to advanced options
    setTimeout(() => {
      document.getElementById('advanced-options')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  const onCVInput = () => {
    if (!isFormStarted) {
      setIsFormStarted(true);
    }
  }

  const handleSubmit = async () => {
    if (loading) return;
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
              setLoadingStepIdx(2);
              setLoadingProgress(45);
              phaseRef.current = 'phase2';
              console.log("Phase 1 Complete:", data);
            } else if (currentEvent === "phase2_complete") {
              setResult(data);
              setHasCompletedAnalysis(true);
              incrementUsage();
              setTimeout(() => fetchUsage(), 1500);
              setLoadingProgress(100);
              setLoadingStepIdx(LOADING_STEPS.length - 1);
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



  return (
    <div className="min-h-screen bg-charcoal-900 text-white font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-charcoal-900/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="w-9 h-9 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center transition-all border border-white/10 active:scale-90">
              <Icon name="arrow_back" className="text-white/60 text-sm" />
            </Link>
            <Link to="/" className="flex items-center">
              <img src="/logo-transparent.webp" alt="NextRole NG" className="h-10 md:h-14 w-auto" fetchPriority="high" width={200} height={76} />
            </Link>
          </div>

          {/* Step Indicator & Credits Left */}
          <div className="flex items-center gap-3 md:gap-6">
            {(hasCompletedAnalysis || result || currentStep === 'LIMIT') && (
              <div className="flex items-center gap-1.5 px-2 md:px-3 py-1 bg-white/5 rounded-lg border border-white/10 text-[10px] md:text-xs font-bold text-white/50">
                <Icon name="generating_tokens" className="text-[12px] md:text-[14px] text-accent-500" />
                <span className="text-white">{creditsLeft}</span> <span className="hidden sm:inline">{creditsLeft === 1 ? 'credit' : 'credits'} left</span>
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

        {/* ─── HERO TOOL BLOCK ─── */}
        {currentStep === 'UPLOAD' && (
          <div className="animate-fade-up space-y-12 max-w-4xl mx-auto">
            <div className="text-center mb-4">
              <h2 className="text-4xl md:text-6xl font-black tracking-tight mb-6">Check your CV score in under 2 minutes</h2>
              <div className="flex flex-wrap justify-center gap-4 text-[10px] md:text-xs font-bold uppercase tracking-widest text-white/40">
                <span className="flex items-center gap-1.5 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                  <Icon name="lock" className="text-accent-500" /> Not stored
                </span>
                <span className="flex items-center gap-1.5 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                  <Icon name="bolt" className="text-amber-400" /> No signup
                </span>
                <span className="flex items-center gap-1.5 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                  <Icon name="public" className="text-blue-400" /> Built for Nigerian jobs
                </span>
              </div>
            </div>

            <div className="space-y-6">
              {/* Option A: Paste CV (Primary) */}
              <div className="minimal-card p-6 md:p-8 bg-white/[0.03] border-white/10 focus-within:border-accent-500/50 transition-all">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-4 block">Paste your CV here (fastest)</label>
                <textarea
                  rows={8}
                  className="w-full bg-transparent border-none focus:ring-0 text-sm font-medium leading-relaxed resize-none p-0 placeholder:text-white/10"
                  placeholder="Include your name, experience, education, and skills..."
                  value={pastedText}
                  onChange={(e) => {
                    setPastedText(e.target.value);
                    onCVInput();
                  }}
                />
                <div className="flex justify-end mt-4">
                  <span className={`text-[10px] font-black tracking-widest uppercase ${
                    pastedText.trim().length >= 100 ? 'text-accent-500' : 'text-white/20'
                  }`}>
                    {pastedText.trim().length >= 100 ? '✓ CV Loaded' : `${pastedText.length} chars (min 100)`}
                  </span>
                </div>
              </div>

              {/* Option B: Upload File (Secondary) */}
              <div className="flex flex-col md:flex-row gap-6 items-center">
                <div className="flex-1 w-full">
                  <div 
                    className={`relative border-2 border-dashed rounded-2xl p-6 transition-all group ${
                      file ? 'bg-accent-500/5 border-accent-500/30' : 'bg-white/[0.01] border-white/5 hover:border-white/20'
                    }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => {
                        handleFileChange(e);
                        onCVInput();
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${file ? 'bg-accent-500/20 text-accent-500' : 'bg-white/5 text-white/20'}`}>
                        <Icon name={file ? 'task_alt' : 'cloud_upload'} className="text-xl" />
                      </div>
                      <div className="flex-1 truncate">
                        <p className="text-xs font-bold text-white mb-0.5 truncate">{file ? file.name : 'Or upload your CV'}</p>
                        <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest">{file ? 'Click to replace' : 'PDF / DOCX'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Option C: Sample CV */}
                <button 
                  onClick={handleUseSample}
                  className="w-full md:w-auto px-8 py-6 rounded-2xl bg-[#1A1D24] border border-white/5 hover:border-accent-500/30 text-white/60 hover:text-white transition-all flex flex-col items-center justify-center gap-1 group"
                >
                  <Icon name="history_edu" className="text-xl group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-widest whitespace-nowrap">Try with sample CV</span>
                </button>
              </div>

              {/* Inline Advanced Options (Progressive Disclosure) */}
              {isFormStarted && (
                <div id="advanced-options" className="animate-fade-in pt-8 border-t border-white/5 space-y-10">
                  {/* Role Selection */}
                  <div className="space-y-6">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30 block text-center">Select your target role:</label>
                    <div className="flex flex-wrap justify-center gap-3">
                      {ROLES.map((role) => (
                        <button
                          key={role.value}
                          onClick={() => setTargetRole(role.value)}
                          className={`role-chip !px-6 !py-3 !text-xs ${targetRole === role.value ? 'role-chip-active scale-105' : 'bg-[#1A1D24]'}`}
                        >
                          <Icon name={role.icon} className="text-base" />
                          {role.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional JD */}
                  <div className="max-w-2xl mx-auto space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black uppercase tracking-widest text-white/30">Paste Job Description (Optional but recommended)</label>
                      <span className="text-[9px] font-bold text-accent-500/50 uppercase tracking-widest">+ Accuracy boost</span>
                    </div>
                    <textarea
                      rows={4}
                      className="input-field text-sm font-medium leading-relaxed bg-[#1A1D24]/50 border-white/5"
                      placeholder="Paste the job you're applying for..."
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                    />
                  </div>

                  {/* Run Full Analysis CTA */}
                  <div className="flex flex-col items-center gap-6 pt-4">
                    <button
                      onClick={handleSubmit}
                      disabled={loading}
                      className="btn-primary w-full md:w-[400px] py-6 text-xl gap-4 shadow-2xl shadow-accent-500/20 active:scale-[0.98]"
                    >
                      <Icon name="architecture" className="text-2xl" />
                      Run Full Analysis →
                    </button>
                    <span className="text-[10px] text-white/20 font-bold uppercase tracking-widest">
                      Results ready in ~45 seconds
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── STEP 3: RESULTS & LOADING ─── */}
        {currentStep === 'RESULTS' && (
          <div className="animate-fade-up">
            {loading ? (
              <div className="flex flex-col items-center justify-center min-h-[70vh] max-w-2xl mx-auto">
                <div className="w-full text-center space-y-12">
                  <div className="space-y-4">
                    <h3 className="text-3xl md:text-5xl font-black text-white tracking-tight">Analyzing your CV...</h3>
                    <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] md:text-xs">
                      This usually takes 30–60 seconds
                    </p>
                  </div>

                  {/* Progressive Checklist */}
                  <div className="max-w-md mx-auto space-y-6 text-left">
                    {LOADING_STEPS.map((step, idx) => {
                      const isActive = idx === loadingStepIdx;
                      const isComplete = idx < loadingStepIdx;
                      return (
                        <div 
                          key={step.id} 
                          className={`flex items-center gap-4 transition-all duration-500 ${
                            isComplete ? 'opacity-100' : isActive ? 'opacity-100 scale-105' : 'opacity-20'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all ${
                            isComplete ? 'bg-accent-500/20 border-accent-500 text-accent-500' :
                            isActive ? 'bg-white/5 border-accent-500 animate-pulse text-accent-500' :
                            'bg-white/5 border-white/10 text-white/20'
                          }`}>
                            {isComplete ? <Icon name="check" className="text-lg" /> : <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-accent-500 shadow-[0_0_10px_#14B8A6]' : 'bg-white/20'}`} />}
                          </div>
                          <span className={`text-base md:text-lg font-bold ${isActive ? 'text-white' : 'text-white/40'}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Progress Bar (Subtle) */}
                  <div className="max-w-md mx-auto h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-accent-500 transition-all duration-700 ease-out shadow-[0_0_15px_rgba(20,184,166,0.4)]"
                      style={{ width: `${loadingProgress}%` }}
                    />
                  </div>

                  {/* Psychological Nudge */}
                  <div className="pt-8 animate-fade-up">
                    <p className="text-sm font-bold text-accent-500/80 italic">
                      "Most people drop here. Stay — your result is worth it."
                    </p>
                  </div>

                  <button 
                    onClick={handleCancel}
                    className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white/30 transition-all flex items-center gap-2 mx-auto"
                  >
                    <Icon name="close" className="text-sm" />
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
                    <Icon name="chat" />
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
                    <Icon name="warning" className="text-amber-400 text-3xl" />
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
                    <Icon name="error" className="text-red-400 text-3xl" />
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
