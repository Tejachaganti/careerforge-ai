import { describe, expect, it } from "vitest"
import { buildVideoQuiz, normalizeVideoKnowledge } from "./youtubeTutor"

const sourceUrl = "https://youtu.be/XEqTRwT9cW4?si=fixture"

describe("YouTube tutor verified video index", () => {
  it("does not display legacy generic fallback content as extracted concepts", () => {
    const knowledge = normalizeVideoKnowledge({
      _id: "legacy-sql-record",
      sourceUrl,
      title: "SQL Full Course in Telugu | Vamsi Bhavani",
      skill: "full stack development",
      summary: "Structured learning tutorial covering Full Stack Development fundamentals.",
      structuredSummary: { concepts: ["Telugu opening sentence", "another opening sentence"] },
      segments: [{ text: "Telugu transcript evidence", start: 0, duration: 5 }],
      durationSeconds: 20,
    })

    expect(knowledge.conceptIndexVerified).toBe(false)
    expect(knowledge.concepts).toEqual([])
    expect(knowledge.executiveSummary).not.toMatch(/Full Stack Development/)
    expect(buildVideoQuiz(knowledge)).toEqual([])
  })

  it("retains concepts and quiz support for an AI index tied to the selected video", () => {
    const knowledge = normalizeVideoKnowledge({
      _id: "verified-sql-record",
      sourceUrl,
      title: "SQL Full Course in Telugu | Vamsi Bhavani",
      skill: "sql",
      summary: "SQL teaches relational data queries.",
      structuredSummary: {
        overview: "SQL teaches relational data queries.",
        concepts: ["Relational tables: Data is organized in rows and columns.", "Queries: SQL reads stored rows."],
      },
      metadata: {
        youtubeTutorIndex: {
          version: 2,
          source: "ai",
          videoId: "XEqTRwT9cW4",
          conceptsExtracted: true,
        },
      },
      segments: [{ text: "SQL transcript evidence", start: 0, duration: 5 }],
      durationSeconds: 20,
    })

    expect(knowledge.conceptIndexVerified).toBe(true)
    expect(knowledge.concepts).toHaveLength(2)
    expect(buildVideoQuiz(knowledge).length).toBeGreaterThan(0)
  })

  it("rejects an index belonging to a different video", () => {
    const knowledge = normalizeVideoKnowledge({
      sourceUrl,
      summary: "Summary for another source.",
      structuredSummary: { concepts: ["Wrong video concept"] },
      metadata: { youtubeTutorIndex: {
        version: 2, source: "ai", videoId: "dQw4w9WgXcQ", conceptsExtracted: true,
      } },
    })
    expect(knowledge.conceptIndexVerified).toBe(false)
    expect(knowledge.concepts).toEqual([])
  })

  it("does not fabricate generic concepts for non-English videos and uses real extracted concepts", () => {
    const knowledge = normalizeVideoKnowledge({
      _id: "telugu-sql-real",
      sourceUrl,
      title: "SQL Full Course in Telugu | Vamsi Bhavani",
      skill: "sql",
      summary: "SQL database queries tutorial in Telugu.",
      structuredSummary: {
        overview: "SQL డేటాబేస్ ట్యుటోరియల్ వివరణ.",
        concepts: [
          "ప్రాథమిక SQL ప్రశ్నలు: డేటాబేస్ నుండి డేటాను ఎంచుకోవడం.",
          "JOIN విధానాలు: రెండు టేబుల్స్ మధ్య సంబంధాలు.",
        ],
        takeaways: ["డేటాబేస్ ప్రశ్నలను స్పష్టంగా అర్థం చేసుకోవడం."],
      },
      metadata: {
        youtubeTutorIndex: {
          version: 2,
          source: "ai",
          videoId: "XEqTRwT9cW4",
          conceptsExtracted: true,
        },
      },
      segments: [{ text: "ఈ రోజు మనం SQL నేర్చుకుందాం మరియు డేటాబేస్ ప్రశ్నలు చూద్దాం.", start: 0, duration: 10 }],
      durationSeconds: 300,
    }, { learningLanguage: "te" })

    expect(knowledge.conceptIndexVerified).toBe(true)
    expect(knowledge.concepts).toHaveLength(2)
    expect(knowledge.concepts[0].title).toBe("ప్రాథమిక SQL ప్రశ్నలు")
    expect(knowledge.concepts[0].title).not.toMatch(/Core sql Principles/i)
    expect(knowledge.takeaways).toEqual(["డేటాబేస్ ప్రశ్నలను స్పష్టంగా అర్థం చేసుకోవడం."])
    expect(knowledge.executiveSummary).toBe("SQL డేటాబేస్ ట్యుటోరియల్ వివరణ.")
  })

  it("does not fabricate a quiz when concepts are empty", () => {
    const knowledge = normalizeVideoKnowledge({
      _id: "no-concepts-record",
      sourceUrl,
      title: "Empty Concepts Tutorial",
      skill: "javascript",
      summary: "A tutorial with no extracted concepts.",
      structuredSummary: { concepts: [] },
      metadata: {
        youtubeTutorIndex: {
          version: 2,
          source: "ai",
          videoId: "XEqTRwT9cW4",
          conceptsExtracted: true,
        },
      },
      segments: [{ text: "Hello world", start: 0, duration: 5 }],
      durationSeconds: 60,
    })

    expect(knowledge.concepts).toEqual([])
    expect(buildVideoQuiz(knowledge)).toEqual([])
  })
})

