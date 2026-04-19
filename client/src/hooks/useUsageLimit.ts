import { useState, useCallback, useEffect } from "react";


export function useUsageLimit() {
  const [usageCount, setUsageCount] = useState<number>(0);
  const [usageLimit, setUsageLimit] = useState<number>(2);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

  useEffect(() => {
    // Set user ID if not exists
    let userId = localStorage.getItem("nr_user_id");
    if (!userId) {
      userId = crypto.randomUUID();
      localStorage.setItem("nr_user_id", userId);
    }

    // Read local values first for immediate UI
    const localCount = parseInt(localStorage.getItem("nr_usage_count") || "0", 10);
    const localLimit = parseInt(localStorage.getItem("nr_usage_limit") || "2", 10);
    setUsageCount(localCount);
    setUsageLimit(localLimit);

    // Sync with backend
    fetch(`${apiBaseUrl}/usage?user_id=${userId}`)
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.usage_count === 'number') {
          // Backend is the absolute source of truth
          setUsageCount(data.usage_count);
          localStorage.setItem("nr_usage_count", data.usage_count.toString());
          
          if (data.usage_limit && data.usage_limit > 0) {
            setUsageLimit(data.usage_limit);
            localStorage.setItem("nr_usage_limit", data.usage_limit.toString());
          }
        }
      })
      .catch(err => console.error("Usage sync failed:", err));
  }, [apiBaseUrl]);

  const hasReachedLimit = usageCount >= usageLimit;
  const creditsLeft = Math.max(0, usageLimit - usageCount);

  const incrementUsage = useCallback(() => {
    const userId = localStorage.getItem("nr_user_id");
    setUsageCount((prev) => {
      const newCount = prev + 1;
      localStorage.setItem("nr_usage_count", newCount.toString());
      
      // Background sync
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
    
    // Optimistic update
    setUsageLimit((prev) => {
      const newLimit = prev + 1;
      localStorage.setItem("nr_usage_limit", newLimit.toString());
      return newLimit;
    });

    // Background sync
    fetch(`${apiBaseUrl}/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        user_id: userId, 
        action: 'feedback', 
        feedback_text: feedbackText 
      })
    }).catch(err => console.error("Feedback sync failed:", err));

  }, [apiBaseUrl]);

  return {
    userId: localStorage.getItem("nr_user_id"),
    usageCount,
    usageLimit,
    hasReachedLimit,
    creditsLeft,
    incrementUsage,
    unlockWithFeedback,
  };
}
