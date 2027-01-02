import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Browser-native Speech-to-Text hook using the Web Speech API.
 * Falls back cleanly to text-only input when unsupported.
 */
export function useSpeechToText({ onTranscriptChange, onSpeechEnd } = {}) {
  const [isSupported] = useState(() => {
    return (
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    )
  })

  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [interimTranscript, setInterimTranscript] = useState("")
  const [error, setError] = useState(null)

  const recognitionRef = useRef(null)
  const accumulatedRef = useRef("")
  const callbacksRef = useRef({ onTranscriptChange, onSpeechEnd })

  useEffect(() => {
    callbacksRef.current = { onTranscriptChange, onSpeechEnd }
  }, [onTranscriptChange, onSpeechEnd])

  useEffect(() => {
    if (!isSupported) return undefined
    let active = true

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

    try {
      const recognition = new SpeechRecognition()
      recognition.continuous = false
      recognition.interimResults = true
      recognition.lang = "en-US"

      recognition.onstart = () => {
        if (!active) return
        setIsListening(true)
        setError(null)
      }

      recognition.onresult = (event) => {
        if (!active) return
        let interim = ""
        let final = ""

        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i]
          if (item.isFinal) {
            final += item[0].transcript
          } else {
            interim += item[0].transcript
          }
        }

        if (final) {
          const combined = (accumulatedRef.current ? `${accumulatedRef.current} ` : "") + final.trim()
          accumulatedRef.current = combined
          setTranscript(combined)
          setInterimTranscript("")
          callbacksRef.current.onTranscriptChange?.(combined)
        } else {
          setInterimTranscript(interim)
        }
      }

      recognition.onerror = (event) => {
        if (!active) return
        setIsListening(false)

        if (event.error === "no-speech") {
          setError("No speech detected. Please try again.")
        } else if (event.error === "not-allowed" || event.error === "permission-denied") {
          setError("Microphone permission denied. Please allow microphone access or type your note.")
        } else if (event.error === "network") {
          setError("Network error during speech recognition. Please type your note.")
        } else {
          setError(`Voice input unavailable (${event.error}). Please type your note.`)
        }
      }

      recognition.onend = () => {
        if (!active) return
        setIsListening(false)
        const finalOutput = (accumulatedRef.current || "").trim()
        if (finalOutput) {
          callbacksRef.current.onSpeechEnd?.(finalOutput)
        }
      }

      recognitionRef.current = recognition
    } catch {
      Promise.resolve().then(() => {
        if (active) setError("Speech recognition failed to initialize. Please use text input.")
      })
    }

    return () => {
      active = false
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore cleanup errors
        }
      }
    }
  }, [isSupported])

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) {
      setError("Voice input is not supported in this browser. Please type your note.")
      return
    }

    try {
      setError(null)
      accumulatedRef.current = ""
      setTranscript("")
      setInterimTranscript("")
      recognitionRef.current.start()
    } catch {
      try {
        recognitionRef.current.abort()
        window.setTimeout(() => {
          try {
            recognitionRef.current?.start()
          } catch {
            setError("Unable to start voice capture. Please type your note.")
          }
        }, 150)
      } catch {
        setError("Unable to start voice capture. Please type your note.")
      }
    }
  }, [isSupported])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore stop errors
      }
    }
    setIsListening(false)
  }, [])

  const resetTranscript = useCallback(() => {
    accumulatedRef.current = ""
    setTranscript("")
    setInterimTranscript("")
    setError(null)
    setIsListening(false)
  }, [])

  return {
    isSupported,
    isListening,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  }
}

export default useSpeechToText
