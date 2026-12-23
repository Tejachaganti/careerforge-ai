import { useEffect, useRef, useState } from "react";
import { FiMic, FiSquare, FiTrash2, FiX } from "react-icons/fi";

const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;

export default function VoiceControls({ open, onClose, onInsert }) {
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [language, setLanguage] = useState("en-US");
  const [error, setError] = useState("");

  const stop = () => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        /* already stopped */
      }
    }
    recognitionRef.current = null;
    setListening(false);
  };

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;
      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
          recognition.stop();
        } catch {
          /* no-op */
        }
      }
    };
  }, []);

  if (!open) return null;

  const start = () => {
    const BrowserRecognition = Recognition();
    if (!BrowserRecognition) {
      setError("Voice recognition is not supported by this browser.");
      return;
    }
    stop();
    setError("");
    const recognition = new BrowserRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.onresult = (event) => {
      let next = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        next += event.results[index][0].transcript;
      }
      setTranscript(next.trim());
    };
    recognition.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "Microphone permission is required."
          : "Voice recognition could not start."
      );
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("Voice recognition could not start.");
    }
  };

  const close = () => {
    stop();
    onClose();
  };

  // State derivation: Idle | Listening | Transcribing | Processing | Complete | Error
  let voiceState = "Idle";
  if (error) {
    voiceState = "Error";
  } else if (listening) {
    voiceState = transcript ? "Transcribing" : "Listening";
  } else if (transcript) {
    voiceState = "Complete";
  }

  return (
    <div className="new-ai-voice-backdrop" role="dialog" aria-modal="true">
      <section className="new-ai-voice">
        <button onClick={close} aria-label="Close voice mode">
          <FiX />
        </button>

        <div className={listening ? "is-listening" : ""}>
          <FiMic />
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <h2>{listening ? "Listening…" : "Voice Control"}</h2>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
              voiceState === "Listening"
                ? "bg-amber-100 text-amber-800 animate-pulse"
                : voiceState === "Transcribing"
                ? "bg-indigo-100 text-indigo-800 animate-pulse"
                : voiceState === "Complete"
                ? "bg-emerald-100 text-emerald-800"
                : voiceState === "Error"
                ? "bg-rose-100 text-rose-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            State: {voiceState}
          </span>
        </div>

        <select
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
          disabled={listening}
        >
          <option value="en-US">English (US)</option>
          <option value="en-GB">English (UK)</option>
          <option value="hi-IN">Hindi</option>
        </select>

        {error && <p role="alert">{error}</p>}

        <p className="new-ai-transcript" aria-live="polite">
          {transcript || "Speak clearly. Your transcript will appear here in real-time."}
        </p>

        <footer>
          <button onClick={listening ? stop : start}>
            {listening ? (
              <>
                <FiSquare /> Stop
              </>
            ) : (
              <>
                <FiMic /> Start listening
              </>
            )}
          </button>
          <button
            disabled={!transcript}
            onClick={() => {
              onInsert(transcript);
              close();
            }}
          >
            Insert Transcript
          </button>
        </footer>

        <button onClick={() => setTranscript("")} disabled={!transcript}>
          <FiTrash2 /> Clear transcript
        </button>
      </section>
    </div>
  );
}
