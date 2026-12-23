import { useEffect, useState } from "react";
import learningService from "../services/learning.service";

export function useLearningAgent() {
  const [learningData, setLearningData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadLearningContext() {
      try {
        setLoading(true);
        setError(null);
        const data = await learningService.getContext();
        if (mounted) {
          setLearningData(data);
        }
      } catch (err) {
        console.error("Failed to load learning agent context:", err);
        if (mounted) {
          setError(err?.response?.data?.message || err.message || "Failed to load learning data.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadLearningContext();

    return () => {
      mounted = false;
    };
  }, [refreshKey]);

  return {
    learningData,
    loading,
    error,
    refresh: () => setRefreshKey((k) => k + 1),
  };
}

export default useLearningAgent;
