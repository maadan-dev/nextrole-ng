import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import AnalysisResult from '../components/AnalysisResult'
import type { AnalysisResponse } from '../components/AnalysisResult'

const LOADING_MESSAGES = [
  "Reading your CV...",
  "Extracting your experience and achievements...",
  "Analysing job requirements...",
  "Matching your profile to the role...",
  "Rewriting your bullet points...",
  "Building your tailored CV...",
  "Almost done..."
];

function ToolPage() {
  const [file, setFile] = useState<File | null>(null)
  const [jobDescription, setJobDescription] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingMessageIdx, setLoadingMessageIdx] = useState(0)
  const [showUploadAnim, setShowUploadAnim] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    let interval: any;
    if (loading) {
      setLoadingMessageIdx(0);
      setLoadingProgress(0);
      
      const startTime = Date.now();
      const totalDuration = 110000;

      interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const newProgress = Math.min((elapsed / totalDuration) * 100, 95);
        setLoadingProgress(newProgress);
        
        const newIdx = elapsed < 110000 
          ? Math.min(Math.floor(elapsed / 14000), LOADING_MESSAGES.length - 2)
          : LOADING_MESSAGES.length - 1;
        setLoadingMessageIdx(newIdx);
      }, 500);
    }
    return () => clearInterval(interval);
  }, [loading]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file || !jobDescription) {
      setError('Missing CV or Job Description.')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    const formData = new FormData()
    formData.append('file', file)
    formData.append('job_description', jobDescription)
    formData.append('target_role', targetRole)

    const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')
    try {
      const response = await fetch(`${apiBaseUrl}/process`, {
        method: 'POST',
        body: formData,
      })

      let errMessage = `Server error: ${response.statusText}`
      if (!response.ok) {
        try {
          const errData = await response.json()
          if (errData.error === 'free_limit_reached') {
            errMessage = 'free_limit_reached'
          } else if (errData.error === 'unreadable_cv') {
            errMessage = 'unreadable_cv'
          } else if (errData.message) {
            errMessage = errData.message
          }
        } catch (e) {
          // ignore parsing error
        }
        throw new Error(errMessage)
      }

      const data = await response.json()
      setLoadingProgress(100)
      setTimeout(() => setResult(data), 400); 
    } catch (err: any) {
      setError(err.message || 'Processing failure. Please try again.')
    } finally {
      setTimeout(() => setLoading(false), 400);
    }
  }

  return (
    <div className="h-screen overflow-hidden bg-gray-50 text-brand-950 font-sans">
      <div className="flex flex-col lg:flex-row h-full">
        
        {/* Sidebar / Form Area */}
        <aside className={`w-full lg:w-[420px] bg-white border-r border-gray-300 flex-shrink-0 flex flex-col h-full shadow-2xl relative z-30 transition-all duration-500 ${ (!loading && (!result || !!error)) ? 'flex' : 'hidden lg:flex'}`}>
          <div className="p-6 lg:p-8 border-b-4 border-gray-100 bg-white shadow-sm">
            <div className="flex items-center gap-4 mb-2">
              <Link to="/" className="w-10 h-10 lg:w-12 lg:h-12 bg-gray-100 hover:bg-gray-200 text-brand-950 rounded-xl flex items-center justify-center transition-all border-2 border-gray-200 shadow-sm active:scale-90">
                <span className="material-symbols-outlined font-black text-sm lg:text-base">arrow_back</span>
              </Link>
              <div>
                <h1 className="text-lg lg:text-2xl font-black tracking-tight text-brand-950">CV Optimizer</h1>
                <p className="text-[10px] lg:text-xs font-black text-brand-600 uppercase tracking-widest">Upload your CV and job description</p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 lg:p-8 custom-scrollbar bg-white">
            <form onSubmit={handleSubmit} className="space-y-8 lg:space-y-10 pb-20">
              {/* File Dropzone */}
              <div className="space-y-3 lg:space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-xs lg:text-sm font-black text-brand-950 uppercase tracking-wider">1. Your CV (PDF)</label>
                  {file && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-black border border-emerald-200">READY</span>}
                </div>
                <div 
                  className={`relative transition-all duration-300 group overflow-hidden rounded-2xl ${isDragging ? 'ring-4 ring-brand-500/40 scale-[1.02]' : file ? 'ring-4 ring-brand-500/20' : ''}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {/* Invisible file input covering the area */}
                  <input 
                    type="file" 
                    accept=".pdf"
                    title=""
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-30"
                  />
                  <div className={`p-6 lg:p-10 border-4 border-dashed rounded-2xl text-center relative overflow-hidden transition-all ${isDragging ? 'bg-brand-50 border-brand-500 shadow-inner' : file ? 'bg-brand-50 border-brand-400 shadow-inner' : 'bg-gray-50 border-gray-200 group-hover:bg-gray-100 group-hover:border-brand-500'}`}>
                    
                    {/* Upload Animation Overlay */}
                    <div className={`absolute top-0 left-0 h-full bg-emerald-500 z-10 transition-all duration-500 ease-out flex items-center justify-center overflow-hidden ${showUploadAnim ? 'w-full opacity-100' : 'w-0 opacity-0'}`}>
                      <div className="w-full h-full absolute inset-0 flex items-center justify-center min-w-[300px]">
                        <span className="material-symbols-outlined text-white text-6xl drop-shadow-md">check_circle</span>
                      </div>
                    </div>

                    <div className="relative z-0">
                      <span className={`material-symbols-outlined text-4xl lg:text-5xl mb-3 lg:mb-4 block transition-transform group-hover:scale-110 ${file ? 'text-brand-600' : 'text-gray-300'}`}>
                        {file ? 'task_alt' : 'cloud_upload'}
                      </span>
                      <p className="text-sm lg:text-base font-black text-brand-950 mb-1 leading-tight px-2 truncate">
                        {file ? file.name : 'Select Master PDF'}
                      </p>
                      <p className="text-[10px] text-brand-600 font-black uppercase tracking-widest mt-2">{file ? 'Click to replace' : 'PDF format only'}</p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 font-medium mt-1">🔒 Your CV is never stored on our servers or used to train AI models.</p>
              </div>

              {/* Target Role Dropdown */}
              <div className="space-y-3 lg:space-y-4">
                <label className="text-xs lg:text-sm font-black text-brand-950 uppercase tracking-wider block">2. Target Role Category (Optional)</label>
                <div className="relative">
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full bg-gray-50 border-4 border-gray-100 rounded-2xl p-4 lg:p-6 text-sm lg:text-base font-bold text-brand-950 appearance-none focus:outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10 transition-all shadow-inner cursor-pointer"
                  >
                    <option value="">General Professional</option>
                    <option value="sales">Sales & Business Development</option>
                    <option value="tech">Technology, Data & Engineering</option>
                    <option value="admin">Administrative & Operations</option>
                    <option value="graduate-trainee">Graduate Trainee Program</option>
                    <option value="customer-service">Customer Service & Success</option>
                    <option value="marketing">Marketing & Digital</option>
                    <option value="finance">Finance, Accounting & Audit</option>
                    <option value="hr">Human Resources & Talent</option>
                    <option value="project-management">Project Management</option>
                    <option value="data-analysis">Data Analysis & BI</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-6 text-brand-950">
                    <span className="material-symbols-outlined font-black">expand_more</span>
                  </div>
                </div>
              </div>

              {/* JD Input */}
              <div className="space-y-3 lg:space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-xs lg:text-sm font-black text-brand-950 uppercase tracking-wider block">3. Job Description</label>
                  <span className={`text-[10px] font-black tracking-widest uppercase ${jobDescription.length >= 5000 ? 'text-red-500' : 'text-gray-400'}`}>
                    {jobDescription.length} / 5000 chars
                  </span>
                </div>
                <div className="relative">
                  <textarea
                    rows={10}
                    maxLength={5000}
                    className="w-full bg-gray-50 border-4 border-gray-100 rounded-2xl p-4 lg:p-6 text-sm lg:text-base font-bold text-brand-950 placeholder:text-gray-300 focus:outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10 transition-all resize-none shadow-inner"
                    placeholder="Paste the job description, requirements, or role brief..."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                  />
                </div>
              </div>

              {error === 'free_limit_reached' ? (
                <div className="p-6 lg:p-8 rounded-2xl bg-brand-950 border-4 border-gray-900 shadow-2xl relative overflow-hidden animate-in zoom-in-95 flex flex-col gap-4">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-brand-600/20 rounded-bl-full -z-10 blur-xl"></div>
                  <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
                    <span className="material-symbols-outlined text-brand-400 text-2xl font-black">lock</span>
                    <h3 className="text-white text-lg font-black tracking-tight">Limit Reached</h3>
                  </div>
                  <p className="text-gray-300 font-bold leading-relaxed text-sm">
                    You've used your 3 free optimizations. We're building paid plans — join the waitlist for early access.
                  </p>
                  <a href="https://tally.so/r/ob7okN" target="_blank" rel="noopener noreferrer" className="mt-2 w-full py-4 bg-brand-600 hover:bg-brand-500 text-white font-black text-center rounded-xl flex items-center justify-center gap-2 border-b-4 border-brand-800 active:border-b-0 active:translate-y-1 transition-all">
                    Join Waitlist
                    <span className="material-symbols-outlined text-sm font-black">open_in_new</span>
                  </a>
                </div>
              ) : error === 'unreadable_cv' ? (
                <div className="p-6 lg:p-8 rounded-2xl bg-amber-50 border-4 border-amber-200 shadow-xl relative overflow-hidden animate-in zoom-in-95 flex flex-col gap-4">
                  <div className="flex items-center gap-3 border-b border-amber-200 pb-4">
                    <span className="material-symbols-outlined text-amber-600 text-2xl font-black">warning</span>
                    <h3 className="text-amber-900 text-lg font-black tracking-tight">CV Unreadable</h3>
                  </div>
                  <p className="text-amber-800 font-bold leading-relaxed text-sm">
                    We could not fully read your CV. This usually happens with scanned images or non-standard PDFs.
                  </p>
                  <p className="text-amber-800 font-medium text-xs leading-relaxed">
                    Try exporting your CV from <span className="font-black">Google Docs</span> or <span className="font-black">Microsoft Word</span> as a standard PDF and upload it again.
                  </p>
                  <button 
                    onClick={() => { setError(null); setFile(null); }}
                    className="mt-2 w-full py-4 bg-amber-600 hover:bg-amber-500 text-white font-black text-center rounded-xl flex items-center justify-center gap-2 border-b-4 border-amber-800 active:border-b-0 active:translate-y-1 transition-all"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <>
                  {error && (
                    <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-200 text-red-800 text-xs font-black animate-in zoom-in-95 flex items-start gap-3">
                      <span className="material-symbols-outlined font-black text-red-600 text-xl">report</span>
                      <div className="leading-tight">
                        <p className="uppercase text-[9px] mb-1">Error</p>
                        {error}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-4 lg:py-6 text-lg lg:text-xl font-black rounded-2xl transition-all flex justify-center items-center gap-4 border-b-8 shadow-2xl ${loading ? 'bg-gray-800 text-white border-gray-950 cursor-not-allowed opacity-80' : 'bg-black border-gray-800 text-white hover:bg-gray-900 active:border-b-0 active:translate-y-1'}`}
                  >
                    {loading ? (
                      <>
                        <span className="material-symbols-outlined animate-spin font-black">autorenew</span>
                        Processing...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined font-black text-brand-400">architecture</span>
                        Tailor My CV Free
                      </>
                    )}
                  </button>
                </>
              )}
            </form>
          </div>
        </aside>

        {/* Scrolling Main Content Area */}
        <main className={`flex-1 overflow-y-auto bg-gray-50 h-full relative p-6 lg:p-20 custom-scrollbar ${(!loading && (!result || !!error)) ? 'hidden lg:block' : 'block'}`}>
          {/* Back Button for mobile when results/loading are visible */}
          {(loading || result) && (
            <button 
              onClick={() => { if(!loading) setResult(null) }}
              className="lg:hidden absolute top-6 left-6 w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center border-2 border-gray-200 z-50 group hover:bg-brand-50"
            >
              <span className="material-symbols-outlined font-black text-brand-950 text-xl group-hover:text-brand-600">
                { loading ? 'hourglass_bottom' : 'keyboard_backspace' }
              </span>
            </button>
          )}

          {loading ? (
            <div className="h-full flex flex-col items-center justify-center max-w-xl mx-auto pb-20 lg:pb-32">
              <div className="w-full minimal-card p-8 lg:p-16 text-center border-4 border-gray-200 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-700">
                <div className="absolute top-0 left-0 w-full h-2 bg-gray-100">
                  <div 
                    className="h-full bg-brand-600 transition-all duration-700 ease-out shadow-[0_0_20px_rgba(21,112,239,0.5)]"
                    style={{ width: `${loadingProgress}%` }}
                  ></div>
                </div>

                <div className="w-20 h-20 lg:w-24 lg:h-24 bg-brand-50 rounded-3xl flex items-center justify-center mx-auto mb-8 lg:mb-10 border-4 border-white shadow-xl">
                  <span className="material-symbols-outlined text-brand-600 text-4xl lg:text-5xl animate-pulse">model_training</span>
                </div>
                
                <h3 className="text-xl lg:text-3xl font-black text-brand-950 mb-3 lg:mb-4 h-auto lg:h-10 flex items-center justify-center tracking-tight leading-tight px-4">
                  {LOADING_MESSAGES[loadingMessageIdx]}
                </h3>
                {loadingMessageIdx === LOADING_MESSAGES.length - 1 && (
                  <p className="text-xs lg:text-sm text-brand-600 font-bold -mt-2 mb-4 animate-in fade-in slide-in-from-top-2 duration-700">
                    This can take up to 2 minutes — your CV is being carefully tailored.
                  </p>
                )}
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 lg:p-4 bg-gray-50 rounded-xl border-2 border-gray-100 flex flex-col items-center">
                    <span className="text-[8px] lg:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Status</span>
                    <span className="text-[10px] lg:text-xs font-black text-emerald-600 uppercase">Active</span>
                  </div>
                  <div className="p-3 lg:p-4 bg-gray-50 rounded-xl border-2 border-gray-100 flex flex-col items-center">
                    <span className="text-[8px] lg:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Progress</span>
                    <span className="text-[10px] lg:text-xs font-black text-brand-600">{Math.round(loadingProgress)}%</span>
                  </div>
                </div>
              </div>
            </div>
          ) : result ? (
            <div className="max-w-4xl mx-auto animate-in fade-in lg:slide-in-from-bottom-12 duration-1000 mt-12 lg:mt-0">
              <AnalysisResult data={result} />
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto pb-32">
              <div className="w-24 h-24 lg:w-32 lg:h-32 bg-white shadow-2xl rounded-[3rem] flex items-center justify-center mb-10 lg:mb-12 border-4 border-gray-100 relative group transition-transform">
                <span className="material-symbols-outlined text-5xl lg:text-6xl text-gray-200 transition-colors relative z-10 font-black">architecture</span>
              </div>
              <h2 className="text-3xl lg:text-5xl font-black mb-6 lg:mb-8 tracking-tighter text-brand-950">Upload your CV to get started</h2>
              <p className="text-gray-700 font-bold leading-relaxed text-base lg:text-xl px-4">
                Upload your CV and paste a job description to get started.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default ToolPage




