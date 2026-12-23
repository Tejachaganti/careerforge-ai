import { useCallback, useEffect, useRef, useState } from "react";
import careerAgentService from "../services/careerAgent.service";

export function useCommandCenter() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const dataRef = useRef(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const fetchSnapshot = useCallback(async (options = {}) => {
    const isInitial = !dataRef.current && options?.background !== true;
    try {
      if (isInitial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      const snapshot = await careerAgentService.getCommandCenterSnapshot();
      setData(snapshot);
    } catch (err) {
      console.error("Failed to load Command Center snapshot:", err);
      if (!dataRef.current) {
        setError(err?.response?.data?.message || err.message || "Failed to load Command Center");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const snapshot = await careerAgentService.getCommandCenterSnapshot();
        if (mounted) {
          setData(snapshot);
        }
      } catch (err) {
        console.error("Failed to load Command Center snapshot:", err);
        if (mounted) {
          setError(err?.response?.data?.message || err.message || "Failed to load Command Center");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    data,
    loading,
    refreshing,
    error,
    refresh: fetchSnapshot,
  };
}

export default useCommandCenter;
