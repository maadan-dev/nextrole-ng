import { useState, useCallback, useEffect, useRef } from "react";

export function useUsageLimit() {
  const [usageCount, setUsageCount] = useState<number>(0);
  const [usageLimit, setUsageLimit] = useState<number>(2);
  const [unlockedByFeedback, setUnlockedByFeedback] = useState<boolean>(false);
  const isInitialMount = useRef(true);
  const isVisible = useRef(true);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  const fetchUsage = useCallback(async () => {
    // Skip fetch if tab is not visible
    if (!isVisible.current) return;

    let userId = localStorage.getItem("nr_user_id");
    if (!userId) {
      userId = crypto.randomUUID();
      localStorage.setItem("nr_user_id", userId);
    }

    try {
      const res = await fetch(`${apiBaseUrl}/usage?user_id=${userId}`);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();

      if (data) {
        const count = typeof data.usage_count === 'string' ? parseInt(data.usage_count, 10) : (data.usage_count ?? 0);
        const limit = typeof data.usage_limit === 'string' ? parseInt(data.usage_limit, 10) : (data.usage_limit ?? 0);
        const unlocked = Boolean(data.unlocked_by_feedback);
        
        const finalLimit = limit > 0 ? limit : 2;

        setUsageCount(count);
        setUsageLimit(finalLimit);
        setUnlockedByFeedback(unlocked);
        
        localStorage.setItem("nr_usage_count", count.toString());
        localStorage.setItem("nr_usage_limit", finalLimit.toString());
        localStorage.setItem("nr_unlocked_by_feedback", unlocked ? "1" : "0");
      }
    } catch (err) {
      console.error("Usage sync failed:", err);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    if (isInitialMount.current) {
      // Read local values first for immediate UI, prevents flash of 0
      const localCount = parseInt(localStorage.getItem("nr_usage_count") || "0", 10);
      const localLimit = parseInt(localStorage.getItem("nr_usage_limit") || "2", 10);
      const localUnlocked = localStorage.getItem("nr_unlocked_by_feedback") === "1";
      setUsageCount(localCount);
      setUsageLimit(localLimit > 0 ? localLimit : 2);
      setUnlockedByFeedback(localUnlocked);
      isInitialMount.current = false;
    }

    fetchUsage();

    // Poll every 60s instead of 10s — usage changes are infrequent
    const interval = setInterval(fetchUsage, 60000);

    // Pause polling when tab is not visible
    const handleVisibility = () => {
      isVisible.current = document.visibilityState === 'visible';
      if (isVisible.current) fetchUsage(); // refresh on tab return
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchUsage]);

  const hasReachedLimit = usageCount >= usageLimit;
  const creditsLeft = Math.max(0, usageLimit - usageCount);

  const incrementUsage = useCallback(() => {
    const userId = localStorage.getItem("nr_user_id");
    setUsageCount((prev) => {
      const newCount = prev + 1;
      localStorage.setItem("nr_usage_count", newCount.toString());
      
      fetch(`${apiBaseUrl}/usage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action: 'increment' })
      }).catch(err => console.error("Increment sync failed:", err));

      return newCount;
    });
  }, [apiBaseUrl]);

  const unlockWithFeedback = useCallback((feedbackText: string) => {
    const userId = localStorage.getItem("nr_user_id");
    
    // Only give optimistic credit if not already unlocked
    if (!unlockedByFeedback) {
      setUsageLimit((prev) => {
        const newLimit = prev + 1;
        localStorage.setItem("nr_usage_limit", newLimit.toString());
        return newLimit;
      });
      setUnlockedByFeedback(true);
      localStorage.setItem("nr_unlocked_by_feedback", "1");
    }

    // Always send feedback text to server (server enforces one-reward-only)
    fetch(`${apiBaseUrl}/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        user_id: userId, 
        action: 'feedback', 
        feedback_text: feedbackText 
      })
    }).catch(err => console.error("Feedback sync failed:", err));

  }, [apiBaseUrl, unlockedByFeedback]);

  return {
    userId: localStorage.getItem("nr_user_id"),
    usageCount,
    usageLimit,
    unlockedByFeedback,
    hasReachedLimit,
    creditsLeft,
    incrementUsage,
    unlockWithFeedback,
    fetchUsage,
  };
}
