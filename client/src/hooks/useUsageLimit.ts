import { useState, useCallback, useEffect } from "react";

const FREE_LIMIT = 2;

export function useUsageLimit() {
  const [usageCount, setUsageCount] = useState<number>(0);
  const [unlockedByFeedback, setUnlockedByFeedback] = useState<boolean>(false);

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
    const localUnlocked = localStorage.getItem("nr_feedback_unlocked") === "true";
    setUsageCount(localCount);
    setUnlockedByFeedback(localUnlocked);

    // Sync with backend
    fetch(`${apiBaseUrl}/usage?user_id=${userId}`)
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.usage_count === 'number') {
          // Backend is source of truth if it has a higher count
          if (data.usage_count > localCount) {
            setUsageCount(data.usage_count);
            localStorage.setItem("nr_usage_count", data.usage_count.toString());
          }
          if (data.unlocked_by_feedback) {
            setUnlockedByFeedback(true);
            localStorage.setItem("nr_feedback_unlocked", "true");
          }
        }
      })
      .catch(err => console.error("Usage sync failed:", err));
  }, [apiBaseUrl]);

  const hasReachedLimit = unlockedByFeedback ? usageCount >= 3 : usageCount >= 2;
  const usesLeft = Math.max(0, (unlockedByFeedback ? 3 : 2) - usageCount);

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
    setUnlockedByFeedback(true);
    localStorage.setItem("nr_feedback_unlocked", "true");
    
    setUsageCount((prev) => {
      const newCount = prev + 1;
      localStorage.setItem("nr_usage_count", newCount.toString());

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

      return newCount;
    });
  }, [apiBaseUrl]);

  return {
    usageCount,
    hasReachedLimit,
    usesLeft,
    unlockedByFeedback,
    incrementUsage,
    unlockWithFeedback,
  };
}
