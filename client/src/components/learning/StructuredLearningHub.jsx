import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import learningService from "../../services/learning.service"
import { getAllCourses, getLearningPaths } from "../../services/learningWorkspace"
import { Button } from "../ui/DesignSystem"
import { FiArrowLeft, FiArrowRight, FiBookOpen, FiCheck, FiCheckCircle, FiClock, FiCode, FiCompass, FiLayers, FiMessageCircle, FiPlay, FiPlus, FiTarget, FiZap } from "react-icons/fi"

const LEVELS = ["beginner", "intermediate", "advanced"]
const card = "rounded-2xl border border-slate-800 bg-slate-900/70"

function safePathForEnrollment(path) {
  return {
    id: path.id,
    title: path.title,
    description: path.description,
    goal: path.description,
    level: "beginner",
    courses: (path.courses || []).map((course) => ({
      title: course.title,
      skill: course.skill,
      description: course.description,
      level: String(course.level || "beginner").toLowerCase(),
      estimatedHours: course.estimatedHours || 8,
      prerequisites: [],
      objectives: [course.description].filter(Boolean),
      modules: (course.modules || []).map((module) => ({ title: module.title, topics: (module.lessons || []).map((lesson) => lesson.title) })),
    })),
  }
}

function questionsFor(data, scope, scopeId) {
  if (scope === "course") return data?.assessment || []
  const modules = data?.modules || []
  const targets = scope === "module" ? modules.filter((module) => module.id === scopeId) : modules
  if (scope === "lesson") return targets.flatMap((module) => module.lessons || []).find((lesson) => lesson.id === scopeId)?.knowledgeCheck || []
  return targets.flatMap((module) => (module.lessons || []).flatMap((lesson) => lesson.knowledgeCheck || []))
}

function Markdown({ children }) {
  return <div className="max-w-none break-words text-sm leading-7 text-slate-300 [&_a]:text-sky-300 [&_code]:rounded [&_code]:bg-slate-950 [&_code]:px-1 [&_code]:text-violet-200 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:mb-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-slate-800 [&_pre]:bg-slate-950 [&_pre]:p-4"><ReactMarkdown>{children || ""}</ReactMarkdown></div>
}

