/**
 * CareerForge AI — React Complete Course Curriculum
 *
 * Comprehensive Modern React curriculum from Beginner to Advanced.
 * 100% original content.
 */

export const REACT_COURSE = {
  "id": "react",
  "slug": "react",
  "aliases": [
    "react",
    "course-react"
  ],
  "title": "React Complete Course",
  "tagline": "Master modern declarative React architecture, hooks in-depth, concurrent rendering, and real-world frontend engineering.",
  "skill": "React",
  "category": "WEB",
  "level": "Beginner \u2192 Advanced",
  "estimatedHours": 40,
  "description": "A complete, structured curriculum covering component hierarchies, virtual DOM reconciliation, modern hooks (useState, useEffect, useMemo, useCallback, useRef, custom hooks), state management, routing, and performance optimization.",
  "overview": {
    "whatYouWillLearn": [
      "Declarative UI principles and Virtual DOM reconciliation mechanics",
      "Component design patterns: container vs presentational, props contracts, and composition",
      "State management: immutability, useState, and functional updates",
      "Controlled forms, SyntheticEvents, and single source of truth inputs",
      "Side effects & lifecycle: useEffect, cleanup functions, and avoiding infinite loops",
      "Context API: eliminating prop drilling and global state architecture",
      "Advanced hooks & performance: useMemo, useCallback, useRef, and React.memo",
      "Custom hooks architecture: packaging reusable data fetching and browser listeners",
      "Production routing with React Router v6, nested routes, and error boundaries",
      "Real-world capstone project: Real-Time Kanban Task Board"
    ],
    "prerequisites": "Solid understanding of modern JavaScript (ES6+, destructuring, async/await, closures).",
    "difficulty": "Beginner to Advanced",
    "estimatedWeeks": 6,
    "totalTopics": 14,
    "totalProjects": 2,
    "hasAssessment": true
  },
  "modules": [
    {
      "id": "react-mod-core",
      "number": 1,
      "level": "Beginner",
      "title": "React Core & Component Architecture",
      "description": "Declarative UI paradigm, JSX compilation, functional components, props contracts, and conditional rendering.",
      "lessons": [
        {
          "id": "react-intro-jsx",
          "title": "React Introduction, JSX & Declarative UI",
          "slug": "react-intro-jsx",
          "aliases": [
            "declarative-ui",
            "jsx",
            "jsx-virtual-dom",
            "react-intro-jsx",
            "react-jsx-vdom",
            "virtual-dom"
          ],
          "keywords": [
            "React",
            "JSX",
            "Virtual DOM",
            "declarative",
            "Babel",
            "createElement",
            "components"
          ],
          "courseId": "react",
          "moduleId": "react-mod-core",
          "moduleTitle": "React Core & Component Architecture",
          "level": "Beginner",
          "order": 1,
          "duration": "14 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "HTML & Modern JavaScript (ES6+)"
          ],
          "objectives": [
            "Understand declarative UI versus imperative DOM manipulation",
            "Learn how JSX syntax transfiles to React.createElement JavaScript calls",
            "Understand Virtual DOM diffing and reconciliation fundamentals",
            "Write valid JSX expressions, fragments, and attribute bindings"
          ],
          "explanation": "React is an open-source JavaScript library developed by Meta for building user interfaces based on composable components. In traditional imperative JavaScript, you query the DOM and manually mutate elements step-by-step (e.g. document.createElement, appendChild). In React, you declare what the UI should look like for a given state, and React handles the low-level DOM updates automatically. JSX (JavaScript XML) is a syntax extension that looks like HTML but executes with full JavaScript power; compilers like Babel transform JSX into standard React.createElement() method calls.",
          "intuition": "Think of imperative DOM programming like steering a manual transmission car: you must clutch, shift, and accelerate manually for every turn. Declarative React is like setting a GPS destination: you tell the system where you want to be (the desired UI state), and the engine navigates there automatically.",
          "syntax": "// JSX syntax inside a functional component\nfunction WelcomeCard({ name, role }) {\n  return (\n    <div className=\"user-card\">\n      <h1>Hello, {name}!</h1>\n      <p>Role: {role.toUpperCase()}</p>\n    </div>\n  );\n}",
          "codeExample": {
            "title": "Creating a Dynamic JSX Component with Interpolation",
            "code": "import React from 'react';\n\nexport function UserProfileHeader() {\n  const user = {\n    username: 'alex_developer',\n    reputation: 1450,\n    isVerified: true,\n    badge: 'Pro Contributor'\n  };\n\n  return (\n    <header className=\"profile-header p-6 bg-slate-900 text-white rounded-xl\">\n      <div className=\"flex items-center gap-3\">\n        <h1 className=\"text-2xl font-bold\">@{user.username}</h1>\n        {user.isVerified && (\n          <span className=\"px-2 py-0.5 text-xs bg-emerald-500/20 text-emerald-400 rounded-full font-semibold\">\n            Verified\n          </span>\n        )}\n      </div>\n      <p className=\"text-slate-400 mt-2\">\n        Reputation: <strong className=\"text-indigo-400\">{user.reputation.toLocaleString()}</strong> \u00b7 Tier: {user.badge}\n      </p>\n    </header>\n  );\n}",
            "explanation": "Demonstrates JSX attribute mapping (className instead of class), curly-brace JavaScript interpolation, and inline conditional rendering with &&."
          },
          "output": "HTML Rendering Output:\n<header class=\"profile-header p-6 bg-slate-900 text-white rounded-xl\">\n  <div class=\"flex items-center gap-3\">\n    <h1 class=\"text-2xl font-bold\">@alex_developer</h1>\n    <span class=\"px-2 py-0.5 text-xs bg-emerald-500/20 text-emerald-400 rounded-full font-semibold\">Verified</span>\n  </div>\n  <p class=\"text-slate-400 mt-2\">\n    Reputation: <strong class=\"text-indigo-400\">1,450</strong> \u00b7 Tier: Pro Contributor\n  </p>\n</header>",
          "howItWorks": [
            "Babel or Vite transfiles JSX into React.createElement('header', { className: '...' }, ...).",
            "The component function executes and returns a lightweight JavaScript object tree called the Virtual DOM.",
            "React compares this new Virtual DOM against the previous snapshot (reconciliation diffing algorithm).",
            "React batches necessary DOM changes and writes only the modified elements to the real browser DOM.",
            "Browser repaints the updated nodes with minimal layout thrashing."
          ],
          "practicalUse": "Building responsive web application interfaces, dashboards, component design systems, and mobile apps via React Native.",
          "commonMistakes": [
            "Using HTML `class` instead of JSX `className`. `class` is a reserved keyword in JavaScript; JSX requires `className`.",
            "Returning multiple adjacent root elements without wrapping them in a single parent tag or React Fragment (`<> ... </>`)."
          ],
          "bestPractices": [
            "Use React Fragments (`<React.Fragment>` or `<> ... </>`) to avoid unnecessary wrapper div elements in the DOM tree.",
            "Keep component rendering functions pure: they should compute JSX based strictly on props and state without causing side effects."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the Virtual DOM and does it make React faster than vanilla JS?' Explain that the Virtual DOM is an in-memory abstraction of the real DOM. While raw handcrafted DOM mutations can be faster in theory, React's Virtual DOM provides predictable high performance at scale by batching changes and minimizing expensive browser reflows.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React JSX",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "Why must you use 'className' instead of 'class' when writing JSX?",
              "options": [
                "Because 'class' is a reserved keyword in JavaScript for defining ES6 classes",
                "Because HTML5 deprecated the 'class' attribute",
                "Because React only supports CSS-in-JS style objects",
                "Because the browser DOM parser does not recognize 'class'"
              ],
              "answer": "Because 'class' is a reserved keyword in JavaScript for defining ES6 classes",
              "explanation": "Since JSX is compiled to pure JavaScript, reserved keywords like 'class' and 'for' are replaced with 'className' and 'htmlFor'."
            }
          ],
          "relatedTopics": [
            "React Components & Props Passing",
            "React State Management with useState & Immutability"
          ]
        },
        {
          "id": "react-components-props",
          "title": "React Components & Props Passing",
          "slug": "react-components-props",
          "aliases": [
            "react-components-props",
            "components",
            "props",
            "props-destructuring"
          ],
          "keywords": [
            "components",
            "props",
            "unidirectional",
            "children",
            "destructuring",
            "composition"
          ],
          "courseId": "react",
          "moduleId": "react-mod-core",
          "moduleTitle": "React Core & Component Architecture",
          "level": "Beginner",
          "order": 2,
          "duration": "16 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "React Introduction, JSX & Declarative UI"
          ],
          "objectives": [
            "Create reusable functional components with parameter destructuring",
            "Pass read-only data from parent to child via props (unidirectional data flow)",
            "Provide default prop values and validate prop contracts",
            "Compose nested layouts using the special `children` prop"
          ],
          "explanation": "Components are the self-contained building blocks of a React application. A functional component is simply a JavaScript function that accepts an input object called `props` (properties) and returns JSX. Props follow unidirectional (top-down) data flow: parent components pass data down to children. Props are strictly read-only (immutable); a child component must never mutate its incoming props. The special `props.children` allows components to act as layout wrappers (containers) that render arbitrary child content passed between opening and closing tags.",
          "intuition": "Think of a component as a customizable rubber stamp. The stamp's design is the component definition, while the ink color and text you provide are the props. Every time you stamp the page with different props, you get a clean, customized instance.",
          "syntax": "// Component accepting destructured props with default values\nfunction MetricBadge({ label, value, trend = 'neutral', children }) {\n  return (\n    <div className={`badge badge-${trend}`}>\n      <span className=\"label\">{label}</span>\n      <span className=\"value\">{value}</span>\n      {children}\n    </div>\n  );\n}",
          "codeExample": {
            "title": "Reusable Metric Card with Props & Container Composition",
            "code": "import React from 'react';\n\n// Reusable Card container using props.children\nexport function CardContainer({ title, subtitle, children }) {\n  return (\n    <section className=\"rounded-2xl border border-slate-200 bg-white p-6 shadow-sm\">\n      <header className=\"mb-4 border-b border-slate-100 pb-3\">\n        <h2 className=\"text-lg font-bold text-slate-800\">{title}</h2>\n        {subtitle && <p className=\"text-xs text-slate-500\">{subtitle}</p>}\n      </header>\n      <div className=\"card-body\">{children}</div>\n    </section>\n  );\n}\n\n// Child component consuming explicit props\nexport function MetricRow({ label, count, status = 'active' }) {\n  const statusColors = {\n    active: 'text-emerald-600 bg-emerald-50',\n    pending: 'text-amber-600 bg-amber-50',\n    failed: 'text-rose-600 bg-rose-50'\n  };\n\n  return (\n    <div className=\"flex items-center justify-between py-2 border-b border-slate-50 last:border-0\">\n      <span className=\"text-sm text-slate-600\">{label}</span>\n      <span className={`px-2 py-0.5 text-xs font-bold rounded-md ${statusColors[status]}`}>\n        {count}\n      </span>\n    </div>\n  );\n}",
            "explanation": "Illustrates the container pattern using children and custom child components with typed prop defaults."
          },
          "output": "HTML Rendering Output:\n<section class=\"rounded-2xl border border-slate-200 bg-white p-6 shadow-sm\">\n  <header class=\"mb-4 border-b border-slate-100 pb-3\">\n    <h2 class=\"text-lg font-bold text-slate-800\">System Health</h2>\n    <p class=\"text-xs text-slate-500\">Live server metrics</p>\n  </header>\n  <div class=\"card-body\">\n    <div class=\"flex items-center justify-between py-2 border-b border-slate-50\">\n      <span class=\"text-sm text-slate-600\">Active Nodes</span>\n      <span class=\"px-2 py-0.5 text-xs font-bold rounded-md text-emerald-600 bg-emerald-50\">16</span>\n    </div>\n  </div>\n</section>",
          "howItWorks": [
            "When `<MetricRow label=\"Active Nodes\" count={16} />` is compiled, React passes `{ label: 'Active Nodes', count: 16 }` as the first argument to `MetricRow`.",
            "Parameter destructuring unpacks props directly in the function signature.",
            "React freezes the props object in development mode; any attempted reassignment (`props.count = 20`) throws an error.",
            "Parent rerenders re-execute child functions with updated props values."
          ],
          "practicalUse": "Design systems (Buttons, Modals, Cards), data grids, navigation bars, and reusable form controls.",
          "commonMistakes": [
            "Mutating props directly inside a child component (`props.items.push(newItem)`), causing unpredictable UI bugs and breaking React's change detection.",
            "Over-destructuring deeply nested objects without fallback defaults, leading to `Cannot read properties of undefined` runtime crashes."
          ],
          "bestPractices": [
            "Treat all props as strictly immutable contracts.",
            "Favor component composition using `children` over 'prop drilling' configuration objects through multiple levels."
          ],
          "interviewTips": "Interviewers frequently ask: 'What are pure components and why must props be immutable?' Pure components return identical JSX when given identical props and state, allowing memoization optimizations (`React.memo`). Mutating props destroys reference equality checks.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Props",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "Can a child component modify a prop passed to it by its parent component?",
              "options": [
                "No, props are strictly read-only and immutable in React",
                "Yes, by using the this.props assignment operator",
                "Yes, but only if the prop is a string or number",
                "Yes, if the parent defines the prop with the mutable keyword"
              ],
              "answer": "No, props are strictly read-only and immutable in React",
              "explanation": "React enforces unidirectional data flow: props are strictly read-only inputs that a component must never modify."
            }
          ],
          "relatedTopics": [
            "React Introduction, JSX & Declarative UI",
            "React State Management with useState & Immutability"
          ]
        },
        {
          "id": "react-state-usestate",
          "title": "React State Management with useState & Immutability",
          "slug": "react-state-usestate",
          "aliases": [
            "hooks-lifecycle-deep-dive",
            "immutability",
            "react-hooks",
            "react-state-usestate",
            "state",
            "useState"
          ],
          "keywords": [
            "useState",
            "state",
            "hooks",
            "immutability",
            "setter",
            "functional-update",
            "rerender"
          ],
          "courseId": "react",
          "moduleId": "react-mod-core",
          "moduleTitle": "React Core & Component Architecture",
          "level": "Beginner",
          "order": 3,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "React Components & Props Passing"
          ],
          "objectives": [
            "Understand component state as private, persistent memory across renders",
            "Declare state variables using the `useState` hook",
            "Understand why state setters trigger asynchronous batch rerenders",
            "Safely update state based on previous state using updater functions (`setCount(prev => prev + 1)`)",
            "Enforce immutable updates on objects and arrays using the spread operator (`...`)"
          ],
          "explanation": "While props are external inputs passed into a component, state is a component's private internal memory that persists across renders. The `useState` hook is a built-in React function that declares a state variable and returns an array with two elements: `[currentValue, setterFunction]`. Calling the setter function schedules a re-render of the component with the new state. In React, state must ALWAYS be treated as immutable: you never mutate existing state variables directly; instead, you pass a brand-new object or array copy created with spread syntax or array methods like `.map()` and `.filter()`. If your next state depends on the previous state, always use the functional updater form `setCount(prev => prev + 1)` to prevent stale closure bugs.",
          "intuition": "Think of state like the current score in a basketball game. When a team scores, you don't paint over the old scoreboard hardware; the digital controller receives a state update, triggers a display refresh, and displays the new score.",
          "syntax": "// Declaring primitive, object, and array state\nconst [count, setCount] = useState(0);\nconst [user, setUser] = useState({ name: 'Alex', role: 'Dev' });\nconst [items, setItems] = useState([]);\n\n// Functional state update\nsetCount(prevCount => prevCount + 1);\n\n// Immutable object update\nsetUser(prevUser => ({ ...prevUser, role: 'Lead Dev' }));",
          "codeExample": {
            "title": "Interactive Task Manager with useState and Immutable Updates",
            "code": "import React, { useState } from 'react';\n\nexport function TaskCounter() {\n  const [tasks, setTasks] = useState([\n    { id: 1, title: 'Learn React Core', completed: true },\n    { id: 2, title: 'Master useState & Immutability', completed: false }\n  ]);\n  const [inputVal, setInputVal] = useState('');\n\n  const handleAddTask = () => {\n    if (!inputVal.trim()) return;\n    const newTask = {\n      id: Date.now(),\n      title: inputVal.trim(),\n      completed: false\n    };\n    // Immutable array update via spread\n    setTasks(prevTasks => [...prevTasks, newTask]);\n    setInputVal('');\n  };\n\n  const toggleTask = (id) => {\n    // Immutable update via map\n    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));\n  };\n\n  return (\n    <div className=\"p-6 max-w-md mx-auto bg-white rounded-xl shadow-md space-y-4\">\n      <h2 className=\"text-xl font-bold text-slate-800\">Task Manager ({tasks.length})</h2>\n      <div className=\"flex gap-2\">\n        <input \n          value={inputVal} \n          onChange={e => setInputVal(e.target.value)} \n          placeholder=\"New task...\"\n          className=\"flex-1 px-3 py-2 border rounded-lg text-sm\"\n        />\n        <button onClick={handleAddTask} className=\"px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold\">\n          Add\n        </button>\n      </div>\n      <ul className=\"space-y-2\">\n        {tasks.map(task => (\n          <li key={task.id} onClick={() => toggleTask(task.id)} className=\"cursor-pointer flex items-center gap-2 p-2 rounded hover:bg-slate-50\">\n            <span className={task.completed ? 'line-through text-slate-400' : 'text-slate-700'}>\n              {task.title}\n            </span>\n          </li>\n        ))}\n      </ul>\n    </div>\n  );\n}",
            "explanation": "Demonstrates primitive state, controlled input binding, immutable array appending with spread, and immutable item toggling with map."
          },
          "output": "Component Render:\nTask Manager (2)\n[Input: New task...] [Add Button]\n- [Strikethrough] Learn React Core\n- Master useState & Immutability\n\nAfter clicking Add:\nTask Manager (3)\n- [Strikethrough] Learn React Core\n- Master useState & Immutability\n- Master useEffect Hook",
          "howItWorks": [
            "`useState(initialValue)` executes on the initial render and registers the state slot in React's Fiber node.",
            "Calling `setTasks(updatedArray)` marks the component Fiber node as dirty and schedules a rerender in the scheduler queue.",
            "On subsequent renders, `useState` ignores the initialValue argument and returns the updated state.",
            "React compares the new return JSX against the previous virtual DOM snapshot and commits changes to the real DOM.",
            "Automatic batching bundles multiple state setters in event handlers into a single unified render pass."
          ],
          "practicalUse": "Managing user form inputs, open/closed modal toggles, shopping cart items, filter selections, and pagination cursors.",
          "commonMistakes": [
            "Directly mutating state: `tasks.push(newTask); setTasks(tasks);`. Because `tasks` is the exact same object reference, React's shallow equality check (`Object.is`) concludes nothing changed and skips rerendering!",
            "Assuming state updates are synchronous: reading `count` immediately after `setCount(count + 1)` still yields the old value because state updates take effect on the next render."
          ],
          "bestPractices": [
            "Always use functional state updates (`setCount(prev => prev + 1)`) whenever the next state calculation relies on the current state value.",
            "Keep state as minimal as possible; never store values that can be derived directly from existing props or state."
          ],
          "interviewTips": "Interviewers frequently ask: 'What happens if you call `setCount(count + 1)` three times in a row inside an onClick handler?' Because `count` refers to the snapshot value captured during the current render, all three calls evaluate to `setCount(0 + 1) = 1`. If you use `setCount(c => c + 1)` three times, React queues the updater functions and the result is 3!",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React useState",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "If count = 0, what is the value of count after executing: setCount(count + 1); setCount(count + 1); inside a standard click handler?",
              "options": [
                "1, because both calls read the same captured state snapshot value (0) during the render",
                "2, because React automatically chains state setters",
                "0, because the calls cancel each other out",
                "Throws an asynchronous race condition exception"
              ],
              "answer": "1, because both calls read the same captured state snapshot value (0) during the render",
              "explanation": "State is a snapshot per render. To increment twice, you must use updater functions: `setCount(prev => prev + 1)`."
            }
          ],
          "relatedTopics": [
            "React Components & Props Passing",
            "React Event Handling & Controlled Forms"
          ]
        },
        {
          "id": "react-events-forms",
          "title": "React Event Handling & Controlled Forms",
          "slug": "react-events-forms",
          "aliases": [
            "react-events-forms",
            "events",
            "forms",
            "controlled-components",
            "synthetic-event"
          ],
          "keywords": [
            "events",
            "SyntheticEvent",
            "onChange",
            "onSubmit",
            "controlled forms",
            "preventDefault"
          ],
          "courseId": "react",
          "moduleId": "react-mod-core",
          "moduleTitle": "React Core & Component Architecture",
          "level": "Beginner",
          "order": 4,
          "duration": "16 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "React State Management with useState & Immutability"
          ],
          "objectives": [
            "Handle browser events using React camelCase event listeners (`onClick`, `onChange`, `onSubmit`)",
            "Understand React's cross-browser SyntheticEvent wrapper",
            "Implement the Controlled Component pattern for single-source-of-truth form inputs",
            "Manage multi-input forms using a single consolidated state object"
          ],
          "explanation": "In React, event handlers are specified as camelCase JSX attributes (such as `onClick` instead of lowercase `onclick`) and passed a JavaScript function reference rather than an inline string. React wraps native browser DOM events in a cross-browser abstraction called `SyntheticEvent`, ensuring consistent event behavior across all browsers. In a Controlled Component, form input elements (`<input>`, `<textarea>`, `<select>`) have their visual value bound directly to React state via the `value` prop, and update that state via the `onChange` event listener. This guarantees that React state remains the single source of truth for all user input.",
          "intuition": "In an uncontrolled form, the browser DOM holds the input text like a physical sticky note, and you only read it when the user clicks Submit. In a controlled form, React is a live stenographer: every keystroke instantly updates React's memory, giving you complete power to validate, format, or restrict characters in real time.",
          "syntax": "// Controlled input pattern\nfunction SearchInput() {\n  const [query, setQuery] = useState('');\n  \n  return (\n    <input \n      type=\"text\" \n      value={query} \n      onChange={(e) => setQuery(e.target.value)} \n      placeholder=\"Search topics...\"\n    />\n  );\n}",
          "codeExample": {
            "title": "Multi-Field Controlled Registration Form with Validation",
            "code": "import React, { useState } from 'react';\n\nexport function RegistrationForm() {\n  const [formData, setFormData] = useState({\n    fullName: '',\n    email: '',\n    track: 'frontend'\n  });\n  const [submitted, setSubmitted] = useState(false);\n\n  // Unified change handler using computed property names\n  const handleChange = (e) => {\n    const { name, value } = e.target;\n    setFormData(prev => ({ ...prev, [name]: value }));\n  };\n\n  const handleSubmit = (e) => {\n    e.preventDefault(); // Stop default browser full-page reload\n    if (!formData.fullName || !formData.email) {\n      alert('Please fill out all required fields.');\n      return;\n    }\n    setSubmitted(true);\n  };\n\n  return (\n    <form onSubmit={handleSubmit} className=\"p-6 max-w-md bg-white border border-slate-200 rounded-xl space-y-4\">\n      <h2 className=\"text-lg font-bold text-slate-800\">CareerForge Registration</h2>\n      <div>\n        <label className=\"block text-xs font-semibold text-slate-600 mb-1\">Full Name</label>\n        <input \n          name=\"fullName\" \n          value={formData.fullName} \n          onChange={handleChange} \n          className=\"w-full p-2 border rounded-lg text-sm\"\n        />\n      </div>\n      <div>\n        <label className=\"block text-xs font-semibold text-slate-600 mb-1\">Email Address</label>\n        <input \n          type=\"email\" \n          name=\"email\" \n          value={formData.email} \n          onChange={handleChange} \n          className=\"w-full p-2 border rounded-lg text-sm\"\n        />\n      </div>\n      <button type=\"submit\" className=\"w-full py-2 bg-indigo-600 text-white rounded-lg font-semibold text-sm\">\n        Create Account\n      </button>\n      {submitted && <p className=\"text-sm text-emerald-600 font-semibold\">Registered successfully!</p>}\n    </form>\n  );\n}",
            "explanation": "Illustrates computed property keys in handleChange, form submission prevention with preventDefault, and controlled input bindings."
          },
          "output": "Form Interactive State:\nFullName: \"Alex River\"\nEmail: \"alex@careerforge.io\"\nTrack: \"frontend\"\n\nSubmitting logs JSON payload without triggering browser navigation reload.",
          "howItWorks": [
            "When the user types a character, the browser fires an `input` event.",
            "React catches the event at the root container and wraps it in a `SyntheticEvent`.",
            "The `onChange` handler runs and executes `setFormData` with the latest `e.target.value`.",
            "React triggers a re-render; the `<input>` receives the new state value via its `value` prop.",
            "The DOM input element's visual display synchronizes with React's state."
          ],
          "practicalUse": "Login screens, checkout forms, live search filters, dynamic surveys, and masked input fields.",
          "commonMistakes": [
            "Forgetting `e.preventDefault()` on form submission, which causes the browser to execute a legacy HTTP POST and reload the entire web page.",
            "Passing an undefined value to a controlled input initially (`value={user.phone}` where phone is null/undefined), causing React to warn about switching from uncontrolled to controlled."
          ],
          "bestPractices": [
            "Always provide a fallback empty string (`value={formData.phone || ''}`) to prevent uncontrolled-to-controlled component warnings.",
            "Use computed property names (`[e.target.name]: e.target.value`) to manage multi-field forms with a single clean change handler."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the difference between controlled and uncontrolled components?' Controlled components have their state managed by React via `value` and `onChange`. Uncontrolled components store their state directly in the DOM and are accessed using `useRef`.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Forms",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What is the primary function of e.preventDefault() inside a React form's onSubmit handler?",
              "options": [
                "It stops the browser from performing a full page reload upon form submission",
                "It prevents React from re-rendering the component",
                "It resets all input fields to their initial empty values",
                "It encrypts the form payload before network transmission"
              ],
              "answer": "It stops the browser from performing a full page reload upon form submission",
              "explanation": "By default, browser forms reload the entire page upon submission. e.preventDefault() halts this behavior, allowing Single Page Application (SPA) handling."
            }
          ],
          "relatedTopics": [
            "React State Management with useState & Immutability",
            "React Conditional Rendering & Lists with Keys"
          ]
        },
        {
          "id": "react-rendering-keys",
          "title": "React Conditional Rendering & Lists with Keys",
          "slug": "react-rendering-keys",
          "aliases": [
            "react-rendering-keys",
            "conditional-rendering",
            "lists-keys",
            "diffing-keys"
          ],
          "keywords": [
            "keys",
            "map",
            "conditional rendering",
            "ternary",
            "reconciliation",
            "diffing",
            "lists"
          ],
          "courseId": "react",
          "moduleId": "react-mod-core",
          "moduleTitle": "React Core & Component Architecture",
          "level": "Beginner",
          "order": 5,
          "duration": "16 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "React Event Handling & Controlled Forms"
          ],
          "objectives": [
            "Render elements conditionally using ternary operators (`? :`), logical AND (`&&`), and early returns",
            "Transform arrays of data into JSX lists using JavaScript `.map()`",
            "Understand how React uses `key` props during reconciliation diffing",
            "Understand the severe performance and state mutation bugs caused by using array indices as keys"
          ],
          "explanation": "React components render UI dynamically based on state conditions. Common conditional rendering patterns include early returns (returning null or a loading spinner), the ternary operator (`condition ? <ComponentA /> : <ComponentB />`), and short-circuit evaluation (`isLoggedIn && <UserAvatar />`). When rendering collections of items, you use JavaScript's native `.map()` method to return an array of JSX elements. Every item in a rendered list MUST have a unique, stable `key` prop. React's reconciliation engine uses keys to identify which items have changed, been added, or been removed, preserving internal component state across list reorders.",
          "intuition": "Imagine a classroom of students wearing name tags. If students change seats, the teacher recognizes each student instantly by their name tag (stable key). If they wore seat numbers instead (array index) and swapped seats, the teacher would mistake student A for student B, giving them the wrong homework grades!",
          "syntax": "// Conditional rendering\n{isLoading ? <Spinner /> : <DataFeed />}\n\n// Rendering a dynamic list with unique keys\n<ul>\n  {items.map(item => (\n    <li key={item.id}>{item.name}</li>\n  ))}\n</ul>",
          "codeExample": {
            "title": "Dynamic Course Catalog with Filtering and Stable Keys",
            "code": "import React, { useState } from 'react';\n\nexport function CourseCatalog() {\n  const [filterLevel, setFilterLevel] = useState('All');\n  const courses = [\n    { id: 'c-py', title: 'Python Fundamentals', level: 'Beginner', duration: '12h' },\n    { id: 'c-js', title: 'Modern JavaScript ES6+', level: 'Beginner', duration: '15h' },\n    { id: 'c-react', title: 'React Architecture & Hooks', level: 'Intermediate', duration: '20h' },\n    { id: 'c-sql', title: 'Relational DBs & SQL', level: 'Intermediate', duration: '18h' }\n  ];\n\n  const filteredCourses = filterLevel === 'All' \n    ? courses \n    : courses.filter(c => c.level === filterLevel);\n\n  return (\n    <div className=\"p-6 max-w-xl mx-auto bg-white rounded-xl shadow-sm space-y-4\">\n      <div className=\"flex items-center justify-between\">\n        <h2 className=\"text-lg font-bold text-slate-800\">Available Courses</h2>\n        <select \n          value={filterLevel} \n          onChange={e => setFilterLevel(e.target.value)}\n          className=\"text-xs border rounded-lg px-2 py-1\"\n        >\n          <option value=\"All\">All Levels</option>\n          <option value=\"Beginner\">Beginner</option>\n          <option value=\"Intermediate\">Intermediate</option>\n        </select>\n      </div>\n      {filteredCourses.length === 0 ? (\n        <p className=\"text-sm text-slate-500 py-4 text-center\">No courses match the selected filter.</p>\n      ) : (\n        <div className=\"space-y-2\">\n          {filteredCourses.map(course => (\n            <article key={course.id} className=\"p-3 border border-slate-100 rounded-lg flex justify-between items-center\">\n              <div>\n                <h3 className=\"text-sm font-semibold text-slate-900\">{course.title}</h3>\n                <span className=\"text-xs text-indigo-600 font-medium\">{course.level}</span>\n              </div>\n              <span className=\"text-xs font-mono text-slate-400\">{course.duration}</span>\n            </article>\n          ))}\n        </div>\n      )}\n    </div>\n  );\n}",
            "explanation": "Combines select filtering, ternary conditional display, and list mapping using unique stable IDs (course.id) as keys."
          },
          "output": "HTML Rendering Output:\n<div class=\"space-y-2\">\n  <article class=\"p-3 border border-slate-100 rounded-lg flex justify-between items-center\">\n    <div>\n      <h3 class=\"text-sm font-semibold text-slate-900\">Python Fundamentals</h3>\n      <span class=\"text-xs text-indigo-600 font-medium\">Beginner</span>\n    </div>\n    <span class=\"text-xs font-mono text-slate-400\">12h</span>\n  </article>\n  ...\n</div>",
          "howItWorks": [
            "JavaScript `.map()` returns an array of React element objects.",
            "React examines the `key` attribute of each child during the reconciliation pass.",
            "When items are inserted, deleted, or sorted, React matches keys between old and new trees.",
            "Matching keys allow React to reuse existing DOM nodes and preserve internal component state.",
            "Elements with newly introduced keys are mounted; absent keys are cleanly unmounted."
          ],
          "practicalUse": "E-commerce product feeds, notifications lists, tabbed navigation interfaces, and dynamic tables.",
          "commonMistakes": [
            "Using array indexes (`key={index}`) when the list can be sorted, filtered, or items can be inserted/deleted. This causes input values and animation states to attach to the wrong rows!",
            "Accidentally rendering numbers with logical AND: `{items.length && <List />}` renders `0` to the screen if `items.length` is 0! Use `{items.length > 0 && <List />}` instead."
          ],
          "bestPractices": [
            "Always use unique, stable identifiers from your database (such as UUIDs or numeric IDs) as keys.",
            "Never generate keys on the fly using `Math.random()`, as this forces React to completely recreate DOM nodes on every single render."
          ],
          "interviewTips": "Interviewers frequently ask: 'Why is using array index as key an anti-pattern in React?' Explain that if the list order changes (e.g. unshifting an item or sorting), the index of every item changes. React mistakenly pairs old component state with new items, leading to severe visual and input-state bugs.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Lists & Keys",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "Why should you avoid using array index as a 'key' when rendering dynamic lists in React?",
              "options": [
                "Because reordering or filtering items changes their indices, causing React to associate state with the wrong DOM nodes",
                "Because React throws a compile-time syntax error if an index is passed as key",
                "Because array indices exceed the maximum integer memory allowed in JSX",
                "Because index keys disable CSS flexbox styling"
              ],
              "answer": "Because reordering or filtering items changes their indices, causing React to associate state with the wrong DOM nodes",
              "explanation": "Keys must be permanent, stable identifiers. When list order mutates, indices change, confusing React's reconciliation diffing engine."
            }
          ],
          "relatedTopics": [
            "React Event Handling & Controlled Forms",
            "React Side Effects & Lifecycle with useEffect"
          ]
        }
      ]
    },
    {
      "id": "react-mod-hooks",
      "number": 2,
      "level": "Intermediate",
      "title": "Advanced Hooks & Side Effects",
      "description": "Side effect management with useEffect, DOM access with useRef, Context API, and performance memoization.",
      "lessons": [
        {
          "id": "react-useeffect-lifecycle",
          "title": "React Side Effects & Lifecycle with useEffect",
          "slug": "react-useeffect-lifecycle",
          "aliases": [
            "react-useeffect-lifecycle",
            "useEffect",
            "lifecycle",
            "side-effects",
            "cleanup"
          ],
          "keywords": [
            "useEffect",
            "side effects",
            "lifecycle",
            "cleanup",
            "dependencies",
            "componentDidMount",
            "fetch"
          ],
          "courseId": "react",
          "moduleId": "react-mod-hooks",
          "moduleTitle": "Advanced Hooks & Side Effects",
          "level": "Intermediate",
          "order": 1,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "React Conditional Rendering & Lists with Keys"
          ],
          "objectives": [
            "Distinguish pure rendering calculations from asynchronous side effects",
            "Master the `useEffect` hook and dependency array mechanics",
            "Execute side effects on mount, on state changes, and on unmount",
            "Implement cleanup functions to prevent memory leaks and dangling subscriptions",
            "Handle asynchronous API data fetching with race condition cancellation"
          ],
          "explanation": "A React component function should be pure: it accepts props and state and returns JSX without modifying external state or communicating with the outside world. Side effects\u2014such as fetching data over HTTP, setting up WebSocket listeners, reading from localStorage, or manipulating timers\u2014belong inside the `useEffect` hook. `useEffect` accepts a callback function and an optional dependency array (`[]`). The dependency array dictates when the effect executes: no array means run on every render; an empty array `[]` means run once on mount; passing dependencies `[userId]` means run whenever `userId` changes. If the effect returns a function, React runs this cleanup function before re-running the effect and when the component unmounts.",
          "intuition": "Think of rendering like drafting an architect's blueprint. The blueprint itself shouldn't place orders with construction suppliers. Once the building blueprint is approved and committed to the physical site (mounted to DOM), the contractor (`useEffect`) orders materials and hires workers. When the building is renovated, old contracts are cleaned up first.",
          "syntax": "// useEffect with dependency array and cleanup function\nuseEffect(() => {\n  const timerId = setInterval(() => {\n    console.log('Tick');\n  }, 1000);\n\n  // Cleanup function executed on unmount or before next run\n  return () => {\n    clearInterval(timerId);\n  };\n}, []); // Empty dependency array = runs on mount only",
          "codeExample": {
            "title": "Resilient Data Fetching with AbortController Cleanup",
            "code": "import React, { useState, useEffect } from 'react';\n\nexport function UserProfileViewer({ userId }) {\n  const [user, setUser] = useState(null);\n  const [loading, setLoading] = useState(true);\n  const [error, setError] = useState(null);\n\n  useEffect(() => {\n    // Setup browser AbortController to cancel stale in-flight requests\n    const controller = new AbortController();\n    setLoading(true);\n    setError(null);\n\n    async function fetchUserData() {\n      try {\n        const response = await fetch(`https://api.example.com/users/${userId}`, {\n          signal: controller.signal\n        });\n        if (!response.ok) throw new Error('Failed to load user profile');\n        const data = await response.json();\n        setUser(data);\n      } catch (err) {\n        if (err.name !== 'AbortError') {\n          setError(err.message);\n        }\n      } finally {\n        setLoading(false);\n      }\n    }\n\n    fetchUserData();\n\n    // Cleanup: cancel fetch if userId changes or component unmounts\n    return () => {\n      controller.abort();\n    };\n  }, [userId]); // Re-fetch when userId prop changes\n\n  if (loading) return <div className=\"p-4 text-slate-500\">Loading user #{userId}...</div>;\n  if (error) return <div className=\"p-4 text-rose-600\">Error: {error}</div>;\n  return (\n    <div className=\"p-4 border rounded-xl bg-white shadow-sm\">\n      <h2 className=\"text-lg font-bold text-slate-800\">{user?.name}</h2>\n      <p className=\"text-sm text-slate-500\">{user?.email}</p>\n    </div>\n  );\n}",
            "explanation": "Uses AbortController in useEffect cleanup to prevent race conditions when switching user profiles rapidly."
          },
          "output": "Lifecycle Trace:\n1. Mount -> userId = 101 -> fetch triggered\n2. User switches to userId = 102\n3. Cleanup runs -> controller.abort() cancels request 101\n4. Effect runs -> fetch triggered for 102\n5. Component renders updated user 102 cleanly without race condition.",
          "howItWorks": [
            "Component renders JSX and updates the browser DOM.",
            "React flushes DOM mutations and paints pixels on screen.",
            "React schedules and executes the `useEffect` callback asynchronously.",
            "If the component unmounts or a dependency updates, React invokes the returned cleanup function.",
            "React executes the new effect with updated dependency values."
          ],
          "practicalUse": "Fetching REST/GraphQL API data, establishing WebSocket chat connections, registering window resize/scroll event listeners, and synchronizing with localStorage.",
          "commonMistakes": [
            "Omitting dependencies from the dependency array (lying to React), resulting in stale closures where the effect accesses outdated props or state values.",
            "Setting state inside an effect without dependencies (`useEffect(() => setCount(c + 1))`), triggering an infinite re-render loop that freezes the browser tab."
          ],
          "bestPractices": [
            "Always list every variable, prop, or state value referenced inside the effect in the dependency array.",
            "Always return a cleanup function for intervals, subscriptions, and network requests to eliminate memory leaks."
          ],
          "interviewTips": "A staple interview question: 'What is the difference between useEffect, useLayoutEffect, and class lifecycle methods?' Memorize: `useEffect` runs asynchronously AFTER the browser paints (non-blocking). `useLayoutEffect` runs synchronously immediately after DOM mutations BEFORE the browser paints (used for measuring DOM layouts to prevent visual flicker).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React useEffect",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What happens if you provide an empty dependency array '[]' as the second argument to useEffect?",
              "options": [
                "The effect runs once after the initial render (on mount) and its cleanup runs on unmount",
                "The effect executes on every single render cycle",
                "The effect never executes",
                "The effect only executes when an uncaught error occurs"
              ],
              "answer": "The effect runs once after the initial render (on mount) and its cleanup runs on unmount",
              "explanation": "An empty dependency array indicates that the effect does not depend on any props or state, so it runs once on mount."
            }
          ],
          "relatedTopics": [
            "React State Management with useState & Immutability",
            "React Context API & Global State Management"
          ]
        },
        {
          "id": "react-context-api",
          "title": "React Context API & Global State Management",
          "slug": "react-context-api",
          "aliases": [
            "react-context-api",
            "context",
            "useContext",
            "global-state",
            "prop-drilling"
          ],
          "keywords": [
            "Context",
            "createContext",
            "useContext",
            "Provider",
            "prop drilling",
            "global state"
          ],
          "courseId": "react",
          "moduleId": "react-mod-hooks",
          "moduleTitle": "Advanced Hooks & Side Effects",
          "level": "Intermediate",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "React Side Effects & Lifecycle with useEffect"
          ],
          "objectives": [
            "Identify the 'prop drilling' architectural problem in deep component hierarchies",
            "Create and configure contexts using `createContext` and `<Context.Provider>`",
            "Consume context data with the `useContext` hook",
            "Combine Context with `useState` or `useReducer` to create custom provider hooks",
            "Evaluate when to use Context versus external state managers (Zustand, Redux)"
          ],
          "explanation": "In React, passing data from a high-level component to a deeply nested child often requires forwarding props through intermediate components that do not need the data themselves\u2014a maintenance problem known as 'prop drilling'. The Context API provides a way to share data globally across the component tree without manually threading props at every level. A Context is created with `createContext()`, populated with values using `<Context.Provider value={...}>`, and consumed by any descendant component using the `useContext()` hook.",
          "intuition": "Think of prop drilling like passing a physical letter down a line of 10 people to reach person #10. Context is like a public radio broadcast tower: the station broadcasts a signal, and anyone with a receiver (`useContext`) tunes in directly, bypassing the intermediate people entirely.",
          "syntax": "// 1. Create Context\nconst ThemeContext = createContext('light');\n\n// 2. Provide Context\n<ThemeContext.Provider value={theme}>\n  <App />\n</ThemeContext.Provider>\n\n// 3. Consume Context in any descendant\nconst theme = useContext(ThemeContext);",
          "codeExample": {
            "title": "Custom AuthContext Provider & useAuth Consumer Hook",
            "code": "import React, { createContext, useContext, useState } from 'react';\n\n// 1. Create Auth Context with default undefined\nconst AuthContext = createContext(null);\n\n// 2. Custom Provider Component packaging state and actions\nexport function AuthProvider({ children }) {\n  const [user, setUser] = useState({ name: 'Jordan', role: 'admin' });\n\n  const logout = () => setUser(null);\n  const login = (userData) => setUser(userData);\n\n  return (\n    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout }}>\n      {children}\n    </AuthContext.Provider>\n  );\n}\n\n// 3. Custom Consumer Hook with guard verification\nexport function useAuth() {\n  const context = useContext(AuthContext);\n  if (!context) {\n    throw new Error('useAuth must be used within an <AuthProvider>');\n  }\n  return context;\n}\n\n// 4. Clean Consumer Component without prop drilling\nexport function UserProfileBadge() {\n  const { user, logout, isAuthenticated } = useAuth();\n  \n  if (!isAuthenticated) return <button className=\"text-xs text-indigo-600\">Sign In</button>;\n  return (\n    <div className=\"flex items-center gap-3 p-2 bg-slate-50 rounded-lg\">\n      <span className=\"text-xs font-bold text-slate-800\">{user.name} ({user.role})</span>\n      <button onClick={logout} className=\"text-xs text-rose-500 hover:underline\">Logout</button>\n    </div>\n  );\n}",
            "explanation": "Encapsulates auth state, provides a clean custom hook with error boundary guards, and consumes context anywhere in the subtree."
          },
          "output": "HTML Rendering Output (Authenticated):\n<div class=\"flex items-center gap-3 p-2 bg-slate-50 rounded-lg\">\n  <span class=\"text-xs font-bold text-slate-800\">Jordan (admin)</span>\n  <button class=\"text-xs text-rose-500 hover:underline\">Logout</button>\n</div>",
          "howItWorks": [
            "`createContext(defaultValue)` returns a Context object with Provider and Consumer.",
            "Descendant components calling `useContext(AuthContext)` register a dependency on that Provider.",
            "When the Provider's `value` reference changes, React automatically re-renders every component consuming that context.",
            "Components between the Provider and consumers that do not consume the context are skipped if memoized."
          ],
          "practicalUse": "Global user authentication status, dark/light theme switching, language localization (i18n), and application alert/notification toasts.",
          "commonMistakes": [
            "Passing a newly created object literal directly to `<Provider value={{ user, theme }}>` without memoization, causing every consumer to re-render on every parent render. Wrap the value in `useMemo`.",
            "Using Context for high-frequency state updates (like mouse positions or 60fps animations), causing widespread unnecessary re-renders across the entire tree."
          ],
          "bestPractices": [
            "Separate state and dispatch contexts (e.g. `ThemeStateContext` and `ThemeDispatchContext`) to prevent components that only trigger actions from re-rendering on data updates.",
            "Always create a custom hook (`useAuth`) that encapsulates `useContext` and throws an informative error if called outside the Provider."
          ],
          "interviewTips": "Interviewers frequently ask: 'When should you use React Context vs Redux/Zustand?' Context is ideal for low-frequency global data (auth, theme, locale). External libraries like Zustand or Redux are preferred for complex, high-frequency state, fine-grained selector subscriptions, and middleware logging.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Context API",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What is the primary motivation for adopting the React Context API?",
              "options": [
                "To eliminate 'prop drilling' by sharing data with deeply nested components without passing props through intermediate layers",
                "To replace the browser DOM with a WebGL canvas engine",
                "To make state persist permanently in the browser after a hard page refresh",
                "To execute React code inside Web Workers"
              ],
              "answer": "To eliminate 'prop drilling' by sharing data with deeply nested components without passing props through intermediate layers",
              "explanation": "Context solves the prop drilling problem by providing direct subscription access to data for any descendant component."
            }
          ],
          "relatedTopics": [
            "React Side Effects & Lifecycle with useEffect",
            "React DOM Access & Mutable References with useRef"
          ]
        },
        {
          "id": "react-useref-dom",
          "title": "React DOM Access & Mutable References with useRef",
          "slug": "react-useref-dom",
          "aliases": [
            "react-useref-dom",
            "useRef",
            "ref",
            "dom-access",
            "mutable-reference"
          ],
          "keywords": [
            "useRef",
            "ref",
            "DOM",
            "current",
            "mutable reference",
            "focus",
            "timer"
          ],
          "courseId": "react",
          "moduleId": "react-mod-hooks",
          "moduleTitle": "Advanced Hooks & Side Effects",
          "level": "Intermediate",
          "order": 3,
          "duration": "16 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "React Context API & Global State Management"
          ],
          "objectives": [
            "Understand `useRef` as a container for mutable values that do NOT trigger re-renders",
            "Access real browser DOM nodes directly (focus, scroll, measurements)",
            "Persist mutable instance variables (timer IDs, previous state snapshots) across renders",
            "Forward refs to child components using `forwardRef`"
          ],
          "explanation": "The `useRef` hook returns a mutable ref object whose `.current` property is initialized to the passed argument (`useRef(initialValue)`). The key distinction between `useRef` and `useState` is that mutating `ref.current` DOES NOT trigger a component re-render. `useRef` serves two primary purposes: 1) directly referencing physical browser DOM nodes (e.g. focusing an input, triggering media playback, measuring dimensions), and 2) storing mutable instance variables that persist across renders without causing UI recalculations (e.g. interval IDs, previous prop values).",
          "intuition": "Think of `useState` as a bell connected to a speaker: whenever you change it, a bell rings and the entire room turns to look (re-render). `useRef` is a quiet pocket notebook: you can write in it, erase notes, and check them anytime without anyone noticing or stopping what they're doing.",
          "syntax": "// Creating a DOM reference and focusing an input\nconst inputRef = useRef(null);\n\nconst handleClick = () => {\n  inputRef.current.focus();\n};\n\n<input ref={inputRef} />;",
          "codeExample": {
            "title": "DOM Focus Control & Render Count Tracking with useRef",
            "code": "import React, { useRef, useState, useEffect } from 'react';\n\nexport function SearchWithRenderTracker() {\n  const [query, setQuery] = useState('');\n  const inputRef = useRef(null); // 1. DOM Ref\n  const renderCountRef = useRef(1); // 2. Mutable variable that doesn't cause re-renders\n\n  useEffect(() => {\n    renderCountRef.current += 1; // Mutate reference without triggering infinite render loop\n  });\n\n  const handleFocus = () => {\n    inputRef.current?.focus(); // Direct DOM node access\n  };\n\n  return (\n    <div className=\"p-6 max-w-md mx-auto bg-white border rounded-xl space-y-4 shadow-sm\">\n      <div className=\"flex justify-between items-center text-xs text-slate-500\">\n        <span>Total Render Passes:</span>\n        <strong className=\"font-mono text-indigo-600\">{renderCountRef.current}</strong>\n      </div>\n      <div className=\"flex gap-2\">\n        <input \n          ref={inputRef}\n          value={query}\n          onChange={e => setQuery(e.target.value)}\n          placeholder=\"Search repository...\"\n          className=\"flex-1 px-3 py-2 border rounded-lg text-sm\"\n        />\n        <button onClick={handleFocus} className=\"px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold\">\n          Focus\n        </button>\n      </div>\n    </div>\n  );\n}",
            "explanation": "Uses inputRef to focus the DOM input, and renderCountRef to count component renders without causing an infinite render loop."
          },
          "output": "Interactive Behavior:\n- User clicks Focus: cursor immediately activates inside input field.\n- User types 5 characters:\n  Total Render Passes increments to 6.\n  No infinite loop occurs because mutating renderCountRef.current does not trigger renders.",
          "howItWorks": [
            "`useRef(initialValue)` creates a plain JS object: `{ current: initialValue }`.",
            "React attaches this object to the component's Fiber node.",
            "When attached to JSX `<div ref={myRef} />`, React sets `myRef.current` to the physical browser DOM element upon mount.",
            "React sets `myRef.current` back to `null` when the element unmounts.",
            "Direct mutations (`ref.current = newValue`) persist synchronously across subsequent renders."
          ],
          "practicalUse": "Managing input focus, text selection, media element playback (play/pause video), integrating with third-party DOM libraries (D3, Chart.js), and storing timer IDs.",
          "commonMistakes": [
            "Reading or writing `ref.current` during rendering JSX: `<p>{myRef.current}</p>`. In React Concurrent mode, renders can be aborted and restarted; modifying refs during render produces unpredictable results. Only read/write refs inside event handlers or `useEffect`.",
            "Using `useRef` when the UI needs to update visually on change. If changing a value should update what is displayed on screen, use `useState`!"
          ],
          "bestPractices": [
            "Use `useRef` for imperative DOM tasks that cannot be expressed declaratively (e.g. `.focus()`, `.scrollIntoView()`).",
            "Do not overuse refs to bypass React's declarative data flow; prefer state for form values unless integrating with legacy uncontrolled libraries."
          ],
          "interviewTips": "Interviewers love asking: 'What is the difference between useState and useRef?' useState triggers a re-render when its setter is called and is meant for data that drives the UI. useRef returns a mutable reference that does not trigger re-renders and is meant for DOM access or storing values between renders.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React useRef",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What happens to the component when you modify the '.current' property of a useRef object?",
              "options": [
                "Nothing; modifying ref.current does not trigger a component re-render",
                "React immediately schedules an asynchronous re-render",
                "The component unmounts and remounts",
                "All child components are forced to re-render"
              ],
              "answer": "Nothing; modifying ref.current does not trigger a component re-render",
              "explanation": "useRef holds a mutable reference that persists across renders without notifying React or scheduling re-renders."
            }
          ],
          "relatedTopics": [
            "React Context API & Global State Management",
            "React Performance Optimization with useMemo & useCallback"
          ]
        },
        {
          "id": "react-performance-memo",
          "title": "React Performance Optimization with useMemo & useCallback",
          "slug": "react-performance-memo",
          "aliases": [
            "react-performance-memo",
            "useMemo",
            "useCallback",
            "React.memo",
            "memoization"
          ],
          "keywords": [
            "useMemo",
            "useCallback",
            "React.memo",
            "performance",
            "memoization",
            "referential equality"
          ],
          "courseId": "react",
          "moduleId": "react-mod-hooks",
          "moduleTitle": "Advanced Hooks & Side Effects",
          "level": "Intermediate",
          "order": 4,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "React DOM Access & Mutable References with useRef"
          ],
          "objectives": [
            "Understand React's default re-rendering mechanics and referential equality checks",
            "Prevent unnecessary child re-renders using `React.memo`",
            "Cache expensive calculation results with `useMemo`",
            "Preserve function identity across re-renders with `useCallback`",
            "Avoid premature optimization and measure performance using React DevTools Profiler"
          ],
          "explanation": "By default in React, when a parent component re-renders, ALL of its child components re-render recursively, regardless of whether their props have changed. `React.memo` wraps a component to skip re-rendering if its props are shallowly equal (`Object.is`). However, if a parent passes a newly created function or object literal as a prop, shallow comparison fails because new memory references are allocated on every render. `useCallback` caches a function definition between renders, maintaining referential equality as long as its dependencies haven't changed. `useMemo` caches the return value of an expensive mathematical or data-filtering calculation, recomputing it only when specified dependencies change.",
          "intuition": "Think of `useMemo` like saving a complex tax calculation in a spreadsheet cell: you only recalculate if your income or deductions change. `useCallback` is like keeping the same phone number: if you gave your friend a brand new phone number every single morning, they would think you are a stranger every day and re-register your contact!",
          "syntax": "// Caching an expensive computation\nconst filteredList = useMemo(() => {\n  return bigList.filter(item => item.score > threshold);\n}, [bigList, threshold]);\n\n// Caching a callback function reference\nconst handleSelect = useCallback((id) => {\n  console.log('Selected:', id);\n}, []);",
          "codeExample": {
            "title": "Optimizing Expensive Filter & Memoized Callback with React.memo",
            "code": "import React, { useState, useMemo, useCallback } from 'react';\n\n// Memoized child component: only re-renders if onItemClick or items change reference\nconst ItemList = React.memo(function ItemList({ items, onItemClick }) {\n  console.log('[Child] Rendering ItemList');\n  return (\n    <ul className=\"divide-y divide-slate-100\">\n      {items.map(item => (\n        <li key={item.id} onClick={() => onItemClick(item.id)} className=\"py-2 cursor-pointer hover:text-indigo-600\">\n          {item.name} - ${item.price}\n        </li>\n      ))}\n    </ul>\n  );\n});\n\nexport function PerformanceDashboard() {\n  const [count, setCount] = useState(0);\n  const [minPrice, setMinPrice] = useState(50);\n  \n  const rawProducts = useMemo(() => [\n    { id: 1, name: 'Ergonomic Keyboard', price: 120 },\n    { id: 2, name: 'Wireless Mouse', price: 40 },\n    { id: 3, name: 'USB-C Cable', price: 15 },\n    { id: 4, name: '4K Monitor', price: 450 }\n  ], []);\n\n  // 1. useMemo: Only re-filters products when minPrice changes\n  const filteredProducts = useMemo(() => {\n    console.log('[Compute] Filtering products above $' + minPrice);\n    return rawProducts.filter(p => p.price >= minPrice);\n  }, [rawProducts, minPrice]);\n\n  // 2. useCallback: Preserves function identity so ItemList doesn't re-render on count clicks\n  const handleProductClick = useCallback((id) => {\n    alert('Selected product #' + id);\n  }, []);\n\n  return (\n    <div className=\"p-6 max-w-md mx-auto bg-white border rounded-xl space-y-4 shadow-sm\">\n      <div className=\"flex justify-between items-center\">\n        <button onClick={() => setCount(c => c + 1)} className=\"px-3 py-1 bg-slate-100 rounded text-xs font-semibold\">\n          Unrelated Click: {count}\n        </button>\n        <button onClick={() => setMinPrice(p => p === 50 ? 100 : 50)} className=\"px-3 py-1 bg-indigo-50 text-indigo-600 rounded text-xs font-semibold\">\n          Min Price: ${minPrice}\n        </button>\n      </div>\n      <ItemList items={filteredProducts} onItemClick={handleProductClick} />\n    </div>\n  );\n}",
            "explanation": "Demonstrates React.memo on child list, useMemo for data filtering, and useCallback for event callback stability."
          },
          "output": "Console Diagnostic Log:\n- Initial mount: [Compute] Filtering products above $50 -> [Child] Rendering ItemList\n- Clicking 'Unrelated Click': Parent re-renders, but [Child] does NOT re-render because filteredProducts and handleProductClick references remained identical!\n- Clicking 'Min Price': [Compute] runs -> filteredProducts reference updates -> [Child] re-renders.",
          "howItWorks": [
            "On initial render, `useMemo` executes the factory function and stores the result and dependencies in the Fiber hook slot.",
            "`useCallback(fn, deps)` is syntactically equivalent to `useMemo(() => fn, deps)`.",
            "On subsequent renders, React performs a shallow equality check (`Object.is`) on each dependency in the array.",
            "If all dependencies are identical, React returns the cached calculation or function reference, skipping execution.",
            "If any dependency has changed, React re-executes the factory and stores the new value."
          ],
          "practicalUse": "Large tables/lists with hundreds of rows, search filter pipelines, heavy numerical/graph computations, and passing callbacks to memoized chart/canvas components.",
          "commonMistakes": [
            "Wrapping trivial calculations in `useMemo` (e.g. `useMemo(() => a + b, [a, b])`). The memory overhead and dependency comparison cost more CPU cycles than the simple addition!",
            "Using `useCallback` on a function passed to a standard HTML element (`<button onClick={useCallback(...)}>`). Standard DOM nodes don't care about function identity; `useCallback` is only useful when passing functions to `React.memo` components."
          ],
          "bestPractices": [
            "Profile before optimizing: use the React DevTools Profiler to identify actual slow renders before adding memoization.",
            "Always pair `useCallback` with `React.memo` on the receiving child component; using `useCallback` without `React.memo` provides zero rendering performance benefit."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the relationship between useMemo and useCallback?' Answer: `useCallback(fn, deps)` is simply syntactic sugar for `useMemo(() => fn, deps)`. `useCallback` memoizes the function definition itself, while `useMemo` calls the function and memoizes the returned result.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Memoization",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What is the primary difference between useMemo and useCallback?",
              "options": [
                "useMemo caches the evaluated result of a function, while useCallback caches the function definition itself",
                "useMemo runs before DOM paint, while useCallback runs after DOM paint",
                "useMemo is only for strings, while useCallback is only for numbers",
                "useCallback re-renders the component, while useMemo prevents re-renders"
              ],
              "answer": "useMemo caches the evaluated result of a function, while useCallback caches the function definition itself",
              "explanation": "useMemo invokes the function and caches its return value; useCallback caches the function reference itself across renders."
            }
          ],
          "relatedTopics": [
            "React DOM Access & Mutable References with useRef",
            "React Custom Hooks Architecture"
          ]
        },
        {
          "id": "react-custom-hooks",
          "title": "React Custom Hooks Architecture",
          "slug": "react-custom-hooks",
          "aliases": [
            "react-custom-hooks",
            "custom-hooks",
            "hooks-reusability"
          ],
          "keywords": [
            "custom hooks",
            "use",
            "reusability",
            "abstraction",
            "hooks composition"
          ],
          "courseId": "react",
          "moduleId": "react-mod-hooks",
          "moduleTitle": "Advanced Hooks & Side Effects",
          "level": "Intermediate",
          "order": 5,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "React Performance Optimization with useMemo & useCallback"
          ],
          "objectives": [
            "Extract reusable stateful logic into standalone custom hooks",
            "Adhere to the Rules of Hooks (naming convention starting with 'use')",
            "Compose built-in hooks (`useState`, `useEffect`, `useCallback`) inside custom hooks",
            "Return clean API contracts (tuples, objects) from custom hooks"
          ],
          "explanation": "Custom hooks are JavaScript functions whose names begin with `use` and that may call other React hooks. While components reuse UI rendering structure, custom hooks allow you to package and reuse stateful logic (such as fetching data, subscribing to browser geolocation, handling window resizing, or persisting to localStorage) across multiple independent components. Each component calling a custom hook receives its own isolated, completely independent state; custom hooks share logic, not state.",
          "intuition": "Think of a component as a kitchen chef who prepares meals and plates them for the customer (UI). A custom hook is a specialized kitchen appliance\u2014like an automatic pasta maker (`useFetch` or `useLocalStorage`). Multiple chefs can use their own pasta maker, but each chef produces their own separate dish.",
          "syntax": "// Custom hook pattern\nfunction useWindowSize() {\n  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });\n  \n  useEffect(() => {\n    const handleResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });\n    window.addEventListener('resize', handleResize);\n    return () => window.removeEventListener('resize', handleResize);\n  }, []);\n\n  return size;\n}",
          "codeExample": {
            "title": "Reusable useLocalStorage Hook with Reactive Synchronization",
            "code": "import { useState, useEffect } from 'react';\n\n// Reusable custom hook synchronizing state with browser localStorage\nexport function useLocalStorage(key, initialValue) {\n  // 1. Lazy state initialization from localStorage\n  const [storedValue, setStoredValue] = useState(() => {\n    try {\n      const item = window.localStorage.getItem(key);\n      return item ? JSON.parse(item) : initialValue;\n    } catch (error) {\n      console.error('Error reading localStorage key ' + key, error);\n      return initialValue;\n    }\n  });\n\n  // 2. Persist to localStorage whenever key or storedValue changes\n  useEffect(() => {\n    try {\n      window.localStorage.setItem(key, JSON.stringify(storedValue));\n    } catch (error) {\n      console.error('Error writing to localStorage key ' + key, error);\n    }\n  }, [key, storedValue]);\n\n  return [storedValue, setStoredValue];\n}\n\n// Consumer Component using custom hook\nexport function ThemeSelector() {\n  const [theme, setTheme] = useLocalStorage('cf_theme', 'dark');\n\n  return (\n    <div className=\"p-4 border rounded-xl\">\n      <p className=\"text-sm text-slate-600\">Current Theme: <strong>{theme}</strong></p>\n      <button \n        onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}\n        className=\"mt-2 px-3 py-1 bg-indigo-600 text-white text-xs rounded-lg\"\n      >\n        Toggle Theme\n      </button>\n    </div>\n  );\n}",
            "explanation": "Extracts localStorage reading, parsing, error handling, and serialization into a reusable two-element tuple hook."
          },
          "output": "HTML Rendering Output:\n<div class=\"p-4 border rounded-xl\">\n  <p class=\"text-sm text-slate-600\">Current Theme: <strong>dark</strong></p>\n  <button class=\"mt-2 px-3 py-1 bg-indigo-600 text-white text-xs rounded-lg\">Toggle Theme</button>\n</div>\n\nLocal storage key 'cf_theme' updates to '\"light\"' on click and survives full page refreshes.",
          "howItWorks": [
            "A custom hook is invoked as a standard function during the component's render execution.",
            "React hooks called inside the custom hook associate their state with the calling component's Fiber node.",
            "When `setStoredValue` is invoked, the calling component re-renders.",
            "Two separate components calling `useLocalStorage('theme', 'dark')` maintain completely distinct state instances."
          ],
          "practicalUse": "Data fetching hooks (`useQuery`), media query matching (`useMediaQuery`), keyboard shortcut listeners (`useKeyPress`), and debounce hooks (`useDebounce`).",
          "commonMistakes": [
            "Forgetting the `use` prefix on custom hook function names (e.g. naming it `fetchData`). The React linter relies on the `use` prefix to enforce the Rules of Hooks!",
            "Assuming two components using the same custom hook share the same state. They share the code logic, but each invocation has completely isolated state."
          ],
          "bestPractices": [
            "Start every custom hook name with `use` (e.g. `useAuth`, `useLocalStorage`).",
            "Keep custom hooks focused on a single responsibility; compose multiple smaller hooks rather than building monolithic god-hooks."
          ],
          "interviewTips": "Interviewers frequently ask: 'Do two components that call the same custom hook share state?' Answer: No! Custom hooks share stateful LOGIC, not state itself. Each component calling the hook creates an independent state slot on its own Fiber node.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Custom Hooks",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "If ComponentA and ComponentB both call 'useLocalStorage(\"theme\", \"dark\")', do they share the exact same React state instance?",
              "options": [
                "No, each component that calls a custom hook receives its own completely independent state slot",
                "Yes, custom hooks act as global singletons sharing state across all components",
                "Yes, but only if both components reside in the same parent file",
                "No, because custom hooks can only be called by one component at a time"
              ],
              "answer": "No, each component that calls a custom hook receives its own completely independent state slot",
              "explanation": "Custom hooks allow code reusability for stateful logic, but every invocation allocates isolated state inside that specific component."
            }
          ],
          "relatedTopics": [
            "React Performance Optimization with useMemo & useCallback",
            "React Router & Single Page Application Routing"
          ]
        }
      ]
    },
    {
      "id": "react-mod-routing-capstone",
      "number": 3,
      "level": "Advanced",
      "title": "Routing, Architecture & Capstone Project",
      "description": "Client-side routing with React Router, error boundaries, production design patterns, and full-stack capstone.",
      "lessons": [
        {
          "id": "react-router-v6",
          "title": "React Router & Single Page Application Routing",
          "slug": "react-router-v6",
          "aliases": [
            "react-router-v6",
            "react-router",
            "routing",
            "spa",
            "useParams",
            "useNavigate"
          ],
          "keywords": [
            "React Router",
            "BrowserRouter",
            "Routes",
            "Route",
            "Link",
            "useParams",
            "useNavigate",
            "Outlet"
          ],
          "courseId": "react",
          "moduleId": "react-mod-routing-capstone",
          "moduleTitle": "Routing, Architecture & Capstone Project",
          "level": "Advanced",
          "order": 1,
          "duration": "20 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "React Custom Hooks Architecture"
          ],
          "objectives": [
            "Understand client-side routing and HTML5 History API mechanics (`pushState`, `popstate`)",
            "Configure application routes using `<BrowserRouter>`, `<Routes>`, and `<Route>`",
            "Navigate without page reloads using `<Link>` and programmatic `useNavigate`",
            "Extract dynamic URL path parameters using `useParams()` and search queries using `useSearchParams()`",
            "Implement nested route layouts with `<Outlet />`"
          ],
          "explanation": "Traditional multi-page web applications request a new HTML document from the server on every link click. In a Single Page Application (SPA), a single HTML page is loaded once, and a client-side router intercepts URL navigation changes, updating the UI dynamically without a page refresh. React Router is the industry-standard routing library for React. It uses the browser's HTML5 History API to synchronize the rendered UI with the browser's address bar. Core primitives include `<BrowserRouter>`, `<Routes>`, `<Route>`, `<Link>` (for declarative navigation), and hooks like `useParams()` (reading path variables like `/users/:id`) and `useNavigate()` (for programmatic redirection).",
          "intuition": "Think of a traditional multi-page website like ordering a brand new physical book every time you want to read a different chapter. React Router is like a digital e-reader: the hardware and cover stay the same, but the screen instantaneously flips to Chapter 4 without re-ordering the book.",
          "syntax": "// React Router structure with dynamic params and nested outlet\n<BrowserRouter>\n  <Routes>\n    <Route path=\"/\" element={<Layout />}>\n      <Route index element={<Home />} />\n      <Route path=\"learning/:tech\" element={<TechOverview />} />\n      <Route path=\"learning/:tech/:topicSlug\" element={<LessonRoom />} />\n    </Route>\n  </Routes>\n</BrowserRouter>",
          "codeExample": {
            "title": "Configuring Nested Routes and Dynamic Param Resolution",
            "code": "import React from 'react';\nimport { BrowserRouter, Routes, Route, Link, useParams, useNavigate, Outlet } from 'react-router-dom';\n\n// 1. Top-Level Layout with Navigation and Outlet\nexport function AppLayout() {\n  return (\n    <div className=\"min-h-screen bg-slate-50 text-slate-900\">\n      <nav className=\"bg-white border-b px-6 py-3 flex gap-4 text-sm font-semibold\">\n        <Link to=\"/\" className=\"hover:text-indigo-600\">Home</Link>\n        <Link to=\"/learning/python\" className=\"hover:text-indigo-600\">Python</Link>\n        <Link to=\"/learning/react\" className=\"hover:text-indigo-600\">React</Link>\n      </nav>\n      <main className=\"p-6 max-w-4xl mx-auto\">\n        <Outlet /> {/* Child routes render here */}\n      </main>\n    </div>\n  );\n}\n\n// 2. Dynamic Route Component reading URL parameters\nexport function TopicViewer() {\n  const { tech, topicSlug } = useParams();\n  const navigate = useNavigate();\n\n  return (\n    <div className=\"bg-white p-6 rounded-xl border shadow-sm space-y-4\">\n      <div className=\"flex justify-between items-center\">\n        <span className=\"text-xs font-mono uppercase bg-indigo-50 text-indigo-700 px-2 py-1 rounded\">\n          {tech}\n        </span>\n        <button onClick={() => navigate('/learning/' + tech)} className=\"text-xs text-slate-500 hover:underline\">\n          \u2190 Back to Syllabus\n        </button>\n      </div>\n      <h1 className=\"text-xl font-bold text-slate-800\">Topic: {topicSlug}</h1>\n      <p className=\"text-sm text-slate-600\">\n        Rendering active tutorial room for technology '{tech}' and lesson slug '{topicSlug}'.\n      </p>\n    </div>\n  );\n}",
            "explanation": "Demonstrates AppLayout with Outlet, declarative Link tags, dynamic useParams extraction, and programmatic useNavigate."
          },
          "output": "Navigating to /learning/react/useState-basics:\ntech = \"react\"\ntopicSlug = \"useState-basics\"\nDisplays Topic: useState-basics with breadcrumbs and back navigation.",
          "howItWorks": [
            "When the user clicks `<Link to=\"/path\">`, React Router prevents default browser navigation.",
            "It calls `window.history.pushState({}, '', '/path')` to update the browser address bar.",
            "The Router's internal context updates, triggering a reconciliation pass.",
            "`<Routes>` evaluates its child `<Route>` definitions from top to bottom, picking the best matching path pattern.",
            "The matched component renders inside `<Outlet />` without any HTTP document reload."
          ],
          "practicalUse": "Multi-view dashboards, e-commerce product pages (`/products/:sku`), user profiles (`/users/:username`), and authentication portals.",
          "commonMistakes": [
            "Using standard `<a href=\"/path\">` instead of `<Link to=\"/path\">`. An `<a>` tag forces the browser to make a full HTTP roundtrip, destroying application state and reloading all JavaScript bundles!",
            "Assuming `useParams()` values are typed; `useParams()` values are always strings. If you have an ID param (`/users/42`), parse it with `parseInt(id, 10)`."
          ],
          "bestPractices": [
            "Use nested routes (`<Outlet />`) to share persistent navigation headers, sidebars, and breadcrumbs across pages.",
            "Always define a catch-all 404 route (`<Route path=\"*\" element={<NotFound />} />`) at the bottom of your route definition list."
          ],
          "interviewTips": "Interviewers frequently ask: 'How does client-side routing work under the hood in React?' Explain the HTML5 History API: `history.pushState()` and the `popstate` event, allowing URL updates and back/forward browser button handling without document reloads.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Router",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What is the critical reason for using <Link to=\"/about\"> instead of <a href=\"/about\"> in a React Router application?",
              "options": [
                "<Link> updates the URL and changes views client-side without reloading the entire page and resetting state",
                "<Link> provides higher resolution CSS fonts",
                "<a> tags are not supported in modern browsers",
                "<Link> automatically downloads the page as a PDF"
              ],
              "answer": "<Link> updates the URL and changes views client-side without reloading the entire page and resetting state",
              "explanation": "<Link> intercepts the click event and updates the HTML5 history without triggering a full-page browser refresh."
            }
          ],
          "relatedTopics": [
            "React Custom Hooks Architecture",
            "React Component Patterns & Error Boundaries"
          ]
        },
        {
          "id": "react-patterns-boundaries",
          "title": "React Component Patterns & Error Boundaries",
          "slug": "react-patterns-boundaries",
          "aliases": [
            "react-patterns-boundaries",
            "error-boundaries",
            "compound-components",
            "patterns"
          ],
          "keywords": [
            "Error Boundary",
            "componentDidCatch",
            "getDerivedStateFromError",
            "compound components",
            "fallback UI"
          ],
          "courseId": "react",
          "moduleId": "react-mod-routing-capstone",
          "moduleTitle": "Routing, Architecture & Capstone Project",
          "level": "Advanced",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "React Router & Single Page Application Routing"
          ],
          "objectives": [
            "Catch runtime JavaScript rendering errors using Error Boundaries",
            "Understand `componentDidCatch` and `getDerivedStateFromError`",
            "Implement the Compound Component pattern for flexible, cohesive UI controls",
            "Prevent entire application crashes from isolated component errors"
          ],
          "explanation": "In standard JavaScript, an unhandled runtime error inside a component rendering tree unmounts the entire React root, resulting in a blank white screen of death for the user. An Error Boundary is a special React component that catches JavaScript errors anywhere in its child component tree, logs the error, and displays a graceful fallback UI instead of crashing the entire page. Error boundaries must be class components because they utilize the lifecycle methods `static getDerivedStateFromError()` and `componentDidCatch()`. Additionally, advanced component patterns like Compound Components allow groups of components (e.g. `<Tabs>`, `<TabList>`, `<TabPanel>`) to communicate seamlessly through implicit context.",
          "intuition": "Think of an Error Boundary like a firebreak wall in an apartment building. If a kitchen fire starts in unit 4B (an unhandled null pointer error in a widget), the firebreak isolates the blaze so the rest of the building continues operating normally with electricity and water, rather than burning down the entire block.",
          "syntax": "// Class-based Error Boundary definition\nclass ErrorBoundary extends React.Component {\n  state = { hasError: false, error: null };\n\n  static getDerivedStateFromError(error) {\n    return { hasError: true, error };\n  }\n\n  componentDidCatch(error, errorInfo) {\n    logErrorToMonitoringService(error, errorInfo);\n  }\n\n  render() {\n    if (this.state.hasError) {\n      return <h2>Something went wrong.</h2>;\n    }\n    return this.props.children;\n  }\n}",
          "codeExample": {
            "title": "Resilient Error Boundary with Retry Reset",
            "code": "import React from 'react';\n\nexport class ResilientErrorBoundary extends React.Component {\n  constructor(props) {\n    super(props);\n    this.state = { hasError: false, errorMessage: '' };\n  }\n\n  static getDerivedStateFromError(error) {\n    return { hasError: true, errorMessage: error.message };\n  }\n\n  componentDidCatch(error, errorInfo) {\n    console.error('[Telemetry] Caught UI Exception:', error, errorInfo);\n  }\n\n  handleReset = () => {\n    this.setState({ hasError: false, errorMessage: '' });\n  };\n\n  render() {\n    if (this.state.hasError) {\n      return (\n        <div className=\"p-6 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 space-y-3\">\n          <h3 className=\"font-bold text-base\">Widget Encountered an Error</h3>\n          <p className=\"text-xs font-mono bg-white p-2 rounded border border-rose-100\">\n            {this.state.errorMessage || 'Unknown rendering exception'}\n          </p>\n          <button \n            onClick={this.handleReset}\n            className=\"px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700\"\n          >\n            Try Again\n          </button>\n        </div>\n      );\n    }\n    return this.props.children;\n  }\n}",
            "explanation": "Catches subtree rendering exceptions, displays a fallback banner with error diagnostic details, and provides a retry button."
          },
          "output": "If child component throws 'TypeError: Cannot read properties of undefined':\nInstead of full white screen crash:\n[Widget Encountered an Error]\nCannot read properties of undefined\n[Try Again Button]",
          "howItWorks": [
            "When a child component throws during rendering, lifecycle, or constructor, React catches the exception.",
            "React calls `getDerivedStateFromError(error)`, setting `hasError: true` to trigger fallback UI.",
            "React calls `componentDidCatch(error, info)` to send error stack traces to monitoring services like Sentry.",
            "Siblings outside the Error Boundary continue rendering and functioning normally."
          ],
          "practicalUse": "Guarding third-party widgets, user comment feeds, payment gateways, and data visualization dashboards.",
          "commonMistakes": [
            "Assuming Error Boundaries catch errors inside asynchronous callbacks or event handlers (`onClick`). Error Boundaries ONLY catch errors during the render phase! For event handlers, use standard `try/catch` blocks.",
            "Placing a single Error Boundary at the root of the app only. Use multiple granular boundaries around distinct widgets so an error in a sidebar doesn't break the main workspace."
          ],
          "bestPractices": [
            "Place Error Boundaries strategically around independent feature widgets (e.g. Chat, Comments, Analytics Chart).",
            "Always report errors in `componentDidCatch` to your production telemetry/logging pipeline."
          ],
          "interviewTips": "Interviewers frequently ask: 'What kinds of errors do React Error Boundaries NOT catch?' Memorize the four exceptions: 1) Event handlers (use try/catch), 2) Asynchronous code (e.g. setTimeout or requestAnimationFrame), 3) Server-Side Rendering (SSR), 4) Errors thrown inside the Error Boundary component itself.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Error Boundaries",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "Which of the following errors CANNOT be caught by a React Error Boundary?",
              "options": [
                "Errors thrown inside an asynchronous event handler like onClick",
                "Errors thrown during a child component's render execution",
                "Errors thrown inside a child component's constructor",
                "Errors thrown during Virtual DOM reconciliation of a child"
              ],
              "answer": "Errors thrown inside an asynchronous event handler like onClick",
              "explanation": "Error boundaries only catch errors during rendering, lifecycle methods, and constructors in the tree below them. Event handlers require standard try/catch."
            }
          ],
          "relatedTopics": [
            "React Router & Single Page Application Routing",
            "React Capstone: Real-Time Kanban Task Board"
          ]
        },
        {
          "id": "react-capstone-project",
          "title": "React Capstone: Real-Time Kanban Task Board",
          "slug": "react-capstone-project",
          "aliases": [
            "react-capstone-project",
            "react-capstone",
            "kanban-project"
          ],
          "keywords": [
            "capstone",
            "kanban",
            "project",
            "drag-and-drop",
            "state management",
            "architecture"
          ],
          "courseId": "react",
          "moduleId": "react-mod-routing-capstone",
          "moduleTitle": "Routing, Architecture & Capstone Project",
          "level": "Advanced",
          "order": 3,
          "duration": "30 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "React Component Patterns & Error Boundaries"
          ],
          "objectives": [
            "Architect a complete multi-column Kanban board application in React",
            "Integrate custom hooks, Context API, and immutable state updates",
            "Handle drag-and-drop column transitions and task priority reordering",
            "Persist board state across sessions using localStorage with error boundary protection"
          ],
          "explanation": "In this hands-on capstone project, you combine every skill acquired throughout the React curriculum\u2014JSX, components, props, useState, useEffect, custom hooks, Context API, performance memoization, and error boundaries\u2014to construct a production-ready Kanban Task Management Board. You will architect columnar data structures (Backlog, In Progress, In Review, Done), implement drag-and-drop status changes, build task creation modals, search and filter cards, and persist changes to browser storage.",
          "intuition": "This capstone is your portfolio centerpiece: demonstrating that you can build sophisticated, interactive, resilient frontend applications with clean architecture and modern React design patterns.",
          "syntax": "// Column transition handler pattern\nconst moveTask = (taskId, targetColumnId) => {\n  setBoard(prevBoard => ({\n    ...prevBoard,\n    tasks: prevBoard.tasks.map(t => t.id === taskId ? { ...t, status: targetColumnId } : t)\n  }));\n};",
          "codeExample": {
            "title": "Kanban Board State Reducer & Column Container Architecture",
            "code": "import React, { useState, useMemo } from 'react';\n\nconst INITIAL_TASKS = [\n  { id: 't1', title: 'Implement OAuth Login', column: 'in_progress', priority: 'High' },\n  { id: 't2', title: 'Optimize Bundle with Code Splitting', column: 'backlog', priority: 'Medium' },\n  { id: 't3', title: 'Audit Accessibility (a11y)', column: 'done', priority: 'Low' }\n];\n\nconst COLUMNS = [\n  { id: 'backlog', title: 'Backlog', color: 'border-slate-300' },\n  { id: 'in_progress', title: 'In Progress', color: 'border-amber-400' },\n  { id: 'done', title: 'Done', color: 'border-emerald-500' }\n];\n\nexport function KanbanBoard() {\n  const [tasks, setTasks] = useState(INITIAL_TASKS);\n\n  const handleMove = (taskId, targetColumn) => {\n    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, column: targetColumn } : t));\n  };\n\n  return (\n    <div className=\"p-6 max-w-5xl mx-auto space-y-6\">\n      <header className=\"border-b pb-4 flex justify-between items-center\">\n        <h1 className=\"text-2xl font-bold text-slate-900\">CareerForge Kanban</h1>\n        <span className=\"text-xs font-semibold text-slate-500\">{tasks.length} Total Tasks</span>\n      </header>\n      <div className=\"grid grid-cols-1 md:grid-cols-3 gap-6\">\n        {COLUMNS.map(col => {\n          const colTasks = tasks.filter(t => t.column === col.id);\n          return (\n            <div key={col.id} className={`bg-slate-50 p-4 rounded-xl border-t-4 ${col.color} space-y-3`}>\n              <div className=\"flex justify-between items-center\">\n                <h2 className=\"text-sm font-bold text-slate-800\">{col.title}</h2>\n                <span className=\"text-xs bg-white px-2 py-0.5 rounded-full font-bold text-slate-600 border\">\n                  {colTasks.length}\n                </span>\n              </div>\n              <div className=\"space-y-2 min-h-[160px]\">\n                {colTasks.map(task => (\n                  <div key={task.id} className=\"p-3 bg-white rounded-lg shadow-sm border border-slate-200 space-y-2\">\n                    <div className=\"flex justify-between items-start\">\n                      <h3 className=\"text-sm font-semibold text-slate-800\">{task.title}</h3>\n                      <span className=\"text-[10px] uppercase font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded\">\n                        {task.priority}\n                      </span>\n                    </div>\n                    <div className=\"flex gap-1 pt-1 border-t border-slate-100\">\n                      {COLUMNS.filter(c => c.id !== task.column).map(targetCol => (\n                        <button\n                          key={targetCol.id}\n                          onClick={() => handleMove(task.id, targetCol.id)}\n                          className=\"text-[10px] text-indigo-600 hover:bg-indigo-50 px-1.5 py-0.5 rounded\"\n                        >\n                          \u2192 {targetCol.title}\n                        </button>\n                      ))}\n                    </div>\n                  </div>\n                ))}\n              </div>\n            </div>\n          );\n        })}\n      </div>\n    </div>\n  );\n}",
            "explanation": "Implements clean multi-column state transitions, immutable task movement, and component composition."
          },
          "output": "Interactive Kanban Rendering:\nBacklog (1 task) | In Progress (1 task) | Done (1 task)\nClicking '\u2192 Done' on 'Implement OAuth Login':\nTask moves cleanly into Done column, updating column badge counters dynamically.",
          "howItWorks": [
            "Tasks state is held in the top-level board container.",
            "Each column maps over filtered task slices based on status.",
            "Action buttons trigger immutable update passes updating the target task's column ID.",
            "React re-renders only affected column nodes efficiently."
          ],
          "practicalUse": "Project management tools (Jira, Trello, Linear), agile sprint trackers, and customer support ticket pipelines.",
          "commonMistakes": [
            "Storing duplicate state in child columns instead of keeping a single normalized source of truth in the parent container.",
            "Directly mutating task properties (`task.column = newCol`) instead of returning new object references in `.map()`."
          ],
          "bestPractices": [
            "Keep state normalized by ID for fast lookup and modification.",
            "Encapsulate board actions inside a custom hook (`useKanbanBoard`) or useReducer for complex multi-action boards."
          ],
          "interviewTips": "In frontend architecture interviews, walk through how you would architect a Trello clone: state normalization, drag-and-drop libraries, optimistic UI updates, conflict resolution with WebSockets, and windowing/virtualization for columns with 10,000+ cards.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "React Capstone",
          "codingTopic": "react",
          "quickCheck": [
            {
              "question": "What is the recommended state architecture pattern for a multi-column Kanban board in React?",
              "options": [
                "Maintain a single normalized source of truth for all tasks at the board level and derive column lists via filtering or selectors",
                "Create completely independent state arrays inside every individual column and manually sync them with window global variables",
                "Directly modify HTML DOM elements using document.getElementById",
                "Use a different React root for each column"
              ],
              "answer": "Maintain a single normalized source of truth for all tasks at the board level and derive column lists via filtering or selectors",
              "explanation": "A single source of truth at the board level ensures consistency, simple column transitions, and straightforward persistence."
            }
          ],
          "relatedTopics": [
            "React Component Patterns & Error Boundaries",
            "React Performance Optimization with useMemo & useCallback"
          ]
        }
      ]
    }
  ]
};
