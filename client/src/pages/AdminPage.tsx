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

  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const copyLogs = () => {
    const text = logs.join('\n');
    navigator.clipboard.writeText(text);
    alert('Logs copied to clipboard');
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

  return (
    <div className="min-h-screen bg-charcoal-900 text-white pb-20">
      <header className="sticky top-0 z-50 bg-charcoal-900/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-accent-500 rounded-lg flex items-center justify-center">
              <span className="material-symbols-outlined text-white font-bold text-lg">admin_panel_settings</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight">System Admin</h1>
          </div>
          <button onClick={handleLogout} className="text-xs bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-all font-bold uppercase tracking-widest text-white/70">
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-8 space-y-12">
        {/* Analytics Section */}
        <section className="animate-fade-up">
          <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-white/40 mb-6 flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">monitoring</span>
            System Analytics
          </h2>
          {analytics ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Total Users</p>
                <p className="text-4xl font-black text-white">{analytics.total_users}</p>
                <div className="mt-2 text-[10px] text-accent-500 font-bold uppercase tracking-widest">+{analytics.new_users_7d} New (7d)</div>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Total Analyses</p>
                <p className="text-4xl font-black text-white">{analytics.total_analyses}</p>
                <div className="mt-2 text-[10px] text-white/40 font-bold uppercase tracking-widest">Avg Match: {analytics.avg_match_score}%</div>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Blocked Users</p>
                <p className="text-4xl font-black text-amber-500">{analytics.users_at_limit}</p>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Engagement</p>
                <p className="text-4xl font-black text-emerald-500">{analytics.feedback_submissions}</p>
                <div className="mt-2 text-[10px] text-white/40 font-bold uppercase tracking-widest">Feedback Count</div>
              </div>
              <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Total Referrals</p>
                <p className="text-4xl font-black text-blue-500">{analytics.total_referrals || 0}</p>
                <div className="mt-2 text-[10px] text-white/40 font-bold uppercase tracking-widest">Successful</div>
              </div>
            </div>
          ) : (
            <div className="h-32 flex items-center justify-center text-white/20 uppercase tracking-widest text-xs font-bold animate-pulse">Loading Analytics...</div>
          )}
        </section>

        {/* User Management Section */}
        <section className="animate-fade-up" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-white/40 flex items-center gap-2 mb-1">
                <span className="material-symbols-outlined text-sm">person_search</span>
                User Directory
              </h2>
              <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">{users.length} Users Found</p>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                <button 
                  onClick={() => setViewLayout('grid')}
                  className={`p-1.5 rounded-lg transition-all ${viewLayout === 'grid' ? 'bg-accent-500 text-white' : 'text-white/40 hover:text-white/60'}`}
                >
                  <span className="material-symbols-outlined text-sm">grid_view</span>
                </button>
                <button 
                  onClick={() => setViewLayout('list')}
                  className={`p-1.5 rounded-lg transition-all ${viewLayout === 'list' ? 'bg-accent-500 text-white' : 'text-white/40 hover:text-white/60'}`}
                >
                  <span className="material-symbols-outlined text-sm">format_list_bulleted</span>
                </button>
              </div>
              <button onClick={fetchUsers} className="text-[10px] bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl font-bold uppercase text-white/60 transition-all">
                Refresh
              </button>
            </div>
          </div>

          <div className={viewLayout === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" : "space-y-2"}>
            {users.map((u) => {
              const limit = u.usage_limit || 2;
              const count = u.usage_count || 0;
              const isAtLimit = count >= limit;
              const hasFeedback = !!u.feedback;
              const userName = u.name || 'Anonymous User';

              if (viewLayout === 'grid') {
                return (
                  <div key={u.user_id} className="minimal-card p-5 border-white/5 bg-white/[0.02] flex flex-col group hover:border-accent-500/30 transition-all cursor-pointer" onClick={() => setSelectedUser(u)}>
                    <div className="flex justify-between items-start mb-3">
                      <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white/40">
                        {userName[0]}
                      </div>
                      {isAtLimit && (
                        <span className="px-2 py-0.5 bg-red-500/10 border border-red-500/20 rounded text-[8px] font-black text-red-400 uppercase tracking-widest">Blocked</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-white truncate text-sm mb-0.5 group-hover:text-accent-500 transition-colors">{userName}</h4>
                      <p className="text-[9px] font-mono text-white/30 uppercase tracking-widest">ID: {u.user_id.slice(0, 8)}</p>
                    </div>
                    <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-widest">
                      <div className="text-white/30">Usage: <span className={isAtLimit ? 'text-red-400' : 'text-accent-500'}>{count}/{limit}</span></div>
                      <div className="text-white/30">Feed: <span className={hasFeedback ? 'text-emerald-500' : 'text-white/10'}>{hasFeedback ? 'Yes' : 'No'}</span></div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={u.user_id} className="bg-white/5 border border-white/5 p-4 rounded-xl flex items-center justify-between hover:bg-white/[0.08] transition-all cursor-pointer group" onClick={() => setSelectedUser(u)}>
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-sm font-bold text-white/20">
                      {userName[0]}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-white truncate text-sm group-hover:text-accent-500 transition-colors">{userName}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-[9px] font-mono text-white/20 tracking-widest">ID: {u.user_id.slice(0, 8)}</span>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">{new Date(u.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right ml-4">
                    <div className="hidden sm:block">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-1">Status</p>
                      <span className={`text-[10px] font-black uppercase tracking-widest ${isAtLimit ? 'text-red-400' : 'text-accent-500'}`}>
                        {isAtLimit ? 'Blocked' : 'Active'}
                      </span>
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-1">Credits</p>
                      <span className="text-sm font-black text-white">{count} / {limit}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Logs Section */}
        <section className="animate-fade-up" style={{ animationDelay: '0.2s' }}>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-white/40 flex items-center gap-2 mb-1">
                <span className="material-symbols-outlined text-sm">terminal</span>
                System Logs
              </h2>
              <p className="text-[10px] text-white/20 font-bold uppercase tracking-widest">{logs.length} Lines Buffered</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={copyLogs} className="text-[10px] bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl font-bold uppercase text-white/60 transition-all flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">content_copy</span>
                Copy All
              </button>
              <button 
                onClick={fetchLogs} 
                disabled={fetchingLogs}
                className="text-[10px] bg-accent-500 hover:bg-accent-400 text-white px-4 py-2 rounded-xl font-bold uppercase transition-all flex items-center gap-2 shadow-lg shadow-accent-500/20"
              >
                <span className={`material-symbols-outlined text-sm ${fetchingLogs ? 'animate-spin' : ''}`}>sync</span>
                Sync
              </button>
            </div>
          </div>
          <div className="bg-black/40 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl h-[500px] overflow-y-auto font-mono text-[11px] custom-scrollbar selection:bg-accent-500/40">
            {logs.length > 0 ? (
              <div className="space-y-1">
                {logs.map((log, idx) => {
                  const isSuccess = log.includes('[SUCCESS]');
                  const isError = log.includes('FAILED') || log.includes('error') || log.includes('FATAL');
                  const isAction = log.includes('[INPUT]') || log.includes('[PHASE');
                  
                  return (
                    <div key={idx} className={`py-0.5 leading-relaxed break-all ${
                      isSuccess ? 'text-emerald-400' : 
                      isError ? 'text-red-400' : 
                      isAction ? 'text-accent-400' : 
                      'text-white/40'
                    }`}>
                      <span className="text-white/10 mr-2 opacity-50">{idx + 1}</span>
                      {log}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center opacity-20 text-center uppercase tracking-widest">
                <span className="material-symbols-outlined text-5xl mb-4">database_off</span>
                <span className="text-xs font-black">No Logs Available</span>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-charcoal-900/90 backdrop-blur-xl animate-fade-in">
          <div className="bg-charcoal-800 border border-white/10 rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.5)] animate-scale-in">
            <div className="p-8 md:p-10">
              <div className="flex justify-between items-start mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-3xl bg-accent-500/10 border border-accent-500/20 flex items-center justify-center text-2xl font-black text-accent-500">
                    {selectedUser.name ? selectedUser.name[0] : '?'}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-white leading-tight">{selectedUser.name || 'Anonymous User'}</h3>
                    <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-1">Joined {new Date(selectedUser.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedUser(null)} className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-white/5 border border-white/5 p-4 rounded-3xl">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/20 mb-2">Analysis History</p>
                  <p className="text-xl font-black text-white">{selectedUser.usage_count}</p>
                  <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Credits Used</p>
                </div>
                <div className="bg-white/5 border border-white/5 p-4 rounded-3xl">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/20 mb-2">Usage Limit</p>
                  <p className="text-xl font-black text-accent-500">{selectedUser.usage_limit}</p>
                  <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Max Available</p>
                </div>
              </div>

              {selectedUser.last_role && (
                <div className="bg-white/5 border border-white/5 p-6 rounded-3xl mb-8">
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-4">Latest Optimization</p>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-white/60">Target Role</span>
                      <span className="text-xs font-black text-white uppercase tracking-wider">{selectedUser.last_role}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-white/60">Match Score</span>
                      <span className="text-xs font-black text-accent-500">{selectedUser.last_score}%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-white/60">Alignment</span>
                      <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-2 py-1 rounded bg-white/5 ${
                        selectedUser.last_alignment?.toLowerCase() === 'strong' ? 'text-emerald-400' :
                        selectedUser.last_alignment?.toLowerCase() === 'moderate' ? 'text-amber-400' : 'text-red-400'
                      }`}>
                        {selectedUser.last_alignment || 'None'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {selectedUser.feedback && (
                <div className="bg-emerald-500/5 border border-emerald-500/10 p-6 rounded-3xl mb-8">
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500/40 mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">rate_review</span>
                    User Feedback
                  </p>
                  <p className="text-sm text-white/80 italic font-medium leading-relaxed">
                    "{selectedUser.feedback}"
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/20 text-center mb-1">Grant Extra Credits</p>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => grantUses(selectedUser.user_id, selectedUser.usage_limit, 3)} className="bg-white/5 hover:bg-white/10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-white/5">+3</button>
                  <button onClick={() => grantUses(selectedUser.user_id, selectedUser.usage_limit, 5)} className="bg-white/5 hover:bg-white/10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-white/5">+5</button>
                  <button onClick={() => grantUses(selectedUser.user_id, selectedUser.usage_limit, 10)} className="bg-accent-500 hover:bg-accent-400 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white">+10</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
