import { useState, useEffect } from 'react';

export default function AdminPage() {
  const [token, setToken] = useState<string>(
    sessionStorage.getItem("nr_admin_token") || ""
  );
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  
  const [analytics, setAnalytics] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  
  const [fetchingLogs, setFetchingLogs] = useState(false);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
        const res = await fetch(`${apiBaseUrl}/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
        });
        if (!res.ok) {
            setAuthError("Access denied");
            return;
        }
        const data = await res.json();
        sessionStorage.setItem("nr_admin_token", data.token);
        setToken(data.token);
    } catch {
        setAuthError("Connection failed");
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('nr_admin_token');
    setToken('');
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/admin/analytics`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLogs = async () => {
    setFetchingLogs(true);
    try {
      const res = await fetch(`${apiBaseUrl}/admin/logs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setFetchingLogs(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAnalytics();
      fetchUsers();
      fetchLogs();
    }
  }, [token, apiBaseUrl]);

  const grantUses = async (userId: string, currentLimit: number, increment: number) => {
    const newLimit = (currentLimit || 2) + increment;
    
    // Optimistic UI Update
    setUsers(curr => curr.map(u => u.user_id === userId ? { ...u, usage_limit: newLimit } : u));
    
    try {
      const res = await fetch(`${apiBaseUrl}/admin/grant`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ user_id: userId, usage_limit: newLimit })
      });
      if (!res.ok) {
        alert('Failed to grant uses');
        fetchUsers(); // Revert on failure
      }
    } catch (e) {
      console.error(e);
      alert('Error connecting to backend');
      fetchUsers();
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-charcoal-900 text-white flex items-center justify-center p-4">
        <div className="minimal-card p-8 w-full max-w-sm text-center">
          <h1 className="text-2xl font-bold tracking-tight mb-6">NextRole Admin</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-500"
            />
            {authError && <p className="text-red-400 text-xs font-bold">{authError}</p>}
            <button type="submit" className="btn-primary w-full py-3">
              Enter
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Pre-process feedback items
  const feedbackItems = users.filter((u) => u.feedback).map(u => u.feedback);

  return (
    <div className="min-h-screen bg-charcoal-900 text-white pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-charcoal-900/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">System Admin</h1>
          <button onClick={handleLogout} className="text-xs bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-all font-bold uppercase tracking-widest text-white/70">
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 mt-8 space-y-12">
        {/* Analytics Section */}
        <section>
          <h2 className="text-lg font-bold tracking-widest uppercase text-white/50 mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-base">monitoring</span>
            Analytics Overview
          </h2>
          {analytics ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Total Users</p>
                <p className="text-3xl font-extrabold text-white">{analytics.total_users}</p>
                <div className="mt-2 text-[10px] text-accent-500 font-bold uppercase tracking-widest">+{analytics.new_users_7d} in last 7 days</div>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Analyses Run</p>
                <p className="text-3xl font-extrabold text-white">{analytics.total_analyses}</p>
                <div className="mt-2 text-[10px] text-white/40 font-bold uppercase tracking-widest">Avg Match: {analytics.avg_match_score}%</div>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">At Limit</p>
                <p className="text-3xl font-extrabold text-amber-500">{analytics.users_at_limit}</p>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Feedback Given</p>
                <p className="text-3xl font-extrabold text-emerald-500">{analytics.feedback_submissions}</p>
              </div>

              {/* Roles Breakdown */}
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6 md:col-span-2">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-4">Role Distribution</p>
                <div className="space-y-2">
                  {Object.entries(analytics.role_distribution || {}).map(([role, count]) => (
                    <div key={role} className="flex justify-between items-center bg-black/20 rounded-lg px-3 py-2 text-sm">
                      <span className="text-white/80">{role}</span>
                      <span className="font-bold text-accent-500">{count as React.ReactNode}</span>
                    </div>
                  ))}
                  {Object.keys(analytics.role_distribution || {}).length === 0 && (
                    <p className="text-xs text-white/30 italic">No roles logged yet.</p>
                  )}
                </div>
              </div>

              {/* Alignment Breakdown */}
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6 md:col-span-2">
                <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-4">Alignment Distribution</p>
                <div className="flex gap-2 h-20 items-end">
                  <div className="flex-1 bg-emerald-500/20 border border-emerald-500/40 rounded-xl relative flex flex-col justify-end p-2 h-full">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 absolute top-2">Strong</span>
                    <span className="text-2xl font-black text-emerald-500">{analytics.alignment_distribution?.strong || 0}</span>
                  </div>
                  <div className="flex-1 bg-amber-500/20 border border-amber-500/40 rounded-xl relative flex flex-col justify-end p-2 h-full">
                    <span className="text-[10px] uppercase font-bold text-amber-400 absolute top-2">Moderate</span>
                    <span className="text-2xl font-black text-amber-500">{analytics.alignment_distribution?.moderate || 0}</span>
                  </div>
                  <div className="flex-1 bg-red-500/20 border border-red-500/40 rounded-xl relative flex flex-col justify-end p-2 h-full">
                    <span className="text-[10px] uppercase font-bold text-red-400 absolute top-2">Weak</span>
                    <span className="text-2xl font-black text-red-500">{analytics.alignment_distribution?.weak || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-white/30 text-sm">Loading analytics...</div>
          )}
        </section>

        {/* Users Section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold tracking-widest uppercase text-white/50 flex items-center gap-2">
              <span className="material-symbols-outlined text-base">group</span>
              Users List
            </h2>
            <button onClick={fetchUsers} className="text-[10px] bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-md font-bold uppercase text-white/60">
              Refresh Users
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((u) => {
              const displayId = u.user_id ? `${u.user_id.slice(0, 8)}...${u.user_id.slice(-4)}` : 'UNKNOWN';
              const limit = u.usage_limit || 2;
              const count = u.usage_count || 0;
              const isAtLimit = count >= limit;
              const createdDate = u.created_at ? new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Unknown';

              return (
                <div key={u.user_id} className="minimal-card p-5 border-white/5 relative bg-white/[0.02]">
                  <div className="flex flex-col gap-2 mb-4">
                    <div className="flex justify-between items-start">
                      <span className="text-sm font-mono text-white/80 bg-black/40 px-2 py-0.5 rounded">{displayId}</span>
                      {isAtLimit && (
                        <span className="px-2 py-0.5 bg-red-500/10 border border-red-500/20 rounded text-[9px] font-bold text-red-400 uppercase">Blocked</span>
                      )}
                    </div>
                    <div className="text-xs text-white/50 font-medium">Joined: {createdDate}</div>
                    <div className="flex justify-between text-xs mt-2 border-t border-white/5 pt-2">
                      <span className="text-white/60">Credits: <strong className={isAtLimit ? 'text-red-400' : 'text-accent-500'}>{count} / {limit}</strong></span>
                      <span className="text-white/60">Feedback: <strong className={u.feedback ? 'text-emerald-400' : 'text-white/30'}>{u.feedback ? 'Yes' : 'No'}</strong></span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-white/5">
                    <button onClick={() => grantUses(u.user_id, limit, 3)} className="bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-white/80 font-bold text-[10px] uppercase tracking-wider py-2 rounded-lg border border-white/5">
                      +3 Credits
                    </button>
                    <button onClick={() => grantUses(u.user_id, limit, 5)} className="bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-white/80 font-bold text-[10px] uppercase tracking-wider py-2 rounded-lg border border-white/5">
                      +5 Credits
                    </button>
                    <button onClick={() => grantUses(u.user_id, limit, 10)} className="bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-white/80 font-bold text-[10px] uppercase tracking-wider py-2 rounded-lg border border-white/5">
                      +10 Credits
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Feedback Section */}
        <section>
          <h2 className="text-lg font-bold tracking-widest uppercase text-white/50 mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-base">forum</span>
            User Feedback List
          </h2>
          {feedbackItems.length > 0 ? (
            <div className="space-y-3">
              {feedbackItems.map((text, idx) => (
                <div key={idx} className="bg-white/[0.03] border border-white/5 p-4 rounded-xl text-sm text-white/80 italic font-medium">
                  "{text}"
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/30 text-sm">No feedback submitted yet.</p>
          )}
        </section>

        {/* Logs Section */}
        <section>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold tracking-widest uppercase text-white/50 flex items-center gap-2">
              <span className="material-symbols-outlined text-base">terminal</span>
              System Logs
            </h2>
            <button 
              onClick={fetchLogs} 
              disabled={fetchingLogs}
              className="text-[10px] bg-accent-500 hover:bg-accent-400 text-white px-4 py-1.5 rounded-md font-bold uppercase transition-colors flex items-center gap-2"
            >
              <span className={`material-symbols-outlined text-sm ${fetchingLogs ? 'animate-spin' : ''}`}>sync</span>
              Fetch Latest Logs
            </button>
          </div>
          <div className="bg-[#0D1117] border border-white/10 rounded-2xl p-4 overflow-x-auto shadow-inner h-[400px] overflow-y-auto font-mono text-[11px] md:text-xs">
            {logs.length > 0 ? (
              <div className="flex flex-col justify-end min-h-full">
                {logs.map((log, idx) => (
                  <div key={idx} className={`py-1 ${log.includes('[SUCCESS]') ? 'text-emerald-400' : log.includes('error') || log.includes('FATAL') ? 'text-red-400' : 'text-white/70'}`}>
                    {log}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-white/30 h-full flex items-center justify-center italic">No logs captured manually yet...</div>
            )}
            {/* Auto-scroll anchor */}
            <div ref={(node) => { if (node) node.scrollIntoView(); }} />
          </div>
        </section>

      </main>
    </div>
  );
}
