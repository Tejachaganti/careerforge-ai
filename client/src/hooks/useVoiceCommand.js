import { useState, useEffect, useRef, useCallback } from "react";

export function useVoiceCommand({ onTranscriptChange, onSpeechEnd } = {}) {
  const [isSupported] = useState(() => {
    return (
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    );
  });
  const [status, setStatus] = useState("idle"); // 'idle' | 'listening' | 'processing' | 'executing' | 'completed' | 'error'
  const [transcript, setTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef(null);
  const transcriptRef = useRef("");
  const callbacksRef = useRef({ onTranscriptChange, onSpeechEnd });

  useEffect(() => {
    callbacksRef.current = { onTranscriptChange, onSpeechEnd };
  }, [onTranscriptChange, onSpeechEnd]);

  useEffect(() => {
    const SpeechRecognition =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setStatus("listening");
        setErrorMessage("");
        transcriptRef.current = "";
        setTranscript("");
      };

      recognition.onresult = (event) => {
        let current = "";
        for (let i = 0; i < event.results.length; i++) {
          current += event.results[i][0].transcript;
        }
        transcriptRef.current = current;
        setTranscript(current);
        callbacksRef.current.onTranscriptChange?.(current);
      };

      recognition.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        if (event.error === "no-speech") {
          setStatus("idle");
        } else {
          setStatus("error");
          setErrorMessage(
            event.error === "not-allowed"
              ? "Microphone access was denied. Please allow microphone permissions."
              : `Voice error: ${event.error}`
          );
        }
      };

      recognition.onend = () => {
        setStatus((prev) => {
          if (prev === "listening") {
            return "processing";
          }
          return prev;
        });
        const final = transcriptRef.current.trim();
        if (final) {
          callbacksRef.current.onSpeechEnd?.(final);
        }
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) {
      setErrorMessage("Speech recognition is not supported in this browser.");
      return;
    }
    try {
      setErrorMessage("");
      setTranscript("");
      recognitionRef.current.start();
    } catch (err) {
      console.warn("Speech start warning:", err.message);
      // If already started, restart
      try {
        recognitionRef.current.stop();
        setTimeout(() => recognitionRef.current.start(), 150);
      } catch {
        // ignore
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const resetVoice = useCallback(() => {
    setStatus("idle");
    setTranscript("");
    setErrorMessage("");
  }, []);

  const setExecutionState = useCallback((nextStatus) => {
    setStatus(nextStatus);
  }, []);

  return {
    isSupported,
    status,
    transcript,
    errorMessage,
    startListening,
    stopListening,
    resetVoice,
    setExecutionState,
  };
}

export default useVoiceCommand;