export default function StructuredLearningHub({ onAskTutor }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [activeLesson, setActiveLesson] = useState(null)
  const [topic, setTopic] = useState("")
  const [goal, setGoal] = useState("")
  const [level, setLevel] = useState("beginner")
  const [generationType, setGenerationType] = useState("course")
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [lessonAnswers, setLessonAnswers] = useState({})
  const [reflection, setReflection] = useState("")
  const [completionResult, setCompletionResult] = useState(null)
  const [assessment, setAssessment] = useState(null)
  const [assessmentAnswers, setAssessmentAnswers] = useState({})
  const [assessmentResult, setAssessmentResult] = useState(null)
  const [catalogSearch, setCatalogSearch] = useState("")
  const catalogCourses = useMemo(() => getAllCourses(), [])
  const catalogPaths = useMemo(() => getLearningPaths(), [])

  const refresh = async (selectedId = selected?.sessionId) => {
    const records = await learningService.getStructuredLearning()
    setItems(records)
    if (selectedId) {
      const updated = await learningService.getStructuredItem(selectedId).catch(() => null)
      if (updated) setSelected(updated)
    }
  }

  useEffect(() => {
    let mounted = true
    learningService.getStructuredLearning().then((records) => { if (mounted) setItems(records) }).catch((loadError) => { if (mounted) setError(loadError?.response?.data?.message || "Could not load saved courses.") })
    return () => { mounted = false }
  }, [])

  const runGenerate = async (event) => {
    event.preventDefault()
    const requestText = (generationType === "course" ? topic : goal || topic).trim()
    if (!requestText || busy) return
    setBusy(`generate-${generationType}`)
    setError("")
    setNotice("")
    try {
      const result = generationType === "course"
        ? await learningService.generateStructuredCourse({ topic: requestText, goal, level })
        : await learningService.generateLearningPath({ goal: requestText, level })
      setSelected(result)
      setActiveLesson(null)
      setAssessment(null)
      setTopic("")
      await refresh(result.sessionId)
      setNotice(generationType === "course" ? "Course generated and saved. Review it, then enroll to begin." : "Learning path generated and saved. Enroll to start the ordered plan.")
    } catch (generationError) {
      setError(generationError?.response?.data?.message || "AI could not generate this learning plan. Please retry.")
    } finally { setBusy("") }
  }

  const enrollCatalog = async (course, parent = {}) => {
    setBusy(`enroll-${course.id}`)
    setError("")
    try {
      const result = await learningService.enrollCatalogCourse(course, parent)
      setSelected(result)
      setActiveLesson(null)
      await refresh(result.sessionId)
      setNotice("Course enrolled. Your progress will be saved as you complete lessons and assessments.")
    } catch (enrollError) { setError(enrollError?.response?.data?.message || "Could not enroll in this course.") }
    finally { setBusy("") }
  }

  const enrollPath = async (path) => {
    setBusy(`path-${path.id}`)
    setError("")
    try {
      const result = await learningService.enrollCatalogPath(safePathForEnrollment(path))
      setSelected(result)
      await refresh(result.sessionId)
      setNotice("Learning path enrolled. Courses are ordered by their recommended prerequisites.")
    } catch (enrollError) { setError(enrollError?.response?.data?.message || "Could not enroll in this learning path.") }
    finally { setBusy("") }
  }

  const enrollGenerated = async () => {
    if (!selected) return
    setBusy("enroll")
    setError("")
    try {
      const result = await learningService.enrollStructuredItem(selected.sessionId)
      setSelected(result)
      await refresh(result.sessionId)
      setNotice("Enrollment saved. Continue whenever you are ready.")
    } catch (enrollError) { setError(enrollError?.response?.data?.message || "Could not enroll in this item.") }
    finally { setBusy("") }
  }

  const startPathCourse = async (pathCourse) => {
    const catalog = catalogCourses.find((course) => course.id === pathCourse.id || course.skill?.toLowerCase() === pathCourse.skill?.toLowerCase())
    if (catalog) return enrollCatalog(catalog, { pathSessionId: selected.sessionId, pathCourseId: pathCourse.id })
    setBusy("path-course")
    setError("")
    try {
      const course = await learningService.generateStructuredCourse({ topic: pathCourse.title, goal: `${selected.data.goal || selected.title}; course ${pathCourse.order} of ${selected.data.courses.length}`, level: pathCourse.level, pathSessionId: selected.sessionId, pathCourseId: pathCourse.id })
      const enrolled = await learningService.enrollStructuredItem(course.sessionId)
      setSelected(enrolled)
      await refresh(enrolled.sessionId)
      setNotice(`Course ${pathCourse.order} generated from the path and enrolled.`)
    } catch (courseError) { setError(courseError?.response?.data?.message || "Could not create this path course.") }
    finally { setBusy("") }
  }

  const openItem = async (item) => {
    setBusy("open")
    setError("")
    try {
      const full = await learningService.getStructuredItem(item.sessionId)
      setSelected(full)
      setActiveLesson(null)
      setAssessment(null)
      setAssessmentResult(null)
    } catch (openError) { setError(openError?.response?.data?.message || "This course is unavailable.") }
    finally { setBusy("") }
  }

  const openLesson = (module, lesson) => {
    setActiveLesson({ module, lesson })
    setLessonAnswers({})
    setReflection("")
    setCompletionResult(null)
    setAssessment(null)
    setError("")
  }

  const completeLesson = async () => {
    if (!selected || !activeLesson || busy) return
    const answers = (activeLesson.lesson.knowledgeCheck || []).map((_, questionIndex) => ({ questionIndex, selectedOption: lessonAnswers[questionIndex] || "" }))
    setBusy("complete-lesson")
    setError("")
    setCompletionResult(null)
    try {
      const result = await learningService.completeStructuredLesson({ sessionId: selected.sessionId, lessonId: activeLesson.lesson.id, answers, reflection })
      setCompletionResult(result)
      setSelected(result.course)
      setItems((previous) => previous.map((item) => item.sessionId === result.course.sessionId ? result.course : item))
      if (result.completed) setNotice("Lesson completion and progress saved.")
      else setNotice("")
    } catch (completeError) { setError(completeError?.response?.data?.message || "Could not save this lesson.") }
    finally { setBusy("") }
  }

  const startAssessment = (scope, scopeId = null) => {
    const questions = questionsFor(selected?.data, scope, scopeId)
    if (!questions.length) {
      setAssessment(null)
      setError("No assessment is available in this section yet. Use adaptive practice for this topic.")
      return
    }
    setAssessment({ scope, scopeId, questions })
    setAssessmentAnswers({})
    setAssessmentResult(null)
    setActiveLesson(null)
    setError("")
  }

  const submitAssessment = async () => {
    if (!assessment || !selected || busy) return
    setBusy("assessment")
    setError("")
    try {
      const answers = assessment.questions.map((_, questionIndex) => ({ questionIndex, selectedOption: assessmentAnswers[questionIndex] || "" }))
      const result = await learningService.assessStructuredCourse({ sessionId: selected.sessionId, scope: assessment.scope, scopeId: assessment.scopeId, answers })
      setAssessmentResult(result)
      setSelected(result.course)
      setItems((previous) => previous.map((item) => item.sessionId === result.course.sessionId ? result.course : item))
      setNotice(result.courseCompleted ? "Course completion saved." : "Assessment attempt saved with explanations.")
    } catch (assessmentError) { setError(assessmentError?.response?.data?.message || "Assessment could not be saved.") }
    finally { setBusy("") }
  }

  const currentProgress = selected?.progress?.progress ?? selected?.data?.progress ?? 0
  const completedIds = selected?.progress?.completedLessonIds || []
  const filteredCourses = catalogCourses.filter((course) => `${course.title} ${course.skill} ${course.description}`.toLowerCase().includes(catalogSearch.toLowerCase())).slice(0, 9)

  if (selected?.type === "path") return (
    <div className="space-y-5 text-slate-100">
      <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><FiArrowLeft /> All learning</button>
      <section className={`${card} p-5 sm:p-7`}>
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-violet-300">Ordered learning path</p><h2 className="mt-2 text-2xl font-black">{selected.data.title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">{selected.data.description}</p></div>{selected.progress.enrollmentStatus !== "enrolled" ? <Button onClick={enrollGenerated} disabled={busy === "enroll"}>{busy === "enroll" ? "Saving…" : "Enroll in path"}<FiCheck /></Button> : <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-300">Enrolled · {selected.progress.progress || 0}%</span>}</div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${selected.progress.progress || 0}%` }} /></div>
      </section>
      <div className="space-y-3">{selected.data.courses.map((course, index) => {
        const done = (selected.progress.completedCourseIds || []).includes(course.id)
        return <article key={course.id} className={`${card} p-4 sm:p-5`}><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${done ? "bg-emerald-400/10 text-emerald-300" : "bg-violet-400/10 text-violet-300"}`}>{done ? <FiCheckCircle /> : index + 1}</div><div className="min-w-0 flex-1"><h3 className="font-bold">{course.title}</h3><p className="mt-1 text-sm text-slate-400">{course.description || course.objectives?.join(" · ")}</p><div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500"><span>{course.level}</span><span>· {course.estimatedHours} hours</span><span>· {course.modules?.length || 0} modules</span></div></div><Button size="sm" onClick={() => startPathCourse(course)} disabled={busy === "path-course" || busy.startsWith("enroll-")}>{busy === "path-course" ? "Creating…" : done ? "Review course" : "Start course"}<FiArrowRight /></Button></div><div className="mt-3 flex flex-wrap gap-2">{(course.prerequisites || []).map((item) => <span key={item} className="rounded-full border border-slate-700 px-2 py-1 text-[10px] text-slate-400">Prerequisite: {item}</span>)}{(course.modules || []).map((module) => <span key={module.title} className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-400">{module.title}</span>)}</div></article>
      })}</div>
    </div>
  )

  if (selected?.type === "course") return (
    <div className="space-y-5 text-slate-100">
      <button type="button" onClick={() => { setSelected(null); setActiveLesson(null); setAssessment(null) }} className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><FiArrowLeft /> All learning</button>
      <section className={`${card} p-5 sm:p-7`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-widest text-violet-300">{selected.data.level} course · {selected.data.estimatedHours} hours</p><h2 className="mt-2 text-2xl font-black">{selected.data.title}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{selected.data.description}</p><div className="mt-4 flex flex-wrap gap-2">{selected.data.prerequisites?.map((item) => <span key={item} className="rounded-full border border-slate-700 px-3 py-1 text-[11px] text-slate-400">Prerequisite: {item}</span>)}{selected.data.objectives?.slice(0, 4).map((item) => <span key={item} className="rounded-full bg-slate-800 px-3 py-1 text-[11px] text-slate-300">{item}</span>)}</div></div><div className="flex shrink-0 flex-wrap gap-2">{selected.progress.enrollmentStatus !== "enrolled" ? <Button onClick={enrollGenerated} disabled={busy === "enroll"}>{busy === "enroll" ? "Saving…" : "Enroll in course"}<FiCheck /></Button> : <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => navigate(`/practice?skill=${encodeURIComponent(selected.data.skill)}&difficulty=adaptive`)}><FiZap /> Adaptive practice</Button>}{selected.progress.enrollmentStatus === "enrolled" && <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => startAssessment("course")}><FiTarget /> Course assessment</Button>}</div></div>
        <div className="mt-5 flex items-center justify-between gap-3 text-xs text-slate-400"><span>{completedIds.length} lessons completed</span><span>{currentProgress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${currentProgress}%` }} /></div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div>}{notice && <div role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

      {assessment && <section className={`${card} p-5`}><div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold">{assessment.scope[0].toUpperCase() + assessment.scope.slice(1)} assessment</h3><button type="button" onClick={() => setAssessment(null)} className="text-xs text-slate-400 hover:text-white">Close</button></div><div className="space-y-5">{assessment.questions.map((question, index) => { const result = assessmentResult?.evaluation?.results?.[index]; return <fieldset key={`${question.id}-${index}`}><legend className="mb-2 text-sm font-semibold">{index + 1}. {question.question}</legend><div className="space-y-2">{question.options.map((option) => <label key={option} className={`flex cursor-pointer gap-2 rounded-lg border px-3 py-2 text-sm ${assessmentAnswers[index] === option ? "border-violet-400/50 bg-violet-400/10" : "border-slate-800 text-slate-300"}`}><input type="radio" name={`assessment-${index}`} checked={assessmentAnswers[index] === option} onChange={() => setAssessmentAnswers((previous) => ({ ...previous, [index]: option }))} disabled={Boolean(assessmentResult)} className="mt-1 accent-violet-400" /><span>{option}</span></label>)}</div>{result && <p className={`mt-2 text-xs ${result.correct ? "text-emerald-300" : "text-amber-200"}`}>{result.correct ? "Correct. " : `Correct answer: ${result.correctAnswer}. `}{result.explanation}</p>}</fieldset> })}</div>{assessmentResult ? <p className="mt-4 text-sm font-bold text-violet-200">Score {assessmentResult.evaluation.score}% · {assessmentResult.evaluation.correct}/{assessmentResult.evaluation.total} correct</p> : <Button size="sm" className="mt-5" disabled={busy === "assessment"} onClick={submitAssessment}>{busy === "assessment" ? "Saving…" : "Submit assessment"}<FiCheck /></Button>}</section>}

      {activeLesson && <section className={`${card} p-5 sm:p-7`}><p className="text-xs font-bold uppercase tracking-widest text-violet-300">{activeLesson.module.title}</p><h3 className="mt-2 text-xl font-bold">{activeLesson.lesson.title}</h3><div className="mt-5"><Markdown>{activeLesson.lesson.explanation}</Markdown></div>{activeLesson.lesson.examples?.length > 0 && <div className="mt-5 grid gap-3 sm:grid-cols-2">{activeLesson.lesson.examples.map((example, index) => <article key={`${example.title}-${index}`} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"><h4 className="text-sm font-bold text-slate-200">{example.title}</h4><p className="mt-2 text-sm leading-6 text-slate-400">{example.explanation}</p></article>)}</div>}{activeLesson.lesson.codeExample?.code && <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4"><div className="mb-2 flex items-center gap-2 text-xs font-bold text-violet-200"><FiCode />{activeLesson.lesson.codeExample.title}</div><pre className="overflow-x-auto text-xs leading-6 text-slate-200"><code>{activeLesson.lesson.codeExample.code}</code></pre>{activeLesson.lesson.codeExample.explanation && <p className="mt-3 text-xs text-slate-400">{activeLesson.lesson.codeExample.explanation}</p>}</div>}{activeLesson.lesson.keyTakeaways?.length > 0 && <div className="mt-5 rounded-xl bg-violet-400/5 p-4"><h4 className="mb-2 text-sm font-bold">Key takeaways</h4><ul className="space-y-1 text-sm text-slate-300">{activeLesson.lesson.keyTakeaways.map((item) => <li key={item} className="flex gap-2"><FiCheck className="mt-1 shrink-0 text-emerald-300" />{item}</li>)}</ul></div>}{activeLesson.lesson.exercise && <div className="mt-5 rounded-xl border border-sky-400/20 bg-sky-400/5 p-4"><h4 className="text-sm font-bold text-sky-200">Try it</h4><p className="mt-2 text-sm text-slate-300">{activeLesson.lesson.exercise}</p></div>}
        {activeLesson.lesson.knowledgeCheck?.length > 0 ? <div className="mt-6 space-y-5 border-t border-slate-800 pt-5"><h4 className="font-bold">Lesson knowledge check</h4>{activeLesson.lesson.knowledgeCheck.map((question, index) => <fieldset key={`${question.id}-${index}`}><legend className="mb-2 text-sm font-semibold">{question.question}</legend><div className="space-y-2">{question.options.map((option) => <label key={option} className={`flex cursor-pointer gap-2 rounded-lg border px-3 py-2 text-sm ${lessonAnswers[index] === option ? "border-violet-400/50 bg-violet-400/10" : "border-slate-800 text-slate-300"}`}><input type="radio" name={`lesson-${index}`} checked={lessonAnswers[index] === option} onChange={() => setLessonAnswers((previous) => ({ ...previous, [index]: option }))} className="mt-1 accent-violet-400" /><span>{option}</span></label>)}</div></fieldset>)}</div> : <label className="mt-6 block border-t border-slate-800 pt-5 text-xs font-semibold text-slate-300">What did you learn or apply? Write a short reflection to complete this lesson.<textarea value={reflection} onChange={(event) => setReflection(event.target.value)} minLength={20} rows={3} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-violet-400" /></label>}
        {completionResult?.evaluation && <p className={`mt-4 text-sm ${completionResult.completed ? "text-emerald-300" : "text-amber-200"}`}>{completionResult.message || `Knowledge check score: ${completionResult.evaluation.score}%`}</p>}{completionResult?.completed && <p role="status" className="mt-3 text-sm font-semibold text-emerald-300">Lesson complete. Progress has been saved.</p>}
        <div className="mt-5 flex flex-wrap gap-2"><Button onClick={completeLesson} disabled={busy === "complete-lesson" || completedIds.includes(activeLesson.lesson.id)}>{busy === "complete-lesson" ? "Saving…" : completedIds.includes(activeLesson.lesson.id) ? "Lesson completed" : "Complete lesson"}<FiCheck /></Button><Button variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => onAskTutor?.({ courseSessionId: selected.sessionId, moduleId: activeLesson.module.id, lessonId: activeLesson.lesson.id, courseTitle: selected.data.title, moduleTitle: activeLesson.module.title, lessonTitle: activeLesson.lesson.title, level: selected.data.level })}><FiMessageCircle /> Ask tutor about this lesson</Button><Button variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => navigate(`/practice?skill=${encodeURIComponent(activeLesson.lesson.title)}&difficulty=adaptive`)}><FiZap /> Practice this topic</Button></div>
      </section>}

      {!activeLesson && !assessment && <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.75fr)]"><div className="space-y-4">{selected.data.modules.map((module, moduleIndex) => { const moduleDone = selected.progress.completedModuleIds?.includes(module.id); return <section key={module.id} className={`${card} p-4 sm:p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Module {moduleIndex + 1} {moduleDone ? "· complete" : ""}</p><h3 className="mt-1 font-bold">{module.title}</h3>{module.objective && <p className="mt-1 text-xs text-slate-500">{module.objective}</p>}</div>{selected.progress.enrollmentStatus === "enrolled" && <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => startAssessment("module", module.id)}><FiTarget /> Module check</Button>}</div><div className="mt-4 space-y-2">{module.lessons.map((lesson, lessonIndex) => { const done = completedIds.includes(lesson.id); return <button key={lesson.id} type="button" onClick={() => openLesson(module, lesson)} className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-left transition hover:border-violet-400/30 hover:bg-slate-950"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs ${done ? "bg-emerald-400/10 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>{done ? <FiCheck /> : `${moduleIndex + 1}.${lessonIndex + 1}`}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{lesson.title}</span><FiPlay className="shrink-0 text-slate-500" /></button> })}</div></section> })}</div>
        <aside className="space-y-4"><section className={`${card} p-5`}><h3 className="font-bold">Course progress</h3><div className="mt-3 flex items-center justify-between text-xs text-slate-400"><span>{completedIds.length} / {selected.data.modules.reduce((sum, module) => sum + module.lessons.length, 0)} lessons</span><span>{currentProgress}%</span></div><div className="mt-2 h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full bg-violet-500" style={{ width: `${currentProgress}%` }} /></div>{selected.progress.assessmentPassed && <p className="mt-3 text-xs text-emerald-300">Final assessment passed</p>}</section><section className={`${card} p-5`}><h3 className="font-bold">Learning resources</h3>{selected.data.resources?.length ? <div className="mt-3 space-y-2">{selected.data.resources.map((resource) => <a key={`${resource.provider}-${resource.title}`} href={resource.url} target="_blank" rel="noreferrer" className="block rounded-lg border border-slate-800 p-3 hover:border-sky-400/30"><span className="block text-sm font-semibold text-sky-200">{resource.title}</span><span className="mt-1 block text-[11px] text-slate-500">{resource.provider} · verified catalog resource</span></a>)}</div> : <p className="mt-2 text-sm text-slate-500">No verified catalog resources are mapped to this topic yet.</p>}</section><section className={`${card} p-5`}><h3 className="font-bold">Next useful step</h3><p className="mt-2 text-sm leading-6 text-slate-400">Ask the tutor about a concept or use adaptive practice to review weak areas from prior attempts.</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => onAskTutor?.({ courseSessionId: selected.sessionId, courseTitle: selected.data.title, level: selected.data.level })}><FiMessageCircle /> Ask tutor</Button><Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => navigate(`/practice?skill=${encodeURIComponent(selected.data.skill)}&difficulty=adaptive`)}><FiZap /> Practice</Button></div></section></aside></div>}
    </div>
  )

  const enrolled = items.filter((item) => item.progress?.enrollmentStatus === "enrolled")
  const generated = items.filter((item) => item.progress?.enrollmentStatus !== "enrolled")
  return <div className="space-y-6 text-slate-100">
    <section className={`${card} overflow-hidden p-5 sm:p-7`}><div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] lg:items-center"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-300"><FiCompass /> Structured learning</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">Build a learning plan that moves in order</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Generate personalized paths and complete courses step by step, or enroll in CareerForge's existing curricula. Progress is saved to your account.</p></div><form onSubmit={runGenerate} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4"><div className="flex gap-2">{["course", "path"].map((type) => <button key={type} type="button" onClick={() => setGenerationType(type)} className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold capitalize ${generationType === type ? "bg-violet-600 text-white" : "bg-slate-900 text-slate-400 hover:text-white"}`}>Generate {type}</button>)}</div><input value={generationType === "course" ? topic : goal} onChange={(event) => generationType === "course" ? setTopic(event.target.value) : setGoal(event.target.value)} maxLength={180} placeholder={generationType === "course" ? "Course topic (any subject)" : "Career goal or skill-gap focus"} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-400" /><label className="block text-[11px] font-semibold text-slate-400">Difficulty<select value={level} onChange={(event) => setLevel(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100">{LEVELS.map((item) => <option key={item}>{item}</option>)}</select></label><Button type="submit" disabled={busy.startsWith("generate") || !(generationType === "course" ? topic.trim() : goal.trim())} className="w-full bg-violet-600 text-white hover:bg-violet-500">{busy === "generate-course" ? "Generating course…" : busy === "generate-path" ? "Generating path…" : generationType === "course" ? "Generate course" : "Generate learning path"}<FiZap /></Button></form></div></section>
    {error && <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div>}{notice && <div role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}
    <section><div className="mb-3 flex items-center gap-2"><FiBookOpen className="text-violet-300" /><h3 className="text-lg font-bold">Continue learning</h3></div>{items.length === 0 ? <div className={`${card} p-5 text-sm text-slate-500`}>Your enrolled courses and generated paths will appear here. Start by generating a course or path above.</div> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[...enrolled, ...generated].slice(0, 9).map((item) => <button type="button" key={item.sessionId} onClick={() => openItem(item)} className={`${card} p-4 text-left transition hover:border-violet-400/30`}><div className="flex items-center justify-between gap-3"><span className="rounded-lg bg-violet-400/10 px-2 py-1 text-[10px] font-bold uppercase text-violet-200">{item.type === "path" ? "Learning path" : "Course"}</span><span className="text-xs text-slate-500">{item.progress?.enrollmentStatus === "enrolled" ? `${item.progress?.progress || 0}%` : "Not enrolled"}</span></div><h4 className="mt-3 line-clamp-2 font-bold">{item.title}</h4><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.data?.description}</p><div className="mt-4 flex items-center gap-2 text-xs font-semibold text-violet-200">Continue <FiArrowRight /></div></button>)}</div>}</section>
    <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><FiLayers className="text-violet-300" /><h3 className="text-lg font-bold">Discover existing courses</h3></div><input value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Filter courses" aria-label="Filter courses" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-violet-400 sm:w-64" /></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filteredCourses.map((course) => { const existing = items.find((item) => item.type === "course" && item.catalogId === course.id); return <article key={course.id} className={`${card} flex flex-col p-4`}><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{course.category || course.skill}</span><span className="flex items-center gap-1 text-[10px] text-slate-500"><FiClock /> {course.estimatedHours || 8}h</span></div><h4 className="mt-2 font-bold">{course.title}</h4><p className="mt-1 line-clamp-3 flex-1 text-xs leading-5 text-slate-400">{course.description}</p><div className="mt-4 flex items-center justify-between gap-2"><span className="text-[10px] text-slate-500">{course.modules?.length || 0} modules</span>{existing ? <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => openItem(existing)}>Open</Button> : <Button size="sm" onClick={() => enrollCatalog(course)} disabled={Boolean(busy)}>{busy === `enroll-${course.id}` ? "Saving…" : "Enroll"}<FiPlus /></Button>}</div></article> })}</div></section>
    <section><div className="mb-3 flex items-center gap-2"><FiTarget className="text-violet-300" /><h3 className="text-lg font-bold">Learning paths</h3></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{catalogPaths.map((path) => { const existing = items.find((item) => item.type === "path" && item.catalogId === path.id); return <article key={path.id} className={`${card} p-4`}><h4 className="font-bold">{path.title}</h4><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">{path.description}</p><p className="mt-3 text-[11px] text-slate-500">{path.courseCount} courses · {path.lessonCount} lessons</p><div className="mt-4 flex flex-wrap gap-2">{path.courses.slice(0, 3).map((course) => <span key={course.id} className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-400">{course.title}</span>)}</div><div className="mt-4">{existing ? <Button size="sm" variant="outline" className="border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800 hover:text-white" onClick={() => openItem(existing)}>Continue path <FiArrowRight /></Button> : <Button size="sm" onClick={() => enrollPath(path)} disabled={Boolean(busy)}>{busy === `path-${path.id}` ? "Saving…" : "Enroll in path"}<FiPlus /></Button>}</div></article> })}</div></section>
  </div>
}
