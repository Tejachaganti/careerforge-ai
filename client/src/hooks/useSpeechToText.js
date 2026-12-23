import { useState, useEffect, useRef, useCallback } from "react";

/**
 * Custom hook for browser-native speech-to-text using Web Speech API.
 * Provides clear fallbacks when speech recognition is not supported.
 */
export function useSpeechToText({ onTranscriptChange, onSpeechEnd } = {}) {
  const [isSupported] = useState(() => {
    return (
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    );
  });

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const accumulatedRef = useRef("");
  const callbacksRef = useRef({ onTranscriptChange, onSpeechEnd });

  useEffect(() => {
    callbacksRef.current = { onTranscriptChange, onSpeechEnd };
  }, [onTranscriptChange, onSpeechEnd]);

  useEffect(() => {
    if (!isSupported) return;
    let active = true;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event) => {
        let interim = "";
        let final = "";

        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            final += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }

        if (final) {
          const combined = (accumulatedRef.current ? accumulatedRef.current + " " : "") + final.trim();
          accumulatedRef.current = combined;
          setTranscript(combined);
          setInterimTranscript("");
          callbacksRef.current.onTranscriptChange?.(combined);
        } else {
          setInterimTranscript(interim);
        }
      };

      recognition.onerror = (event) => {
        console.warn("[useSpeechToText] Speech recognition error:", event.error);
        setIsListening(false);

        if (event.error === "no-speech") {
          setError("No speech detected. Please try again.");
        } else if (event.error === "not-allowed" || event.error === "permission-denied") {
          setError("Microphone permission was denied. Please allow microphone access in your browser settings.");
        } else if (event.error === "network") {
          setError("Network issue during speech recognition.");
        } else {
          setError(`Voice input error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const finalOutput = (accumulatedRef.current || "").trim();
        if (finalOutput) {
          callbacksRef.current.onSpeechEnd?.(finalOutput);
        }
      };

      recognitionRef.current = recognition;
    } catch (e) {
      console.error("[useSpeechToText] Initialization failed:", e);
      Promise.resolve().then(() => {
        if (active) setError("Speech recognition failed to initialize.");
      });
    }

    return () => {
      active = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [isSupported]);

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) {
      setError("Speech recognition is not supported in this browser. Please use text input.");
      return;
    }

    try {
      setError(null);
      accumulatedRef.current = "";
      setTranscript("");
      setInterimTranscript("");
      recognitionRef.current.start();
    } catch (err) {
      console.warn("[useSpeechToText] Start warning:", err.message);
      try {
        recognitionRef.current.abort();
        setTimeout(() => {
          try {
            recognitionRef.current.start();
          } catch {
            // ignore
          }
        }, 150);
      } catch {
        // ignore
      }
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    accumulatedRef.current = "";
    setTranscript("");
    setInterimTranscript("");
    setError(null);
    setIsListening(false);
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}

export default useSpeechToText;
