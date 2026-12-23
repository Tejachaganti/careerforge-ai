import { useEffect, useState } from "react";
import careerAgentService from "../services/careerAgent.service";

export function useCareerAgent() {
  const [career, setCareer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function loadCareerState() {
      try {
        setLoading(true);
        setError(null);

        const result =
          await careerAgentService.getState();

        if (mounted) {
          setCareer(result);
        }
      } catch (err) {
        console.error(
          "Failed to load career state:",
          err
        );

        if (mounted) {
          setError(err);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadCareerState();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    career,
    loading,
    error,
  };
}