describe("Visible Full Transcript Engine & Normalization", () => {
  it("preserves exact verbatim transcript segments in Telugu, Hindi, English without substituting AI summary", () => {
    const segments = [
      { text: "4A మోటివేషన్ తో వచ్చి నేను స్టార్ట్ చేశాను.", start: 0.08, duration: 3.04 },
      { text: "ఈరోజు మనం పూర్తి SQL కోర్సు నేర్చుకుందాం.", start: 3.12, duration: 4.5 },
      { text: "Primary Key constraints and relational database models.", start: 7.62, duration: 5.0 },
    ]

    const knowledge = normalizeVideoKnowledge({
      _id: "a9savjihnpo-rec",
      sourceUrl: "https://www.youtube.com/watch?v=A9SavjIHNPo",
      title: "SQL Full Course in Telugu",
      skill: "sql",
      summary: "AI generated summary of SQL tutorial.",
      segments,
      durationSeconds: 12116,
    })

    expect(knowledge.segments).toHaveLength(3)
    expect(knowledge.segments[0].text).toBe("4A మోటివేషన్ తో వచ్చి నేను స్టార్ట్ చేశాను.")
    expect(knowledge.segments[0].startTimeFormatted).toBe("0:00")
    expect(knowledge.segments[1].text).toBe("ఈరోజు మనం పూర్తి SQL కోర్సు నేర్చుకుందాం.")
    expect(knowledge.segments[2].text).toBe("Primary Key constraints and relational database models.")
    expect(knowledge.segments[0].text).not.toBe(knowledge.summary)
  })

  it("normalizes millisecond transcript segments to seconds accurately", () => {
    const msSegments = [
      { text: "Intro segment", start: 0, duration: 5000 },
      { text: "Twenty minute segment", start: 1200000, duration: 10000 },
      { text: "One hour segment", start: 3665000, duration: 15000 },
    ]

    const knowledge = normalizeVideoKnowledge({
      _id: "ms-rec",
      sourceUrl: "https://www.youtube.com/watch?v=A9SavjIHNPo",
      segments: msSegments,
      durationSeconds: 5000,
    })

    expect(knowledge.segments[0].start).toBe(0)
    expect(knowledge.segments[0].startTimeFormatted).toBe("0:00")
    expect(knowledge.segments[1].start).toBe(1200)
    expect(knowledge.segments[1].startTimeFormatted).toBe("20:00")
    expect(knowledge.segments[2].start).toBe(3665)
    expect(knowledge.segments[2].startTimeFormatted).toBe("1:01:05")
  })

  it("handles empty or missing transcript segments cleanly without fabricating text", () => {
    const knowledge = normalizeVideoKnowledge({
      _id: "empty-transcript-rec",
      sourceUrl: "https://www.youtube.com/watch?v=empty",
      segments: [],
      transcript: "",
    })

    expect(knowledge.segments).toEqual([])
    expect(knowledge.rawTranscript).toBe("")
    expect(knowledge.transcriptStatus).toBe("TRANSCRIPT_UNAVAILABLE")
  })
})
