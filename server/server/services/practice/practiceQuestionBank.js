const { TECHNICAL_BANKS } = require("./banks/technicalBanks");
const { ENGINEERING_BANKS } = require("./banks/engineeringBanks");
const { NON_TECH_BANKS, generateDynamicRatio, generateDynamicSimpleInterest } = require("./banks/nonTechBanks");
const { CODING_BANKS } = require("./banks/codingBanks");
const {
  isSemanticDuplicate,
  computeQuestionFingerprint,
} = require("./practiceQuestionUniqueness");

/**
 * Topic normalization and alias resolution
 */
const TOPIC_ALIASES = {
  js: "javascript",
  javascript: "javascript",
  "react.js": "react",
  reactjs: "react",
  react: "react",
  git: "git",
  github: "git",
  api: "apis",
  apis: "apis",
  rest: "apis",
  "rest apis": "apis",
  http: "apis",
  html: "html",
  html5: "html",
  css: "css",
  css3: "css",
  python: "python",
  py: "python",
  sql: "sql",
  mysql: "sql",
  postgres: "sql",
  postgresql: "sql",
  dbms: "dbms",
  "database management systems": "dbms",
  database: "sql",
  docker: "docker",
  containers: "docker",
  "node.js": "node.js",
  nodejs: "node.js",
  node: "node.js",
  mongodb: "mongodb",
  mongo: "mongodb",
  java: "java",
  "operating systems": "operating systems",
  os: "operating systems",
  "computer networks": "computer networks",
  networking: "computer networks",
  networks: "computer networks",
  oop: "oop",
  "object oriented programming": "oop",
  percentage: "percentages",
  percentages: "percentages",
  "profit and loss": "profit and loss",
  "profit & loss": "profit and loss",
  ratio: "ratio",
  ratios: "ratio",
  "ratio and proportion": "ratio",
  averages: "averages",
  average: "averages",
  "time and work": "time and work",
  "time & work": "time and work",
  "time speed distance": "time speed distance",
  "time, speed and distance": "time speed distance",
  "simple interest": "simple interest",
  si: "simple interest",
  "compound interest": "compound interest",
  ci: "compound interest",
  probability: "probability",
  "permutations and combinations": "permutation and combination",
  "permutation and combination": "permutation and combination",
  "number series": "number series",
  "letter series": "letter series",
  "coding-decoding": "coding-decoding",
  "blood relations": "blood relations",
  directions: "directions",
  syllogism: "syllogism",
  syllogisms: "syllogism",
  "seating arrangement": "seating arrangement",
  grammar: "grammar",
  vocabulary: "vocabulary",
  synonyms: "synonyms",
  antonyms: "antonyms",
  "sentence correction": "sentence correction",
  "reading comprehension": "reading comprehension",
  "para jumbles": "para jumbles",
  arrays: "arrays",
  array: "arrays",
  strings: "strings",
  string: "strings",
  "linked lists": "linked lists",
  "linked list": "linked lists",
  stacks: "stacks",
  stack: "stacks",
  queues: "queues",
  queue: "queues",
  recursion: "recursion",
  "two pointers": "two pointers",
};

function normalizeTopicKey(topic) {
  const clean = String(topic || "").trim().toLowerCase();
  return TOPIC_ALIASES[clean] || clean;
}

/**
 * Curated high-yield domain-accurate question bank with unique IDs
 */
const QUESTION_BANK = {
  // ==========================================
  // TECHNICAL: JAVASCRIPT
  // ==========================================
  javascript: [
    {
      questionId: "prac_js_1",
      question: "What is the output of typeof (typeof 1) in JavaScript?",
      options: ["\"number\"", "\"string\"", "\"undefined\"", "\"object\""],
      correctAnswer: "\"string\"",
      explanation: "typeof 1 returns the string 'number'. Then typeof 'number' evaluates to 'string'.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_2",
      question: "Which mechanism prevents variables declared with 'let' and 'const' from being accessed before their lexical declaration?",
      options: ["Temporal Dead Zone (TDZ)", "Execution Stack Overflow", "Garbage Collection Pause", "Asynchronous Event Loop"],
      correctAnswer: "Temporal Dead Zone (TDZ)",
      explanation: "The Temporal Dead Zone is the period between entering scope and the actual variable declaration where accessing let/const variables throws a ReferenceError.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_3",
      question: "What does Promise.all() do when one of the passed promises rejects?",
      options: [
        "Waits for all other promises to settle before rejecting",
        "Immediately rejects with the reason of the first promise that rejected",
        "Resolves with an array containing the error object",
        "Retries the rejected promise automatically up to 3 times"
      ],
      correctAnswer: "Immediately rejects with the reason of the first promise that rejected",
      explanation: "Promise.all has fail-fast behavior: if any input promise rejects, the returned promise immediately rejects with that rejection reason.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_4",
      question: "In JavaScript, what is the key difference between microtasks (e.g., Promise callbacks) and macrotasks (e.g., setTimeout)?",
      options: [
        "Microtasks run in a separate Web Worker thread",
        "The microtask queue is completely drained after each macrotask before the next macrotask runs",
        "Macrotasks have higher execution priority than microtasks",
        "Microtasks cannot access the DOM or closure variables"
      ],
      correctAnswer: "The microtask queue is completely drained after each macrotask before the next macrotask runs",
      explanation: "The JavaScript event loop drains the entire microtask queue immediately following the completion of each macrotask before yielding to the next macrotask or rendering.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_5",
      question: "What will Array.prototype.map() return when called on an array?",
      options: [
        "A mutated original array",
        "A new array containing the results of calling the provided function on every element",
        "A single accumulated value",
        "A boolean indicating whether all elements passed the test"
      ],
      correctAnswer: "A new array containing the results of calling the provided function on every element",
      explanation: "map() creates a brand new array populated with the results of calling the provided callback function on every element in the calling array.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_6",
      question: "How does JavaScript's prototypical inheritance resolve a property lookup on an object?",
      options: [
        "Checks object properties, then traverses its [[Prototype]] chain until found or null is reached",
        "Performs a binary search over global scope variables",
        "Clones all prototype properties directly into the child object on instantiation",
        "Queries the browser rendering engine's symbol table"
      ],
      correctAnswer: "Checks object properties, then traverses its [[Prototype]] chain until found or null is reached",
      explanation: "JavaScript checks the instance own properties first. If not found, it traverses up the __proto__ chain until found or reaching Object.prototype.__proto__ which is null.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_7",
      question: "What is the primary distinction between == (abstract equality) and === (strict equality)?",
      options: [
        "== performs type coercion before comparison; === checks both value and type without coercion",
        "=== converts both operands to strings; == converts to numbers",
        "== can only be used on primitives; === is only for objects",
        "=== creates deep clones before checking reference equality"
      ],
      correctAnswer: "== performs type coercion before comparison; === checks both value and type without coercion",
      explanation: "Strict equality (===) checks value and type equality without coercion, whereas loose equality (==) coerces different types using ECMAScript ToPrimitive/ToNumber rules.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_8",
      question: "What is a closure in JavaScript?",
      options: [
        "A function bundled together with references to its surrounding lexical environment",
        "A method to terminate an ongoing web worker process",
        "A built-in syntax to close unhandled database transactions",
        "A design pattern that eliminates asynchronous callback overhead"
      ],
      correctAnswer: "A function bundled together with references to its surrounding lexical environment",
      explanation: "A closure gives a function access to its outer lexical scope even after that outer function has finished executing and returned.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_9",
      question: "What is the difference between Object.freeze() and Object.seal()?",
      options: [
        "freeze prevents property addition, deletion, and value modification; seal prevents addition and deletion but allows modifying existing writable properties",
        "seal makes all properties immutable; freeze only prevents property deletion",
        "freeze creates a deep clone of the object; seal modifies it in-place",
        "seal is only applicable to arrays; freeze works on all JavaScript objects"
      ],
      correctAnswer: "freeze prevents property addition, deletion, and value modification; seal prevents addition and deletion but allows modifying existing writable properties",
      explanation: "Object.freeze() makes an object completely immutable by marking all existing properties non-writable and non-configurable. Object.seal() allows mutating existing values.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_10",
      question: "How is the 'this' value resolved inside a standard arrow function?",
      options: [
        "It is inherited lexically from the enclosing execution context at the time the function is defined",
        "It dynamically binds to the element that triggered the DOM event",
        "It always refers strictly to the global window or globalThis object",
        "It defaults to null unless explicitly bound with .call() or .apply()"
      ],
      correctAnswer: "It is inherited lexically from the enclosing execution context at the time the function is defined",
      explanation: "In JavaScript, arrow functions do not have their own 'this' binding; they resolve 'this' lexically like any other variable from the enclosing lexical scope.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_11",
      question: "What will the expression [1, 2, 3] + [4, 5, 6] evaluate to in JavaScript?",
      options: [
        "\"1,2,34,5,6\"",
        "[1, 2, 3, 4, 5, 6]",
        "NaN",
        "TypeError: Cannot add two arrays"
      ],
      correctAnswer: "\"1,2,34,5,6\"",
      explanation: "The addition operator triggers toString() on both array operands, resulting in '1,2,3' + '4,5,6', which concatenates into '1,2,34,5,6'.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_12",
      question: "What is the primary memory advantage of using WeakMap over a standard Map?",
      options: [
        "Keys must be objects and are held weakly, allowing them to be garbage-collected if no other references exist",
        "WeakMap automatically compresses serialized JSON payloads",
        "WeakMap values are stored in shared worker memory threads",
        "Keys in a WeakMap are automatically sorted in descending numerical order"
      ],
      correctAnswer: "Keys must be objects and are held weakly, allowing them to be garbage-collected if no other references exist",
      explanation: "WeakMap holds weak references to its key objects, preventing memory leaks when storing metadata about objects that may be destroyed elsewhere.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_13",
      question: "What is the function of the yield* operator in an ES6 generator function?",
      options: [
        "Delegates iteration to another generator or iterable object",
        "Terminates the generator and marks done as true immediately",
        "Pauses generator execution until an asynchronous promise resolves",
        "Converts the generator into a synchronous while loop"
      ],
      correctAnswer: "Delegates iteration to another generator or iterable object",
      explanation: "yield* allows a generator to delegate iteration to another iterable, yielding each value from the target iterable sequentially.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_14",
      question: "What is event delegation in client-side JavaScript?",
      options: [
        "Attaching a single event listener to a parent element to handle events bubbling from its children",
        "Offloading DOM calculations to background Web Workers",
        "Forwarding HTTP events to an external WebSocket proxy",
        "Binding multiple functions to the same button click event"
      ],
      correctAnswer: "Attaching a single event listener to a parent element to handle events bubbling from its children",
      explanation: "Event delegation leverages DOM event bubbling to manage events efficiently on a parent container rather than binding listeners to every individual child node.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_15",
      question: "What happens when Array.prototype.reduce() is called on an empty array without an initialValue?",
      options: [
        "Throws a TypeError: Reduce of empty array with no initial value",
        "Returns undefined without throwing an error",
        "Returns null",
        "Returns an empty array []"
      ],
      correctAnswer: "Throws a TypeError: Reduce of empty array with no initial value",
      explanation: "Calling reduce() on an empty array with no initial value throws a TypeError because there is no accumulator or initial element to process.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_16",
      question: "Why does the expression 0.1 + 0.2 === 0.3 evaluate to false in JavaScript?",
      options: [
        "Due to binary floating-point rounding inaccuracies in the IEEE 754 standard",
        "Because numbers in JavaScript are converted to 32-bit integers during equality comparison",
        "Because 0.3 is automatically parsed as a BigInt primitive",
        "Due to automatic type coercion changing the operands to string representations"
      ],
      correctAnswer: "Due to binary floating-point rounding inaccuracies in the IEEE 754 standard",
      explanation: "In binary IEEE 754 floating-point format, 0.1 and 0.2 cannot be represented with exact precision, yielding approximately 0.30000000000000004.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_17",
      question: "What is the difference between null and undefined in JavaScript?",
      options: [
        "undefined means a variable has been declared but not assigned a value; null represents an intentional absence of any value",
        "null is of type undefined; undefined is of type object",
        "undefined is falsy, while null evaluates to truthy in conditional checks",
        "null can only be assigned to objects; undefined is only for primitive types"
      ],
      correctAnswer: "undefined means a variable has been declared but not assigned a value; null represents an intentional absence of any value",
      explanation: "undefined indicates the default state of unassigned variables or missing arguments, while null is an explicit primitive value assigned to represent intentional emptiness.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_js_18",
      question: "What does the new operator do when executing a constructor function in JavaScript?",
      options: [
        "Creates an empty object, binds its prototype to the constructor, sets 'this' to the new object, and returns it",
        "Clones the constructor's prototype into global memory and executes it as a worker thread",
        "Allocates heap memory directly via the browser V8 engine without prototypical linkage",
        "Instantiates an immutable Proxy object that intercepts all property lookups"
      ],
      correctAnswer: "Creates an empty object, binds its prototype to the constructor, sets 'this' to the new object, and returns it",
      explanation: "The new operator creates a blank object, sets its [[Prototype]] to the constructor's prototype, calls the constructor with 'this' bound to the new instance, and returns it.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_js_19",
      question: "How does structuredClone() improve upon JSON.parse(JSON.stringify(obj)) for deep copying objects?",
      options: [
        "It supports cyclic references, Map, Set, Date, and RegExp instances without loss of fidelity",
        "It executes asynchronously on a background WebAssembly thread",
        "It encrypts the copied object using browser crypto APIs",
        "It converts prototype functions into compiled WebAssembly binaries"
      ],
      correctAnswer: "It supports cyclic references, Map, Set, Date, and RegExp instances without loss of fidelity",
      explanation: "structuredClone uses the HTML structured clone algorithm, preserving cyclic graphs, Dates, Sets, Maps, and typed arrays that JSON serialization breaks or discards.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_js_20",
      question: "Under the hood, how does async/await handle rejected promises?",
      options: [
        "It translates rejections into throw statements that can be caught using standard try...catch blocks",
        "It automatically retries the rejected promise up to 5 times",
        "It ignores rejections and returns null to the calling scope",
        "It writes an unhandledRejection event directly to the browser console without throwing"
      ],
      correctAnswer: "It translates rejections into throw statements that can be caught using standard try...catch blocks",
      explanation: "Awaiting a promise that rejects causes the async function to throw the rejection reason as an exception, seamlessly integrating with standard try/catch flow control.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // TECHNICAL: REACT
  // ==========================================
  react: [
    {
      questionId: "prac_react_1",
      question: "When does React execute the cleanup function returned by a useEffect hook?",
      options: [
        "Only when the entire browser tab is closed",
        "Before the component unmounts and before re-running the effect on subsequent renders",
        "Immediately before the initial render mounts",
        "Synchronously during the DOM reconciliation phase"
      ],
      correctAnswer: "Before the component unmounts and before re-running the effect on subsequent renders",
      explanation: "React runs the cleanup function before the component is removed from the UI (unmount) and prior to running the effect again on dependency changes.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_2",
      question: "Why should 'key' props in dynamic React lists be stable and unique across sibling elements?",
      options: [
        "To allow React to identify which items have changed, been added, or been removed during reconciliation",
        "To enable CSS styling via automatic data attributes",
        "To convert list items into asynchronous Web Workers",
        "To automatically sort items in ascending alphabetical order"
      ],
      correctAnswer: "To allow React to identify which items have changed, been added, or been removed during reconciliation",
      explanation: "Keys give React elements a stable identity across renders, preventing costly re-renders and subtle DOM state bugs during list reordering.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_react_3",
      question: "What is the primary difference between React's useCallback and useMemo hooks?",
      options: [
        "useCallback memoizes a function definition; useMemo memoizes the computed return value of a function",
        "useCallback is only for class components; useMemo is for function components",
        "useMemo runs synchronously on the server; useCallback runs on the client",
        "useCallback triggers re-renders; useMemo prevents DOM updates completely"
      ],
      correctAnswer: "useCallback memoizes a function definition; useMemo memoizes the computed return value of a function",
      explanation: "useCallback(fn, deps) is equivalent to useMemo(() => fn, deps). It caches the function instance to maintain referential equality across renders.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_4",
      question: "How does React 18 automatic batching handle multiple state updates inside asynchronous callbacks (like setTimeout or fetch)?",
      options: [
        "It forces an immediate separate render for every setState call",
        "It batches all state updates together into a single render to optimize performance",
        "It queues updates into localStorage for persistence",
        "It cancels previous state updates if a new update arrives within 100ms"
      ],
      correctAnswer: "It batches all state updates together into a single render to optimize performance",
      explanation: "React 18 introduced automatic batching across timeouts, promises, and native event handlers, combining multiple state updates into one render pass.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_react_5",
      question: "What happens when you update state in React using the updater function syntax: setCount(prev => prev + 1)?",
      options: [
        "It guarantees access to the most pending/current state value avoiding stale closure race conditions",
        "It triggers a synchronous blocking reload of the entire DOM tree",
        "It writes the new value directly to a global Redux store",
        "It skips component re-rendering entirely"
      ],
      correctAnswer: "It guarantees access to the most pending/current state value avoiding stale closure race conditions",
      explanation: "Functional updates ensure you compute the next state based on the latest queued state rather than a stale closure value from the render scope.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_6",
      question: "What is the primary purpose of React.memo?",
      options: [
        "A higher-order component that skips rendering a component if its props have not changed",
        "A hook to persist component state in local browser storage",
        "A utility to memoize Redux selector dispatches across routes",
        "A method to preload asynchronous CSS stylesheets during hydration"
      ],
      correctAnswer: "A higher-order component that skips rendering a component if its props have not changed",
      explanation: "React.memo is a performance optimization that wraps a functional component, memoizing its output and skipping re-renders when incoming props remain shallowly equal.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_7",
      question: "When should useRef be chosen over useState in a React component?",
      options: [
        "When you need to store mutable values that do not trigger a visual re-render upon mutation",
        "When you need to render dynamic text directly to the DOM tree",
        "When persisting global authenticated user sessions across tabs",
        "When defining component prop types for build-time verification"
      ],
      correctAnswer: "When you need to store mutable values that do not trigger a visual re-render upon mutation",
      explanation: "useRef returns a mutable object whose .current property can be updated without triggering a re-render, making it ideal for DOM nodes, timer IDs, and previous values.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_react_8",
      question: "What is the key timing distinction between useLayoutEffect and useEffect?",
      options: [
        "useLayoutEffect runs synchronously immediately after DOM mutations before the browser paints; useEffect runs asynchronously after paint",
        "useEffect runs on the server; useLayoutEffect runs exclusively on mobile devices",
        "useLayoutEffect cannot access ref objects; useEffect can",
        "useEffect fires before state is updated; useLayoutEffect fires after state is discarded"
      ],
      correctAnswer: "useLayoutEffect runs synchronously immediately after DOM mutations before the browser paints; useEffect runs asynchronously after paint",
      explanation: "useLayoutEffect fires synchronously after all DOM mutations so you can read layout and synchronously re-render before the browser has a chance to paint, preventing visual flicker.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_react_9",
      question: "What architectural problem does React Context primarily address?",
      options: [
        "Eliminating prop drilling by sharing data across deeply nested components without manual prop passing",
        "Replacing relational database queries with browser-side storage",
        "Compressing image assets before sending them across HTTP connections",
        "Enforcing strict TypeScript type validation at runtime in production"
      ],
      correctAnswer: "Eliminating prop drilling by sharing data across deeply nested components without manual prop passing",
      explanation: "React Context provides a mechanism to pass data through the component tree without having to pass props down manually at every intermediate level.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_react_10",
      question: "What types of errors can a React Error Boundary catch?",
      options: [
        "Errors during rendering, in lifecycle methods, and in constructors of components in its child tree",
        "Asynchronous errors inside setTimeout callbacks and promise rejections",
        "Server-side compilation syntax errors during webpack builds",
        "Event handler errors thrown inside onClick callbacks"
      ],
      correctAnswer: "Errors during rendering, in lifecycle methods, and in constructors of components in its child tree",
      explanation: "Error boundaries catch JavaScript errors anywhere in their child component tree during rendering, lifecycle methods, and constructors, but do not catch event handlers or async code.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_react_11",
      question: "Why must React hooks only be invoked at the top level of a functional component?",
      options: [
        "To guarantee that hooks are executed in the exact same order on every render for state index matching",
        "To prevent JavaScript memory leaks in browser V8 garbage collection",
        "Because JavaScript closures are incapable of running inside conditional statements",
        "To enable server-side web workers to parse hook definitions ahead of time"
      ],
      correctAnswer: "To guarantee that hooks are executed in the exact same order on every render for state index matching",
      explanation: "React relies on the call order of hooks to link internal fiber state cells with the corresponding hook calls across successive render passes.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_12",
      question: "What is hydration in the context of React Server-Side Rendering (SSR)?",
      options: [
        "The process of attaching event listeners and React state logic to server-rendered static HTML in the browser",
        "Pre-fetching image assets before rendering client components",
        "Injecting CSS variables into the browser root document",
        "Compressing HTML payloads before sending them over the wire"
      ],
      correctAnswer: "The process of attaching event listeners and React state logic to server-rendered static HTML in the browser",
      explanation: "Hydration takes existing server-rendered HTML markup in the browser and attaches React event handlers and component lifecycle state to make it interactive.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_13",
      question: "What does the startTransition API do in React 18?",
      options: [
        "Marks non-urgent state updates that can be interrupted by higher-priority urgent user inputs (like typing)",
        "Animates CSS keyframe transitions between routed page views",
        "Converts synchronous components into background Web Workers",
        "Forces an immediate blocking re-render of all mounted components"
      ],
      correctAnswer: "Marks non-urgent state updates that can be interrupted by higher-priority urgent user inputs (like typing)",
      explanation: "startTransition lets developers mark specific state updates as transitions, keeping the user interface responsive during heavy computational renders.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_react_14",
      question: "What is the purpose of React.forwardRef?",
      options: [
        "Allows a component to receive a ref and pass it down to a child DOM node or component",
        "Automatically redirects unauthenticated users to a login route",
        "Clones an existing DOM node into an offscreen canvas",
        "Caches previous component state in browser session storage"
      ],
      correctAnswer: "Allows a component to receive a ref and pass it down to a child DOM node or component",
      explanation: "React.forwardRef creates a component that can pass along a ref it receives to a child element further down in the DOM hierarchy.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_react_15",
      question: "What occurs if you directly mutate state in React (e.g. user.name = 'Alice') without calling the state setter?",
      options: [
        "React will not detect the change and will not trigger a re-render, leading to stale UI and synchronization bugs",
        "React will immediately throw a fatal runtime ReferenceError",
        "The browser will reload the entire window automatically",
        "React will roll back the mutation to the initial state value"
      ],
      correctAnswer: "React will not detect the change and will not trigger a re-render, leading to stale UI and synchronization bugs",
      explanation: "React relies on object referential identity comparisons in setState to schedule re-renders; direct mutation changes values without notifying React's scheduler.",
      difficulty: "easy",
      category: "technical",
    },
  ],

  // ==========================================
  // TECHNICAL: GIT
  // ==========================================
  git: [
    {
      questionId: "prac_git_1",
      question: "What is the primary difference between 'git merge' and 'git rebase'?",
      options: [
        "'git merge' preserves commit history branch points with a merge commit; 'git rebase' rewrites history linearly on top of the base branch",
        "'git merge' deletes remote branches; 'git rebase' creates local tags",
        "'git rebase' can only be used on GitHub; 'git merge' is local only",
        "'git merge' resets uncommitted changes; 'git rebase' stashes them automatically"
      ],
      correctAnswer: "'git merge' preserves commit history branch points with a merge commit; 'git rebase' rewrites history linearly on top of the base branch",
      explanation: "Merging combines branches with a dedicated merge commit preserving historical topology. Rebasing replays commits on top of another tip, producing a clean linear history.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_2",
      question: "Which Git command allows you to temporarily save modified, tracked files without creating a formal commit?",
      options: ["git stash", "git freeze", "git pause", "git archive"],
      correctAnswer: "git stash",
      explanation: "git stash takes your uncommitted changes (both staged and unstaged) and saves them on a stack of unfinished changes that you can reapply later.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_git_3",
      question: "What does 'git cherry-pick <commit-hash>' do?",
      options: [
        "Applies the changes from an existing specific commit onto the current branch",
        "Deletes the specified commit from the remote repository",
        "Reverts all commits made by a specific author",
        "Compares two branches and outputs a visual diff"
      ],
      correctAnswer: "Applies the changes from an existing specific commit onto the current branch",
      explanation: "git cherry-pick applies the exact diff introduced by a single commit from another branch into your current active working branch.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_4",
      question: "How do you undo the most recent commit in Git while keeping your changes staged in the index?",
      options: [
        "git reset --soft HEAD~1",
        "git reset --hard HEAD~1",
        "git revert HEAD --no-edit",
        "git clean -fd"
      ],
      correctAnswer: "git reset --soft HEAD~1",
      explanation: "--soft moves the HEAD reference back by one commit while leaving all modified files staged in the index ready for a new commit.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_5",
      question: "What is the purpose of a .gitignore file in a project repository?",
      options: [
        "Specifies intentionally untracked files and patterns that Git should ignore",
        "Encrypts confidential repository passwords",
        "Automatically compresses image assets before commit",
        "Configures remote SSH deployment keys"
      ],
      correctAnswer: "Specifies intentionally untracked files and patterns that Git should ignore",
      explanation: ".gitignore tells Git which files, build artifacts (e.g. node_modules, .env), and temporary directories to exclude from tracking.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_git_6",
      question: "What does git reflog record in a Git repository?",
      options: [
        "A chronological log of all reference changes to local HEAD and branch tips, enabling recovery of deleted commits",
        "A list of remote contributors with their verified PGP signing keys",
        "The network transmission logs of git push operations",
        "The complete history of all pull request comments on GitHub"
      ],
      correctAnswer: "A chronological log of all reference changes to local HEAD and branch tips, enabling recovery of deleted commits",
      explanation: "git reflog keeps track of where HEAD and branch references have pointed over time, allowing developers to recover commits lost due to reset, rebase, or branch deletion.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_git_7",
      question: "What is the difference between git fetch and git pull?",
      options: [
        "git fetch downloads remote changes without modifying your local working tree; git pull fetches and immediately merges into the active branch",
        "git fetch requires root administrator privileges; git pull does not",
        "git pull only downloads tags; git fetch downloads branches",
        "git fetch deletes orphaned branches; git pull creates local branches"
      ],
      correctAnswer: "git fetch downloads remote changes without modifying your local working tree; git pull fetches and immediately merges into the active branch",
      explanation: "git fetch updates remote tracking branches safely without touching local working files, whereas git pull runs git fetch followed by git merge.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_git_8",
      question: "What does it mean when Git is in a 'detached HEAD' state?",
      options: [
        "HEAD points directly to a specific commit hash rather than to a named branch reference",
        "The repository has lost connectivity to the remote origin server",
        "The git index file is corrupt and cannot stage new commits",
        "A merge conflict has aborted and left unstaged binary diffs"
      ],
      correctAnswer: "HEAD points directly to a specific commit hash rather than to a named branch reference",
      explanation: "A detached HEAD occurs when checking out a specific commit, tag, or remote branch directly. New commits made here will not belong to any branch unless a new branch is created.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_9",
      question: "How can you squash the last three commits into a single commit using Git?",
      options: [
        "Run git rebase -i HEAD~3 and mark the second and third commits with 'squash' or 's'",
        "Execute git commit --squash 3",
        "Run git merge --squash origin/main",
        "Delete the .git/HEAD file and re-initialize the repository"
      ],
      correctAnswer: "Run git rebase -i HEAD~3 and mark the second and third commits with 'squash' or 's'",
      explanation: "Interactive rebase (git rebase -i HEAD~3) allows modifying commit history, where changing 'pick' to 'squash' merges commits into the preceding commit.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_10",
      question: "What information does the command 'git blame <filename>' display?",
      options: [
        "Line-by-line attribution displaying the commit hash, author, and timestamp of the last modification for each line",
        "A list of merge conflicts introduced by the current pull request",
        "The commit comments with the highest number of code review rejections",
        "A summary of security vulnerabilities found in the specified file"
      ],
      correctAnswer: "Line-by-line attribution displaying the commit hash, author, and timestamp of the last modification for each line",
      explanation: "git blame inspects a specified file and outputs each line of code alongside the commit author, date, and commit SHA that introduced it.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_git_11",
      question: "What is the primary effect of the command 'git commit --amend'?",
      options: [
        "Combines staged changes with the previous commit, updating its content and optionally its commit message",
        "Reverts the last commit and creates a new branch",
        "Deletes the last commit permanently from remote history",
        "Pushes the current branch to origin with force lease permissions"
      ],
      correctAnswer: "Combines staged changes with the previous commit, updating its content and optionally its commit message",
      explanation: "git commit --amend modifies the tip commit of the current branch by incorporating newly staged changes without creating a new separate commit.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_git_12",
      question: "What is the primary use case of the 'git bisect' tool?",
      options: [
        "Automating binary search across commit history to identify the exact commit that introduced a regression bug",
        "Splitting a monolithic repository into two independent submodules",
        "Dividing large binary assets into multi-part Git LFS chunks",
        "Resolving complex three-way merge conflicts automatically"
      ],
      correctAnswer: "Automating binary search across commit history to identify the exact commit that introduced a regression bug",
      explanation: "git bisect uses binary search between a known good commit and a bad commit, checking out intermediate commits to isolate the exact commit that broke the code.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_git_13",
      question: "What does the command 'git clean -fd' do?",
      options: [
        "Forcefully removes all untracked files and untracked directories from the working tree",
        "Deletes remote branches that have already been merged into main",
        "Purges all stashed entries from the git stash list",
        "Cleans up dangling git objects in local garbage collection"
      ],
      correctAnswer: "Forcefully removes all untracked files and untracked directories from the working tree",
      explanation: "git clean removes untracked files from the working tree. The -f flag forces deletion, and -d includes untracked directories.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_14",
      question: "What does the '--no-ff' option do when executing 'git merge'?",
      options: [
        "Enforces the creation of a merge commit even if a fast-forward merge would have been possible",
        "Prevents merge commits from being pushed to remote repositories",
        "Disables fast-forwarding on the remote GitHub branch",
        "Ignores whitespace differences when resolving merge conflicts"
      ],
      correctAnswer: "Enforces the creation of a merge commit even if a fast-forward merge would have been possible",
      explanation: "--no-ff guarantees that Git will always create a new merge commit object, retaining the explicit history and grouped identity of the feature branch.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_git_15",
      question: "How does Git internally track file renames?",
      options: [
        "Git does not store explicit rename metadata; it infers renames dynamically by analyzing content hash similarity between deleted and created files",
        "Git maintains a dedicated renames.json table inside the .git directory",
        "Git updates an internal inode lookup table in the operating system",
        "Git modifies the file header with a persistent UUID tracking attribute"
      ],
      correctAnswer: "Git does not store explicit rename metadata; it infers renames dynamically by analyzing content hash similarity between deleted and created files",
      explanation: "Git stores content as snapshots of trees and blobs. Renames are detected dynamically during diff, log, and merge operations based on content similarity heuristics.",
      difficulty: "hard",
      category: "technical",
    },
  ],

  // ==========================================
  // TECHNICAL: APIS / REST / HTTP
  // ==========================================
  apis: [
    {
      questionId: "prac_apis_1",
      question: "Which HTTP status code should a REST API return when a request succeeds and creates a new resource?",
      options: ["200 OK", "201 Created", "204 No Content", "302 Found"],
      correctAnswer: "201 Created",
      explanation: "HTTP 201 Created indicates that the request succeeded and resulted in the creation of one or more new resources.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_2",
      question: "What is the primary difference between HTTP PUT and HTTP PATCH methods?",
      options: [
        "PUT replaces the entire target resource with the payload; PATCH applies partial modifications",
        "PUT is read-only; PATCH can delete resources",
        "PATCH is always idempotent; PUT is never idempotent",
        "PUT is only used over HTTP/1.1; PATCH requires HTTP/2"
      ],
      correctAnswer: "PUT replaces the entire target resource with the payload; PATCH applies partial modifications",
      explanation: "PUT is idempotent and replaces the complete resource representation. PATCH applies delta/partial updates to existing fields.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_apis_3",
      question: "What does the HTTP 429 status code signify to a client application?",
      options: [
        "Too Many Requests (Rate limit exceeded)",
        "Unauthorized Access",
        "Internal Database Timeout",
        "Payload Too Large"
      ],
      correctAnswer: "Too Many Requests (Rate limit exceeded)",
      explanation: "429 Too Many Requests indicates the user has sent too many requests in a given amount of time ('rate limiting').",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_4",
      question: "What is the purpose of an HTTP Preflight OPTIONS request in Cross-Origin Resource Sharing (CORS)?",
      options: [
        "To verify whether the server permits the actual cross-origin request method and headers before sending it",
        "To download the server's SSL certificate for encryption verification",
        "To establish a persistent WebSocket connection",
        "To authenticate user credentials via basic auth"
      ],
      correctAnswer: "To verify whether the server permits the actual cross-origin request method and headers before sending it",
      explanation: "Browsers automatically send an OPTIONS preflight request for non-simple cross-origin requests to check Access-Control-Allow-* headers before initiating the actual request.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_apis_5",
      question: "What is the defining characteristic of an idempotent HTTP method?",
      options: [
        "Making multiple identical requests produces the exact same server side-effects as making a single request",
        "The request never returns an HTTP error code",
        "The method requires SSL/TLS client certificates for every call",
        "The response payload is guaranteed to be cached in the browser for at least 1 hour"
      ],
      correctAnswer: "Making multiple identical requests produces the exact same server side-effects as making a single request",
      explanation: "Idempotency means that performing the operation N times produces the exact same resulting state on the server as performing it once (e.g. GET, PUT, DELETE).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_apis_6",
      question: "Which HTTP status code represents a resource that has been permanently moved to a new URI?",
      options: ["301 Moved Permanently", "302 Found", "304 Not Modified", "307 Temporary Redirect"],
      correctAnswer: "301 Moved Permanently",
      explanation: "HTTP 301 Moved Permanently signifies that the target resource has been assigned a new permanent URI, prompting search engines and clients to update their links.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_7",
      question: "What are the three components that make up a standard JSON Web Token (JWT)?",
      options: [
        "Header, Payload, and Signature separated by dots",
        "Username, Password, and Salt separated by colons",
        "Public Key, Private Key, and Nonce separated by hyphens",
        "Session ID, Cookie Hash, and Expiration Timestamp"
      ],
      correctAnswer: "Header, Payload, and Signature separated by dots",
      explanation: "A JWT consists of three Base64URL-encoded parts: Header (algorithm & token type), Payload (claims), and Signature (cryptographic hash).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_8",
      question: "What is the purpose of the ETag HTTP response header in web APIs?",
      options: [
        "Provides a unique entity tag/version identifier for conditional caching and optimistic concurrency control",
        "Specifies the encryption cipher used for the SSL handshake",
        "Defines the client IP address allowed to access the route",
        "Limits the rate of incoming concurrent WebSocket connections"
      ],
      correctAnswer: "Provides a unique entity tag/version identifier for conditional caching and optimistic concurrency control",
      explanation: "ETags allow clients to send 'If-None-Match' or 'If-Match' headers to validate whether a cached representation is fresh or prevent mid-air collision updates.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_apis_9",
      question: "What is the primary security benefit of marking an authentication cookie with the 'HttpOnly' attribute?",
      options: [
        "Prevents client-side scripts from reading the cookie via document.cookie, mitigating XSS token theft",
        "Encrypts the cookie payload on the client machine using AES-256",
        "Blocks the cookie from being sent over non-HTTPS connections",
        "Forces the browser to delete the cookie after exactly 15 minutes"
      ],
      correctAnswer: "Prevents client-side scripts from reading the cookie via document.cookie, mitigating XSS token theft",
      explanation: "HttpOnly instructs browsers that the cookie must not be accessible through client-side scripting APIs, defending against Cross-Site Scripting (XSS) credential exfiltration.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_apis_10",
      question: "What is the fundamental difference between HTTP 401 Unauthorized and HTTP 403 Forbidden?",
      options: [
        "401 signifies that authentication credentials are missing or invalid; 403 means the identity is known but lacks required permissions",
        "401 applies to mobile clients; 403 applies to desktop browsers",
        "401 is a server error; 403 is a client DNS error",
        "403 requires payment; 401 requires rate limit backoff"
      ],
      correctAnswer: "401 signifies that authentication credentials are missing or invalid; 403 means the identity is known but lacks required permissions",
      explanation: "401 indicates unauthenticated (who are you?). 403 indicates unauthorized/forbidden (we know who you are, but you cannot access this resource).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_11",
      question: "What is the primary architectural difference between REST and GraphQL APIs?",
      options: [
        "REST uses multiple resource-specific endpoints returning fixed payloads; GraphQL uses a single endpoint where clients request exact fields",
        "REST only supports XML payloads; GraphQL only supports binary protobufs",
        "GraphQL does not support HTTP POST requests; REST does",
        "REST is strictly synchronous; GraphQL cannot handle relational database queries"
      ],
      correctAnswer: "REST uses multiple resource-specific endpoints returning fixed payloads; GraphQL uses a single endpoint where clients request exact fields",
      explanation: "In REST, endpoints define fixed response structures, often leading to over-fetching or under-fetching. GraphQL lets clients declare exactly what fields they need.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_apis_12",
      question: "What does the HTTP 503 Service Unavailable status code convey to a client?",
      options: [
        "The server is currently unable to handle the request due to temporary overload or maintenance",
        "The requested URL path does not exist on the origin server",
        "The client submitted an invalid JSON body that failed schema validation",
        "The gateway timed out waiting for an upstream microservice"
      ],
      correctAnswer: "The server is currently unable to handle the request due to temporary overload or maintenance",
      explanation: "503 indicates that the server is currently unable to handle the request due to a temporary condition, which will be alleviated after some delay.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_13",
      question: "What is the effect of the 'Cache-Control: no-cache' header directive?",
      options: [
        "Forces caches to validate the request with the origin server before serving a cached copy",
        "Completely forbids any cache from storing the response in memory or disk",
        "Sets the cache expiration timer to exactly zero seconds",
        "Caches the response exclusively in browser memory but not on CDN edge nodes"
      ],
      correctAnswer: "Forces caches to validate the request with the origin server before serving a cached copy",
      explanation: "'no-cache' means a cache may store the response, but must first submit a validation request to the origin server before serving it. (Contrast with 'no-store').",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_apis_14",
      question: "What is a Webhook primarily designed for in API architectures?",
      options: [
        "Enabling event-driven notifications from a service provider to a consumer's HTTP callback URL in real-time",
        "Scanning API endpoints for SQL injection vulnerabilities",
        "Establishing bidirectional full-duplex TCP socket communication",
        "Automating database schema migrations across microservices"
      ],
      correctAnswer: "Enabling event-driven notifications from a service provider to a consumer's HTTP callback URL in real-time",
      explanation: "Webhooks allow systems to push real-time event notifications to external subscriber URLs, avoiding continuous polling.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_apis_15",
      question: "Which HTTP header is standard for transmitting bearer tokens in authenticated API requests?",
      options: [
        "Authorization: Bearer <token>",
        "X-Authentication-Token: <token>",
        "Proxy-Authenticate: <token>",
        "Authenticate-Bearer: <token>"
      ],
      correctAnswer: "Authorization: Bearer <token>",
      explanation: "RFC 6750 specifies that OAuth 2.0 bearer tokens should be sent in the standard HTTP 'Authorization' request header using the 'Bearer' authentication scheme.",
      difficulty: "easy",
      category: "technical",
    },
  ],

  // ==========================================
  // TECHNICAL: SQL & DATABASES
  // ==========================================
  sql: [
    {
      questionId: "prac_sql_1",
      question: "What is the primary difference between WHERE and HAVING clauses in SQL?",
      options: [
        "WHERE filters rows before aggregation; HAVING filters aggregated group results after GROUP BY",
        "WHERE is only used with JOINs; HAVING is only for subqueries",
        "HAVING is faster than WHERE on indexed columns",
        "WHERE cannot be used with SELECT statements"
      ],
      correctAnswer: "WHERE filters rows before aggregation; HAVING filters aggregated group results after GROUP BY",
      explanation: "WHERE applies row-level predicate filters before grouping occurs, while HAVING filters the summary rows generated by GROUP BY / aggregate functions.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_2",
      question: "What does an INNER JOIN between two database tables return?",
      options: [
        "Only rows where there is a match in both joined tables based on the join condition",
        "All rows from both tables including non-matching null rows",
        "All rows from the left table and matching rows from the right table",
        "A Cartesian product of all rows without filtering"
      ],
      correctAnswer: "Only rows where there is a match in both joined tables based on the join condition",
      explanation: "INNER JOIN selects records that have matching values in both tables according to the ON predicate.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_3",
      question: "In database normalization, what does Third Normal Form (3NF) strictly require?",
      options: [
        "The table is in 2NF and has no transitive dependencies (non-key attributes depend only on the primary key)",
        "Every column must store JSON arrays",
        "All foreign keys must point to a single global lookup table",
        "The table must not contain any indexed primary keys"
      ],
      correctAnswer: "The table is in 2NF and has no transitive dependencies (non-key attributes depend only on the primary key)",
      explanation: "3NF requires 2NF plus no non-prime attribute being transitively dependent on any candidate key ('every non-key depends on the key, the whole key, and nothing but the key').",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_sql_4",
      question: "What do the four properties of the ACID transaction model stand for?",
      options: [
        "Atomicity, Consistency, Isolation, Durability",
        "Asynchronous, Concurrent, Indexed, Distributed",
        "Authentication, Cryptography, Integrity, Decryption",
        "Aggregation, Clustering, Ingestion, Partitioning"
      ],
      correctAnswer: "Atomicity, Consistency, Isolation, Durability",
      explanation: "ACID guarantees that database transactions are processed reliably: Atomic (all or nothing), Consistent (valid state transitions), Isolated (concurrent independence), and Durable (persisted).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_5",
      question: "What is the structural difference between a clustered index and a non-clustered index?",
      options: [
        "A clustered index defines the physical order of table data on disk; a non-clustered index is a separate structure holding pointers to table rows",
        "Non-clustered indexes can only be created on primary keys",
        "A table can have multiple clustered indexes, but only one non-clustered index",
        "Clustered indexes are stored in RAM; non-clustered indexes are stored in log files"
      ],
      correctAnswer: "A clustered index defines the physical order of table data on disk; a non-clustered index is a separate structure holding pointers to table rows",
      explanation: "Since data rows can only be sorted physically in one way, a table can have only one clustered index. Non-clustered indexes maintain a B-tree pointing to row locators.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_6",
      question: "What does the SQL COALESCE() function return when given a list of arguments?",
      options: [
        "The first non-null expression in its argument list",
        "The arithmetic sum of all numeric arguments",
        "A boolean indicating if all arguments are null",
        "The maximum value among all provided expressions"
      ],
      correctAnswer: "The first non-null expression in its argument list",
      explanation: "COALESCE(val1, val2, ...) evaluates arguments in order and returns the first non-null value, or null if all arguments evaluate to null.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_7",
      question: "What is SQL Injection, and what is the primary defensive measure against it?",
      options: [
        "An attack where user input manipulates query structure; prevented by using parameterized queries / prepared statements",
        "A buffer overflow bug; prevented by increasing database connection pool size",
        "A denial-of-service attack; prevented by configuring web application firewalls",
        "A cross-site scripting attack; prevented by validating cookie domains"
      ],
      correctAnswer: "An attack where user input manipulates query structure; prevented by using parameterized queries / prepared statements",
      explanation: "SQL injection occurs when untrusted input is concatenated directly into SQL text. Parameterized queries treat parameters as literal data rather than executable SQL.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_8",
      question: "What will a LEFT JOIN produce for rows in the left table that have no matching records in the right table?",
      options: [
        "The left table columns with NULL values populated for all right table columns",
        "Those rows will be omitted entirely from the query output",
        "An error indicating foreign key constraint violation",
        "Empty string values replacing all table columns"
      ],
      correctAnswer: "The left table columns with NULL values populated for all right table columns",
      explanation: "A LEFT JOIN preserves all rows from the left table; unmatched right table columns are filled with NULLs.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_9",
      question: "What is the primary trade-off when adding indexes to relational database tables?",
      options: [
        "Significantly speeds up read SELECT queries at the cost of additional disk storage and slower write (INSERT/UPDATE/DELETE) performance",
        "Decreases storage usage but causes table locking deadlocks",
        "Eliminates the need for foreign key constraints but limits row count",
        "Prevents SQL injection but disables aggregate functions"
      ],
      correctAnswer: "Significantly speeds up read SELECT queries at the cost of additional disk storage and slower write (INSERT/UPDATE/DELETE) performance",
      explanation: "Indexes accelerate query retrieval via tree lookups, but every write operation requires the database engine to update the underlying index trees.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_10",
      question: "What is the main operational difference between DELETE and TRUNCATE in SQL?",
      options: [
        "DELETE removes rows one by one with individual transaction log entries and can take a WHERE clause; TRUNCATE deallocates data pages quickly without WHERE filtering",
        "TRUNCATE can be rolled back; DELETE operations are always permanent and irreversible",
        "DELETE drops the table schema; TRUNCATE preserves the table schema",
        "TRUNCATE is a DML command; DELETE is a DDL command"
      ],
      correctAnswer: "DELETE removes rows one by one with individual transaction log entries and can take a WHERE clause; TRUNCATE deallocates data pages quickly without WHERE filtering",
      explanation: "DELETE is a logged DML operation that allows filtering. TRUNCATE is a DDL operation that resets high watermarks by deallocating pages, making it much faster for clearing tables.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_sql_11",
      question: "What constitutes a database deadlock situation?",
      options: [
        "Two or more transactions are blocked indefinitely because each holds a lock on a resource that another transaction needs",
        "The database storage disk runs completely out of available space",
        "A query times out because an index was unexpectedly dropped",
        "The database administrator terminates an idle connection thread"
      ],
      correctAnswer: "Two or more transactions are blocked indefinitely because each holds a lock on a resource that another transaction needs",
      explanation: "A deadlock is a cyclical dependency where transaction A waits for a resource locked by transaction B, and transaction B waits for a resource locked by transaction A.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_12",
      question: "In relational schema design, what does a Foreign Key constraint enforce?",
      options: [
        "Referential integrity by ensuring values in the referencing column correspond to existing primary keys in the referenced table",
        "Unique constraint enforcement across multiple tables simultaneously",
        "Automatic encryption of sensitive foreign currency figures",
        "Automatic partitioning of tables across multiple database nodes"
      ],
      correctAnswer: "Referential integrity by ensuring values in the referencing column correspond to existing primary keys in the referenced table",
      explanation: "Foreign keys prevent invalid data entry by enforcing referential integrity between related entities, preventing orphaned child records.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_13",
      question: "What is a Common Table Expression (CTE) defined using the WITH clause?",
      options: [
        "A temporary named result set defined within the lexical scope of a single SELECT, INSERT, UPDATE, or DELETE statement",
        "A persistent table that survives database restarts",
        "A stored procedure compiled into machine code for fast execution",
        "A database user role configured with read-only permissions"
      ],
      correctAnswer: "A temporary named result set defined within the lexical scope of a single SELECT, INSERT, UPDATE, or DELETE statement",
      explanation: "A CTE is a temporary named result set that simplifies complex joins and subqueries, and can be used recursively for hierarchical data.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_sql_14",
      question: "What is the difference between UNION and UNION ALL in SQL queries?",
      options: [
        "UNION eliminates duplicate rows from combined result sets; UNION ALL keeps all rows including duplicates and is faster",
        "UNION ALL only combines rows from identical database schemas; UNION works across distinct databases",
        "UNION is asynchronous; UNION ALL is synchronous",
        "UNION ALL sorts output alphabetically; UNION outputs in random order"
      ],
      correctAnswer: "UNION eliminates duplicate rows from combined result sets; UNION ALL keeps all rows including duplicates and is faster",
      explanation: "UNION performs a distinct sort/hash operation to discard duplicates, while UNION ALL simply appends results together without deduping overhead.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_sql_15",
      question: "What is the purpose of the SQL GROUP BY clause?",
      options: [
        "Groups rows sharing the same values in specified columns into summary rows for aggregate calculations (e.g. COUNT, SUM, AVG)",
        "Sorts the final result set in ascending or descending sequence",
        "Combines tables based on primary key foreign key relationships",
        "Limits the number of returned rows to a specified pagination offset"
      ],
      correctAnswer: "Groups rows sharing the same values in specified columns into summary rows for aggregate calculations (e.g. COUNT, SUM, AVG)",
      explanation: "GROUP BY summarizes rows that have matching values into groups, enabling aggregate functions to compute values per group.",
      difficulty: "easy",
      category: "technical",
    },
  ],

  // ==========================================
  // TECHNICAL: PYTHON (15 Questions)
  // ==========================================
  python: [
    {
      questionId: "prac_py_1",
      question: "What is the fundamental difference between a Python list and a Python tuple?",
      options: [
        "Lists are mutable sequences; tuples are immutable sequences",
        "Tuples can only store integers; lists store any data type",
        "Lists use parentheses (); tuples use square brackets []",
        "Tuples are executed asynchronously in multi-threaded runtime"
      ],
      correctAnswer: "Lists are mutable sequences; tuples are immutable sequences",
      explanation: "Lists can be modified in-place after creation (mutable), whereas tuples cannot be modified once created (immutable), making them hashable and memory-efficient.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_2",
      question: "What is the Global Interpreter Lock (GIL) in CPython?",
      options: [
        "A mutex mechanism that allows only one native thread to execute Python bytecode at a time",
        "A security sandbox that prevents arbitrary file system writes",
        "A memory management algorithm that compiles Python into C code",
        "A database lock that synchronizes SQLite transactions across processes"
      ],
      correctAnswer: "A mutex mechanism that allows only one native thread to execute Python bytecode at a time",
      explanation: "The GIL protects CPython memory management by ensuring only one thread executes Python bytecode at any given moment, limiting CPU-bound multi-threading performance.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_3",
      question: "What is a Python generator, and what keyword defines its iterative behavior?",
      options: [
        "A function that produces a sequence of values lazily on demand using the yield keyword",
        "A class that inherits from threading.Thread using the run keyword",
        "A decorator that compiles functions into Cython using the cdef keyword",
        "A built-in module that generates pseudorandom numbers using the seed keyword"
      ],
      correctAnswer: "A function that produces a sequence of values lazily on demand using the yield keyword",
      explanation: "Generators use the yield keyword to yield values one by one, preserving execution state between calls and saving substantial memory on large datasets.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_4",
      question: "What do *args and **kwargs represent in a Python function signature?",
      options: [
        "*args accepts variable positional arguments as a tuple; **kwargs accepts variable keyword arguments as a dictionary",
        "*args unpacks pointers; **kwargs unpacks double-precision floating points",
        "*args is for required parameters; **kwargs is for optional boolean flags",
        "*args executes on the main thread; **kwargs runs on worker threads"
      ],
      correctAnswer: "*args accepts variable positional arguments as a tuple; **kwargs accepts variable keyword arguments as a dictionary",
      explanation: "*args allows a function to accept any number of positional arguments bundled in a tuple; **kwargs captures arbitrary keyword arguments in a dict.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_5",
      question: "How does Python's 'is' operator differ from the '==' operator?",
      options: [
        "'is' checks object identity (whether operands share the exact same memory address); '==' checks value equality",
        "'is' is for string comparisons; '==' is strictly for numbers",
        "'==' performs type casting; 'is' does not perform type casting",
        "'is' evaluates truthiness in boolean context; '==' returns integers"
      ],
      correctAnswer: "'is' checks object identity (whether operands share the exact same memory address); '==' checks value equality",
      explanation: "'is' checks whether id(a) == id(b) (same object reference in memory), while '==' invokes the __eq__ method to compare values.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_6",
      question: "What is a Python decorator?",
      options: [
        "A callable that takes another function as an argument, extends or alters its behavior without modifying it directly, and returns a function",
        "A graphical styling widget in Tkinter desktop applications",
        "A class method that overrides private instance variables",
        "A docstring convention used by Sphinx to generate documentation"
      ],
      correctAnswer: "A callable that takes another function as an argument, extends or alters its behavior without modifying it directly, and returns a function",
      explanation: "Decorators provide syntactic sugar (@decorator) to wrap functions, commonly used for logging, authentication, caching, and timing.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_7",
      question: "What is the purpose of the __init__ method in a Python class?",
      options: [
        "Acts as the instance constructor initializer called automatically to initialize new object attributes upon creation",
        "Destroys an instance when reference count drops to zero",
        "Compiles the Python class into a .pyc bytecode file",
        "Defines the string representation of an object for printing"
      ],
      correctAnswer: "Acts as the instance constructor initializer called automatically to initialize new object attributes upon creation",
      explanation: "__init__ initializes newly created class instances by assigning instance variables and configuring initial state.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_8",
      question: "What is a list comprehension in Python?",
      options: [
        "A concise, readable syntax for creating a new list by applying an expression to items in an existing iterable",
        "A built-in debugging module that checks list memory boundaries",
        "An algorithm that sorts nested lists using quicksort",
        "A compression algorithm that reduces list memory overhead"
      ],
      correctAnswer: "A concise, readable syntax for creating a new list by applying an expression to items in an existing iterable",
      explanation: "List comprehensions provide an elegant syntax like [x * 2 for x in nums if x > 0] to transform and filter iterables.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_9",
      question: "What is the purpose of the 'pass' keyword in Python?",
      options: [
        "A null statement that serves as a syntactic placeholder where code is syntactically required but no action is needed",
        "Passes control to the next iteration of a loop like continue",
        "Terminates the program with an exit status code of 0",
        "Passes function arguments by reference to a C library"
      ],
      correctAnswer: "A null statement that serves as a syntactic placeholder where code is syntactically required but no action is needed",
      explanation: "Because Python uses indentation to define blocks, 'pass' is used as a no-op placeholder in empty function definitions, classes, or conditionals.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_10",
      question: "What is the average time complexity of key lookup in a Python dictionary?",
      options: ["O(1)", "O(n)", "O(log n)", "O(n log n)"],
      correctAnswer: "O(1)",
      explanation: "Python dictionaries are implemented using hash tables with open addressing, providing average O(1) constant time complexity for insertions and lookups.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_11",
      question: "What is the primary benefit of the 'with' statement in Python (context managers)?",
      options: [
        "Guarantees that resource cleanup (like closing files or releasing locks) is executed reliably even if exceptions are raised",
        "Enables multi-core parallelism across all available CPU cores",
        "Automatically validates input parameters against type hints",
        "Accelerates floating point arithmetic using SIMD instructions"
      ],
      correctAnswer: "Guarantees that resource cleanup (like closing files or releasing locks) is executed reliably even if exceptions are raised",
      explanation: "The with statement wraps execution in __enter__ and __exit__ methods, ensuring cleanup is never skipped even if an unhandled error occurs.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_12",
      question: "What does the expression bool([]) evaluate to in Python?",
      options: ["False", "True", "None", "TypeError: Cannot cast list to boolean"],
      correctAnswer: "False",
      explanation: "In Python, empty collections (empty lists, tuples, dictionaries, sets, strings) and zero numeric values evaluate to False in boolean context.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_py_13",
      question: "How does Python handle garbage collection for memory management?",
      options: [
        "Primary reference counting combined with a generational cyclic garbage collector to detect and collect circular reference graphs",
        "Strictly manual memory allocation using malloc and free pointers",
        "A stop-the-world tracing garbage collector that runs every 60 seconds",
        "Offloading memory deallocation to the host operating system kernel"
      ],
      correctAnswer: "Primary reference counting combined with a generational cyclic garbage collector to detect and collect circular reference graphs",
      explanation: "Python frees objects as soon as their reference count drops to 0. A generational cycle detector handles objects that reference each other in loops.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_py_14",
      question: "What is the difference between copy.copy() (shallow copy) and copy.deepcopy() in Python?",
      options: [
        "Shallow copy constructs a new compound object and inserts references to the original child objects; deep copy recursively clones all nested objects",
        "Shallow copy is for numbers; deep copy is for text strings",
        "Deep copy operates only on dictionaries; shallow copy operates only on lists",
        "Shallow copy deletes the original object after cloning; deep copy retains both"
      ],
      correctAnswer: "Shallow copy constructs a new compound object and inserts references to the original child objects; deep copy recursively clones all nested objects",
      explanation: "copy.copy() duplicates the outer container without duplicating nested objects. copy.deepcopy() recursively duplicates all nested objects.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_15",
      question: "What is a lambda function in Python?",
      options: [
        "A small, anonymous single-expression function defined using the lambda keyword without a def statement",
        "A method to deploy serverless cloud microservices",
        "A built-in mathematical constant representing the wavelength of light",
        "A generator function that runs exclusively in asynchronous event loops"
      ],
      correctAnswer: "A small, anonymous single-expression function defined using the lambda keyword without a def statement",
      explanation: "Lambda functions are short syntactic forms for simple functions: lambda args: expression, commonly used as callbacks in map(), filter(), and sorted().",
      difficulty: "easy",
      category: "technical",
    },
  ],

  // ==========================================
  // QUANTITATIVE APTITUDE: PERCENTAGES
  // ==========================================
  percentages: [
    {
      questionId: "prac_perc_1",
      question: "If the price of an article increases by 25%, by what percentage must consumption be reduced so that total expenditure remains unchanged?",
      options: ["20%", "25%", "16.66%", "30%"],
      correctAnswer: "20%",
      explanation: "Reduction % = [r / (100 + r)] * 100 = [25 / 125] * 100 = 20%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_2",
      question: "A student scored 72 out of 90 marks in a test. What is the student's percentage score?",
      options: ["80%", "75%", "82.5%", "85%"],
      correctAnswer: "80%",
      explanation: "Percentage = (72 / 90) * 100 = 0.80 * 100 = 80%.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_3",
      question: "In an election between two candidates, the winner got 65% of the total votes and won by a majority of 1,500 votes. What was the total number of votes polled?",
      options: ["5,000", "6,000", "4,500", "7,500"],
      correctAnswer: "5,000",
      explanation: "Winner = 65%, Loser = 35%. Difference = 30%. If 30% of total = 1,500, then Total = 1,500 / 0.30 = 5,000.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_4",
      question: "A number is increased by 20% and then decreased by 20%. What is the net percentage change in the number?",
      options: ["4% decrease", "No change", "4% increase", "2% decrease"],
      correctAnswer: "4% decrease",
      explanation: "Net change = [a + b + (a*b)/100] = [20 - 20 - (20*20)/100] = -4%, representing a 4% net decrease.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_5",
      question: "If 40% of a number is 240, what is 60% of that same number?",
      options: ["360", "320", "400", "340"],
      correctAnswer: "360",
      explanation: "Let the number be N. 0.40 * N = 240 -> N = 600. Then 60% of 600 = 0.60 * 600 = 360.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_6",
      question: "An employee's salary was increased by 10% and later decreased by 10%. What was the net percentage change in salary?",
      options: ["1% decrease", "No net change", "1% increase", "0.5% decrease"],
      correctAnswer: "1% decrease",
      explanation: "Net change formula: x + y + (x*y)/100 = 10 - 10 - (100/100) = -1%, which is a 1% decrease.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_7",
      question: "A retail store offers a 20% promotional discount on a jacket priced at $150. What is the final selling price?",
      options: ["$120", "$125", "$130", "$115"],
      correctAnswer: "$120",
      explanation: "Discount amount = 20% of $150 = $30. Final selling price = $150 - $30 = $120.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_8",
      question: "What percentage of 1 hour is 1 minute and 12 seconds?",
      options: ["2%", "1.5%", "2.5%", "3%"],
      correctAnswer: "2%",
      explanation: "1 hour = 3600 seconds. 1 min 12 sec = 72 seconds. Percentage = (72 / 3600) * 100 = 2%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_9",
      question: "If Person A's income is 25% higher than Person B's income, by what percentage is Person B's income lower than Person A's?",
      options: ["20%", "25%", "16.67%", "22.5%"],
      correctAnswer: "20%",
      explanation: "Formula: [r / (100 + r)] * 100 = [25 / 125] * 100 = 20%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_10",
      question: "In a cohort of 80 university students, 60 students passed their final algorithms examination. What is the pass percentage?",
      options: ["75%", "70%", "80%", "65%"],
      correctAnswer: "75%",
      explanation: "Pass percentage = (60 / 80) * 100 = 3/4 * 100 = 75%.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_11",
      question: "A vendor sells 40% of his inventory of laptops and still has 420 laptops remaining. How many laptops did he possess originally?",
      options: ["700", "680", "720", "650"],
      correctAnswer: "700",
      explanation: "Remaining inventory = 100% - 40% = 60%. If 60% corresponds to 420, total inventory = 420 / 0.60 = 700.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_12",
      question: "What is 15% of 250?",
      options: ["37.5", "35", "38.5", "36.25"],
      correctAnswer: "37.5",
      explanation: "15% of 250 = (15 / 100) * 250 = 0.15 * 250 = 37.5.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_13",
      question: "If the market price of sugar falls by 20%, by what percentage can a household increase consumption without altering its monthly sugar budget?",
      options: ["25%", "20%", "22.5%", "30%"],
      correctAnswer: "25%",
      explanation: "Increase % = [r / (100 - r)] * 100 = [20 / 80] * 100 = 25%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_14",
      question: "What is the value of 30% of 28% of 480?",
      options: ["40.32", "38.5", "42.15", "39.6"],
      correctAnswer: "40.32",
      explanation: "Calculation: 0.30 * 0.28 * 480 = 0.084 * 480 = 40.32.",
      difficulty: "hard",
      category: "aptitude",
    },
    {
      questionId: "prac_perc_15",
      question: "A city's population increases by 10% annually. What is the cumulative percentage increase in population after 2 consecutive years?",
      options: ["21%", "20%", "22%", "20.5%"],
      correctAnswer: "21%",
      explanation: "Effective compound increase = 10 + 10 + (10 * 10) / 100 = 21%.",
      difficulty: "medium",
      category: "aptitude",
    },
  ],

  // ==========================================
  // QUANTITATIVE APTITUDE: PROFIT AND LOSS
  // ==========================================
  "profit and loss": [
    {
      questionId: "prac_pl_1",
      question: "An item purchased for $400 is sold for $500. What is the profit percentage?",
      options: ["25%", "20%", "30%", "15%"],
      correctAnswer: "25%",
      explanation: "Profit = $500 - $400 = $100. Profit % = (100 / 400) * 100 = 25%.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_2",
      question: "By selling a watch for $1,440, a person loses 10%. At what price should it be sold to gain 15%?",
      options: ["$1,840", "$1,600", "$1,720", "$1,900"],
      correctAnswer: "$1,840",
      explanation: "Cost Price = 1,440 / 0.90 = $1,600. Required Selling Price for 15% gain = 1,600 * 1.15 = $1,840.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_3",
      question: "A merchant buys a refurbished server for $800 and spends $200 on hardware upgrades. He sells it for $1,200. What is his profit percentage?",
      options: ["20%", "25%", "18%", "22%"],
      correctAnswer: "20%",
      explanation: "Total Cost Price = $800 + $200 = $1,000. Profit = $1,200 - $1,000 = $200. Profit % = (200 / 1000) * 100 = 20%.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_4",
      question: "If the cost price of 12 stylus pens is equal to the selling price of 8 stylus pens, what is the profit percentage?",
      options: ["50%", "40%", "33.33%", "60%"],
      correctAnswer: "50%",
      explanation: "Gain % = [(Goods Bought - Goods Sold) / Goods Sold] * 100 = [(12 - 8) / 8] * 100 = (4 / 8) * 100 = 50%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_5",
      question: "A retailer purchases merchandise for $500 and marks it up by 30%. What is the marked retail price?",
      options: ["$650", "$600", "$675", "$625"],
      correctAnswer: "$650",
      explanation: "Markup = 30% of $500 = $150. Marked Price = $500 + $150 = $650.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_6",
      question: "A hardware device sold at a loss of 15% yielded $850. What was the original cost price?",
      options: ["$1,000", "$950", "$1,050", "$980"],
      correctAnswer: "$1,000",
      explanation: "Selling Price = 85% of Cost Price. Cost Price = $850 / 0.85 = $1,000.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_7",
      question: "A merchant marks an item 40% above cost price and then grants customers a 10% discount on the marked price. What is the net profit percentage?",
      options: ["26%", "30%", "24%", "28%"],
      correctAnswer: "26%",
      explanation: "Let CP = 100. Marked Price = 140. Selling Price after 10% discount = 140 * 0.90 = 126. Profit % = 126 - 100 = 26%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_8",
      question: "A test monitor bought for $600 is liquidated at a 5% loss. What is the final selling price?",
      options: ["$570", "$560", "$580", "$575"],
      correctAnswer: "$570",
      explanation: "Loss amount = 5% of $600 = $30. Selling price = $600 - $30 = $570.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_9",
      question: "What is the single equivalent discount for two successive discounts of 20% and 10%?",
      options: ["28%", "30%", "26%", "25%"],
      correctAnswer: "28%",
      explanation: "Equivalent discount = a + b - (a * b) / 100 = 20 + 10 - (200 / 100) = 30 - 2 = 28%.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_10",
      question: "An item is sold at 10% profit. If it had been purchased for 10% less and sold for $10 more, the profit would have been 25%. What was the original cost price?",
      options: ["$400", "$350", "$450", "$500"],
      correctAnswer: "$400",
      explanation: "Let CP = x. Original SP = 1.10x. New CP = 0.90x, New SP = 1.10x + 10. We have 1.10x + 10 = 1.25 * (0.90x) = 1.125x -> 0.025x = 10 -> x = $400.",
      difficulty: "hard",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_11",
      question: "A trader sells two workstations for $1,200 each. On one he gains 20% and on the other he loses 20%. What is his overall transaction outcome?",
      options: ["4% loss", "No profit, no loss", "4% profit", "2% loss"],
      correctAnswer: "4% loss",
      explanation: "When two items are sold at the same price, one at a gain of x% and other at a loss of x%, there is always an overall loss of (x / 10)^2 % = (20 / 10)^2 = 4% loss.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_12",
      question: "If the selling price of an item is doubled, the profit earned triples. What was the original profit percentage?",
      options: ["100%", "50%", "75%", "120%"],
      correctAnswer: "100%",
      explanation: "Let CP = c, SP = s. Original profit P = s - c. New profit 2s - c = 3(s - c) -> 2s - c = 3s - 3c -> s = 2c. Profit % = [(2c - c) / c] * 100 = 100%.",
      difficulty: "hard",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_13",
      question: "A vendor claims to sell products at cost price but uses a false weight of 900 grams instead of 1 kilogram (1000 grams). What is his gain percentage?",
      options: ["11.11%", "10%", "12.5%", "9.09%"],
      correctAnswer: "11.11%",
      explanation: "Gain % = [Error / (True Value - Error)] * 100 = [100 / 900] * 100 = 11.11%.",
      difficulty: "hard",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_14",
      question: "A consumer electronics store sells an item at an 18% discount on its marked price of $250. What is the selling price?",
      options: ["$205", "$200", "$210", "$195"],
      correctAnswer: "$205",
      explanation: "Discount = 18% of $250 = 0.18 * 250 = $45. Selling price = $250 - $45 = $205.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_pl_15",
      question: "By selling a machine for $720, a technician makes a profit of 20%. What was the cost price of the machine?",
      options: ["$600", "$580", "$620", "$640"],
      correctAnswer: "$600",
      explanation: "Selling Price = 120% of Cost Price -> Cost Price = 720 / 1.20 = $600.",
      difficulty: "easy",
      category: "aptitude",
    },
  ],

  // ==========================================
  // LOGICAL REASONING: NUMBER SERIES
  // ==========================================
  "number series": [
    {
      questionId: "prac_ns_1",
      question: "Find the next number in the sequence: 2, 6, 12, 20, 30, ?",
      options: ["42", "40", "38", "44"],
      correctAnswer: "42",
      explanation: "Differences between successive terms are +4, +6, +8, +10, +12. 30 + 12 = 42. (Alternatively n*(n+1): 1*2, 2*3, 3*4, 4*5, 5*6, 6*7=42).",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_2",
      question: "Find the missing number in the series: 3, 7, 15, 31, 63, ?",
      options: ["127", "125", "128", "126"],
      correctAnswer: "127",
      explanation: "Pattern is (2n + 1): 3*2+1=7, 7*2+1=15, 15*2+1=31, 31*2+1=63, 63*2+1=127.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_3",
      question: "Identify the next number in the pattern: 7, 14, 28, 56, 112, ?",
      options: ["224", "220", "218", "232"],
      correctAnswer: "224",
      explanation: "Each term is multiplied by 2 (geometric progression): 112 * 2 = 224.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_4",
      question: "What number comes next: 1, 4, 9, 16, 25, 36, ?",
      options: ["49", "48", "50", "64"],
      correctAnswer: "49",
      explanation: "The series represents consecutive squares: 1^2, 2^2, 3^2, 4^2, 5^2, 6^2, 7^2 = 49.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_5",
      question: "Find the next number in the sequence: 4, 9, 19, 39, 79, ?",
      options: ["159", "158", "160", "149"],
      correctAnswer: "159",
      explanation: "Pattern is *2 + 1: 4*2+1=9, 9*2+1=19, 19*2+1=39, 39*2+1=79, 79*2+1=159.",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_6",
      question: "Find the missing number in the cubic progression: 1, 8, 27, 64, 125, ?",
      options: ["216", "210", "225", "343"],
      correctAnswer: "216",
      explanation: "The terms represent cubes of consecutive integers: 1^3, 2^3, 3^3, 4^3, 5^3, 6^3 = 216.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_7",
      question: "Find the next number in the sequence: 5, 11, 23, 47, 95, ?",
      options: ["191", "189", "195", "185"],
      correctAnswer: "191",
      explanation: "Pattern: multiply by 2 and add 1. 5*2+1=11, 11*2+1=23, 23*2+1=47, 47*2+1=95, 95*2+1 = 191.",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_8",
      question: "Identify the next number in the prime number sequence: 2, 3, 5, 7, 11, 13, ?",
      options: ["17", "15", "19", "16"],
      correctAnswer: "17",
      explanation: "The series represents consecutive prime numbers. The prime number following 13 is 17.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_9",
      question: "What is the next number in the sequence: 100, 90, 81, 73, 66, ?",
      options: ["60", "59", "61", "58"],
      correctAnswer: "60",
      explanation: "Differences are decreasing by 1: -10, -9, -8, -7, -6. 66 - 6 = 60.",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_10",
      question: "Find the next number in the factorial-based product series: 6, 12, 36, 144, 720, ?",
      options: ["4320", "3600", "5040", "4120"],
      correctAnswer: "4320",
      explanation: "Successive multipliers are *2, *3, *4, *5, *6. 720 * 6 = 4,320.",
      difficulty: "hard",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_11",
      question: "Complete the sequence: 10, 14, 26, 50, 86, ?",
      options: ["134", "130", "136", "128"],
      correctAnswer: "134",
      explanation: "Differences are +4, +12, +24, +36, +48 (multiples of 12 after the first step: 4, then +12, +24...). 86 + 48 = 134.",
      difficulty: "hard",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_12",
      question: "Find the next term in the sequence: 0, 6, 24, 60, 120, ?",
      options: ["210", "216", "200", "224"],
      correctAnswer: "210",
      explanation: "Pattern is n^3 - n: 1^3-1=0, 2^3-2=6, 3^3-3=24, 4^3-4=60, 5^3-5=120, 6^3-6 = 216 - 6 = 210.",
      difficulty: "hard",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_13",
      question: "Find the missing number in the division series: 80, 40, 20, 10, ?",
      options: ["5", "2.5", "0", "4"],
      correctAnswer: "5",
      explanation: "Each term is divided by 2: 10 / 2 = 5.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_14",
      question: "Identify the next term in the sequence: 3, 8, 18, 38, 78, ?",
      options: ["158", "156", "160", "148"],
      correctAnswer: "158",
      explanation: "Differences between consecutive terms double each step: +5, +10, +20, +40, +80. Next term = 78 + 80 = 158.",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_ns_15",
      question: "Complete the triangular number series: 1, 3, 6, 10, 15, 21, ?",
      options: ["28", "26", "27", "30"],
      correctAnswer: "28",
      explanation: "Differences increase consecutively: +2, +3, +4, +5, +6, +7. 21 + 7 = 28.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
  ],

  // ==========================================
  // VERBAL ABILITY: GRAMMAR & VOCABULARY
  // ==========================================
  grammar: [
    {
      questionId: "prac_gram_1",
      question: "Choose the grammatically correct sentence:",
      options: [
        "Neither the manager nor the employees were informed about the meeting.",
        "Neither the manager nor the employees was informed about the meeting.",
        "Neither the manager or the employees was informed about the meeting.",
        "Neither the manager nor the employee were informed about the meeting."
      ],
      correctAnswer: "Neither the manager nor the employees were informed about the meeting.",
      explanation: "In 'neither...nor' constructions with compound subjects, the verb agrees with the subject closest to it (employees -> were).",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_2",
      question: "Identify the error in: 'Each of the participants were given a certificate of completion.'",
      options: [
        "'were' should be replaced with 'was'",
        "'participants' should be singular",
        "'certificate' should be plural",
        "The sentence has no error"
      ],
      correctAnswer: "'were' should be replaced with 'was'",
      explanation: "'Each' is an indefinite singular pronoun requiring a singular verb ('was given').",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_3",
      question: "Which sentence correctly employs the subjunctive conditional mood?",
      options: [
        "If I were you, I would accept the software engineer offer.",
        "If I was you, I will accept the software engineer offer.",
        "If I would be you, I would accept the software engineer offer.",
        "If I am you, I would accept the software engineer offer."
      ],
      correctAnswer: "If I were you, I would accept the software engineer offer.",
      explanation: "Hypothetical contrary-to-fact conditions require the past subjunctive form 'were' regardless of the subject pronoun (e.g. 'If I were you').",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_4",
      question: "Select the sentence with correct apostrophe usage for plural possessives:",
      options: [
        "The developers' workstations were upgraded with high-performance GPUs.",
        "The developer's workstations was upgraded with high-performance GPUs.",
        "The developers workstations' were upgraded with high-performance GPUs.",
        "The developer's workstations' were upgraded with high-performance GPUs."
      ],
      correctAnswer: "The developers' workstations were upgraded with high-performance GPUs.",
      explanation: "For regular plural nouns ending in 's', the possessive is formed by appending an apostrophe after the 's' (developers').",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_5",
      question: "Which sentence avoids a dangling modifier?",
      options: [
        "Walking into the server room, the engineer noticed the temperature was excessively high.",
        "Walking into the server room, the temperature seemed excessively high to the engineer.",
        "Having finished the code audit, the pull request was merged by the team.",
        "To optimize database throughput, the indexes must be examined by the query analyzer."
      ],
      correctAnswer: "Walking into the server room, the engineer noticed the temperature was excessively high.",
      explanation: "The introductory participial phrase 'Walking into the server room' must logically describe the subject immediately following it ('the engineer').",
      difficulty: "hard",
      category: "verbal",
    },
    {
      questionId: "prac_gram_6",
      question: "Identify the correct preposition: 'The principal engineer was exceptionally adept ______ resolving distributed race conditions.'",
      options: ["at", "in", "with", "for"],
      correctAnswer: "at",
      explanation: "The adjective 'adept' typically takes the preposition 'at' when describing skill in performing an action (adept at resolving).",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_7",
      question: "Which sentence demonstrates correct subject-verb agreement with a collective noun acting as a single unit?",
      options: [
        "The architecture committee has published its unanimous recommendations.",
        "The architecture committee have published their unanimous recommendations.",
        "The architecture committee are publishing its unanimous recommendations.",
        "The architecture committee have been published their recommendations."
      ],
      correctAnswer: "The architecture committee has published its unanimous recommendations.",
      explanation: "When a collective noun functions as a single unified entity, it takes a singular verb ('has published') and singular pronoun ('its').",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_8",
      question: "Choose the sentence that maintains proper parallel structure:",
      options: [
        "She enjoys writing clean code, designing microservices, and mentoring junior engineers.",
        "She enjoys writing clean code, to design microservices, and mentoring junior engineers.",
        "She enjoys write clean code, designing microservices, and mentors junior engineers.",
        "She enjoys writing clean code, designing microservices, and to mentor junior engineers."
      ],
      correctAnswer: "She enjoys writing clean code, designing microservices, and mentoring junior engineers.",
      explanation: "Parallel structure requires that coordinating items in a list share the same grammatical form (all gerunds: writing, designing, mentoring).",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_9",
      question: "Identify the grammatical error in: 'She is one of those engineers who is always eager to adopt cutting-edge tooling.'",
      options: [
        "'is always eager' should be 'are always eager'",
        "'one of those' should be 'one of them'",
        "'who' should be replaced with 'whom'",
        "The sentence contains no error"
      ],
      correctAnswer: "'is always eager' should be 'are always eager'",
      explanation: "The relative pronoun 'who' refers to the plural antecedent 'engineers', requiring the plural verb 'are'.",
      difficulty: "hard",
      category: "verbal",
    },
    {
      questionId: "prac_gram_10",
      question: "Which sentence correctly distinguishes between 'fewer' and 'less'?",
      options: [
        "There were fewer merge conflicts in this sprint because developers wrote less redundant code.",
        "There were less merge conflicts in this sprint because developers wrote fewer redundant code.",
        "There were fewer merge conflicts in this sprint because developers wrote fewer redundant code.",
        "There were less merge conflicts in this sprint because developers wrote less redundant code."
      ],
      correctAnswer: "There were fewer merge conflicts in this sprint because developers wrote less redundant code.",
      explanation: "'Fewer' is used with countable nouns ('merge conflicts'); 'less' is used with uncountable/mass nouns ('redundant code').",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_11",
      question: "Choose the correct objective pronoun to complete the sentence: 'The director commended Priya and ______ for delivering the migration ahead of schedule.'",
      options: ["me", "I", "myself", "mine"],
      correctAnswer: "me",
      explanation: "The compound direct object of the transitive verb 'commended' requires objective case pronouns ('Priya and me').",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_12",
      question: "Which sentence accurately converts the passive statement 'The security vulnerability was patched by the DevOps team' into active voice?",
      options: [
        "The DevOps team patched the security vulnerability.",
        "The security vulnerability has been patched by the DevOps team.",
        "Patching the security vulnerability was executed by the DevOps team.",
        "The DevOps team was patching the security vulnerability."
      ],
      correctAnswer: "The DevOps team patched the security vulnerability.",
      explanation: "Active voice places the agent performing the action as the subject ('The DevOps team') directly preceding the transitive verb ('patched').",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_13",
      question: "Select the sentence with correct semicolon usage joining two independent clauses:",
      options: [
        "The CI pipeline succeeded; however, the automated smoke tests failed.",
        "The CI pipeline succeeded; because the automated smoke tests failed.",
        "The CI pipeline succeeded, however; the automated smoke tests failed.",
        "The CI pipeline succeeded; and the automated smoke tests failed."
      ],
      correctAnswer: "The CI pipeline succeeded; however, the automated smoke tests failed.",
      explanation: "When linking two independent clauses with a conjunctive adverb like 'however', use a semicolon before the adverb and a comma after it.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_gram_14",
      question: "What does the expression 'to cut corners' denote in professional engineering?",
      options: [
        "To take illicit shortcuts or omit important quality steps to save time or money",
        "To refactor geometric path calculation algorithms",
        "To terminate unproductive sprint meetings prematurely",
        "To deploy code without compiling documentation"
      ],
      correctAnswer: "To take illicit shortcuts or omit important quality steps to save time or money",
      explanation: "'Cutting corners' is an idiom meaning doing something in the quickest, cheapest, or easiest way while compromising on standard quality or safety.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_gram_15",
      question: "Identify the correct sentence using 'affect' vs 'effect':",
      options: [
        "The database outage had a severe effect on uptime, which will adversely affect our SLA metrics.",
        "The database outage had a severe affect on uptime, which will adversely effect our SLA metrics.",
        "The database outage had a severe affect on uptime, which will adversely affect our SLA metrics.",
        "The database outage had a severe effect on uptime, which will adversely effect our SLA metrics."
      ],
      correctAnswer: "The database outage had a severe effect on uptime, which will adversely affect our SLA metrics.",
      explanation: "'Effect' is usually a noun meaning a result or outcome; 'affect' is usually a verb meaning to influence or act upon.",
      difficulty: "medium",
      category: "verbal",
    },
  ],

  vocabulary: [
    {
      questionId: "prac_voc_1",
      question: "What is the closest synonym of the word 'PRAGMATIC' in software development?",
      options: ["Practical and realistic", "Overly theoretical", "Highly volatile", "Slow and legacy"],
      correctAnswer: "Practical and realistic",
      explanation: "Pragmatic means dealing with things sensibly and realistically based on practical rather than theoretical considerations.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_2",
      question: "Choose the word that best completes the sentence: 'The engineering team introduced a caching layer to ______ database latency during peak traffic.'",
      options: ["mitigate", "exacerbate", "obfuscate", "proliferate"],
      correctAnswer: "mitigate",
      explanation: "'Mitigate' means to make less severe, serious, or painful. In this context, caching reduces/mitigates latency.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_3",
      question: "What is the definition of the word 'UBIQUITOUS'?",
      options: [
        "Present, appearing, or found everywhere simultaneously",
        "Extremely rare and difficult to locate",
        "Temporary and rapidly deteriorating",
        "Inherently dangerous to computer hardware"
      ],
      correctAnswer: "Present, appearing, or found everywhere simultaneously",
      explanation: "Ubiquitous describes something omnipresent that seems to be encountered everywhere (e.g. ubiquitous smartphones).",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_4",
      question: "Which word represents the most accurate antonym for 'OBSOLETE'?",
      options: ["Modern and cutting-edge", "Antiquated", "Deprecated", "Redundant"],
      correctAnswer: "Modern and cutting-edge",
      explanation: "Obsolete means out of date or no longer produced/used. Its opposite is current, cutting-edge, or modern.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_5",
      question: "What does 'ANOMALOUS' mean when analyzing telemetry metrics?",
      options: [
        "Deviating from what is standard, normal, or expected",
        "Operating within normal statistical parameters",
        "Repeated at regular predictable intervals",
        "Encrypted using secure hash algorithms"
      ],
      correctAnswer: "Deviating from what is standard, normal, or expected",
      explanation: "Anomalous refers to behavior, measurements, or data points that diverge noticeably from expected baseline norms.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_6",
      question: "What is the best synonym for 'METICULOUS' in code review practices?",
      options: ["Showing immense attention to detail; thorough and precise", "Hurried and superficial", "Indifferent and careless", "Aggressive and demanding"],
      correctAnswer: "Showing immense attention to detail; thorough and precise",
      explanation: "Meticulous implies showing great precision, rigorous attention to detail, and conscientiousness.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_7",
      question: "What is the definition of 'EFFICACIOUS'?",
      options: [
        "Successful in producing an intended or desired outcome; effective",
        "Complicated and unnecessarily labyrinthine",
        "Costly and consuming excessive energy",
        "Prone to sudden failure under stress"
      ],
      correctAnswer: "Successful in producing an intended or desired outcome; effective",
      explanation: "Efficacious refers to something capable of producing the desired effect or result effectively.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_8",
      question: "Which of the following is the direct antonym of 'EPHEMERAL'?",
      options: ["Permanent and enduring", "Transitory", "Fleeting", "Short-lived"],
      correctAnswer: "Permanent and enduring",
      explanation: "Ephemeral means lasting for a very brief time; permanent or enduring represents the exact opposite.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_9",
      question: "What is the meaning of 'COGNIZANT' in professional communication?",
      options: [
        "Having awareness, knowledge, or mindfulness of a fact",
        "Unwilling to compromise on architectural decisions",
        "Incompetent in performing assigned engineering tasks",
        "Legally bound to a non-disclosure agreement"
      ],
      correctAnswer: "Having awareness, knowledge, or mindfulness of a fact",
      explanation: "Cognizant means having awareness or being conscious of something (e.g. 'cognizant of edge-case limitations').",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_10",
      question: "Choose the word that means 'using very few words; concise and succinct':",
      options: ["laconic", "loquacious", "verbose", "garrulous"],
      correctAnswer: "laconic",
      explanation: "'Laconic' characterizes speech or writing that uses minimal words to express thoughts concisely.",
      difficulty: "hard",
      category: "verbal",
    },
    {
      questionId: "prac_voc_11",
      question: "What is the closest synonym for 'PERVASIVE' in system security audits?",
      options: [
        "Spreading widely throughout an area or architecture",
        "Isolated to a single test container",
        "Temporarily deactivated by an administrator",
        "Completely immune to penetration attacks"
      ],
      correctAnswer: "Spreading widely throughout an area or architecture",
      explanation: "Pervasive means spreading widely throughout an entire system, organization, or environment.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_12",
      question: "What does the word 'EQUIVOCAL' denote?",
      options: [
        "Open to more than one interpretation; ambiguous or intentionally misleading",
        "Strictly equal in numerical value",
        "Possessing unquestionable moral integrity",
        "Mathematically proven beyond doubt"
      ],
      correctAnswer: "Open to more than one interpretation; ambiguous or intentionally misleading",
      explanation: "Equivocal describes statements or evidence susceptible to multiple conflicting interpretations.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_13",
      question: "Select the most accurate antonym for 'COMPLACENT':",
      options: ["Vigilant and proactive", "Smug and contented", "Apathetic", "Satisfied with the status quo"],
      correctAnswer: "Vigilant and proactive",
      explanation: "Complacent means self-satisfied or unconcerned in the face of potential danger. Its opposite is vigilant, proactive, or alert.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_voc_14",
      question: "What does the adjective 'TENACIOUS' describe in problem solving?",
      options: [
        "Persistent, determined, and holding firmly to a goal",
        "Fragile and easily discouraged by obstacles",
        "Hesitant to commit to production deployments",
        "Random and unpredictable in execution"
      ],
      correctAnswer: "Persistent, determined, and holding firmly to a goal",
      explanation: "Tenacious means clinging or adhering closely; persistent and unyielding in pursuing objectives.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_voc_15",
      question: "Choose the word that best completes the sentence: 'The team conducted an ______ review of the entire legacy microservices fleet.'",
      options: ["exhaustive", "ephemeral", "superficial", "intermittent"],
      correctAnswer: "exhaustive",
      explanation: "'Exhaustive' means examining, including, or considering all elements or aspects fully and comprehensively.",
      difficulty: "easy",
      category: "verbal",
    },
  ],
};

// Merge Python supplement into QUESTION_BANK.python to support full 20-count sessions
if (TECHNICAL_BANKS.python_supplement && Array.isArray(QUESTION_BANK.python)) {
  for (const q of TECHNICAL_BANKS.python_supplement) {
    if (!QUESTION_BANK.python.some((existing) => existing.questionId === q.questionId)) {
      QUESTION_BANK.python.push(q);
    }
  }
}

// Merge modular technical banks (html, css, node.js, docker, mongodb)
for (const [key, questions] of Object.entries(TECHNICAL_BANKS)) {
  if (key !== "python_supplement" && !QUESTION_BANK[key]) {
    QUESTION_BANK[key] = questions;
  }
}

// Merge core engineering fundamental banks (java, operating systems, computer networks, oop, dbms)
for (const [key, questions] of Object.entries(ENGINEERING_BANKS)) {
  if (!QUESTION_BANK[key]) {
    QUESTION_BANK[key] = questions;
  }
}

// Merge non-technical aptitude, verbal, and reasoning banks
for (const [key, questions] of Object.entries(NON_TECH_BANKS)) {
  if (!QUESTION_BANK[key]) {
    QUESTION_BANK[key] = questions;
  }
}

// Merge coding / data structures banks
for (const [key, questions] of Object.entries(CODING_BANKS)) {
  if (!QUESTION_BANK[key]) {
    QUESTION_BANK[key] = questions;
  }
}

/**
 * Procedural Dynamic Generators for Infinite Verified Math & Series Questions
 */

function generateDynamicNumberSeries(difficulty = "medium") {
  const mode = Math.floor(Math.random() * 6);
  let terms = [];
  let correct = 0;
  let explanation = "";

  if (mode === 0) {
    // Arithmetic progression with broad start and step ranges
    const start = Math.floor(Math.random() * 30) + 1;
    const step = Math.floor(Math.random() * 15) + 2;
    terms = [start, start + step, start + step * 2, start + step * 3, start + step * 4];
    correct = start + step * 5;
    explanation = `The common difference between consecutive terms is +${step}. Next term = ${terms[terms.length - 1]} + ${step} = ${correct}.`;
  } else if (mode === 1) {
    // Geometric progression (*2, *3)
    const factor = difficulty === "hard" ? 3 : 2;
    const start = Math.floor(Math.random() * 6) + 1;
    terms = [start, start * factor, start * factor ** 2, start * factor ** 3, start * factor ** 4];
    correct = start * factor ** 5;
    explanation = `Each consecutive term is multiplied by ${factor}. Next term = ${terms[terms.length - 1]} * ${factor} = ${correct}.`;
  } else if (mode === 2) {
    // Differences increasing by step (+2, +3, +4...)
    const start = Math.floor(Math.random() * 15) + 1;
    const stepInc = Math.floor(Math.random() * 2) + 2; // +2 or +3
    let curr = start;
    terms = [curr];
    for (let i = 1; i <= 4; i++) {
      curr += i * stepInc;
      terms.push(curr);
    }
    correct = curr + 5 * stepInc;
    explanation = `The difference between successive terms increases by +${stepInc} each step. Next term = ${terms[terms.length - 1]} + ${5 * stepInc} = ${correct}.`;
  } else if (mode === 3) {
    // Alternating addition and subtraction (+A, -B)
    const start = Math.floor(Math.random() * 25) + 15;
    const add = Math.floor(Math.random() * 5) + 4; // +4 to +8
    const sub = Math.floor(Math.random() * 3) + 1; // -1 to -3
    let curr = start;
    terms = [curr];
    for (let i = 0; i < 4; i++) {
      curr = i % 2 === 0 ? curr + add : curr - sub;
      terms.push(curr);
    }
    correct = 4 % 2 === 0 ? curr + add : curr - sub;
    explanation = `The pattern alternates between +${add} and -${sub}. Next term = ${correct}.`;
  } else if (mode === 4) {
    // Squares sequence (n^2 or n^2 + shift)
    const base = Math.floor(Math.random() * 6) + 1;
    const shift = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
    terms = [
      base ** 2 + shift,
      (base + 1) ** 2 + shift,
      (base + 2) ** 2 + shift,
      (base + 3) ** 2 + shift,
      (base + 4) ** 2 + shift,
    ];
    correct = (base + 5) ** 2 + shift;
    explanation = `The terms follow the pattern (n)^2 ${shift >= 0 ? "+" + shift : shift} for consecutive integers starting from ${base}. Next term = (${base + 5})^2 ${shift >= 0 ? "+" + shift : shift} = ${correct}.`;
  } else {
    // Additive / Fibonacci-style sequence (each term is sum of preceding two)
    const a = Math.floor(Math.random() * 5) + 1;
    const b = Math.floor(Math.random() * 5) + 2;
    terms = [a, b, a + b, b + (a + b), (a + b) + (b + a + b)];
    correct = terms[terms.length - 1] + terms[terms.length - 2];
    explanation = `Each term is the sum of the preceding two terms (${terms[terms.length - 2]} + ${terms[terms.length - 1]}). Next term = ${correct}.`;
  }

  const distractors = new Set();
  distractors.add(String(correct + 2));
  distractors.add(String(correct - 2));
  distractors.add(String(correct + 4));
  distractors.add(String(correct - 4));
  distractors.delete(String(correct));

  const options = Array.from(distractors).slice(0, 3);
  options.push(String(correct));
  options.sort(() => 0.5 - Math.random());

  return {
    questionId: `prac_dyn_ns_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    question: `Find the next number in the sequence: ${terms.join(", ")}, ?`,
    options,
    correctAnswer: String(correct),
    explanation,
    difficulty,
    category: "logical_reasoning",
  };
}

function generateDynamicPercentages(difficulty = "medium") {
  const mode = Math.floor(Math.random() * 3);
  let question = "";
  let correct = "";
  let explanation = "";
  let distractors = [];

  if (mode === 0) {
    // Direct percentage calculation: What is X% of Y?
    const pcts = [10, 15, 20, 25, 30, 40, 50];
    const pct = pcts[Math.floor(Math.random() * pcts.length)];
    const val = (Math.floor(Math.random() * 8) + 2) * 100; // 200, 300, 400...
    const ans = (pct * val) / 100;
    question = `What is ${pct}% of ${val}?`;
    correct = String(ans);
    explanation = `${pct}% of ${val} = (${pct} / 100) * ${val} = ${ans}.`;
    distractors = [String(ans - 10), String(ans + 10), String(ans + 20)];
  } else if (mode === 1) {
    // Price discount: An item priced at $P is discounted by D%.
    const orig = (Math.floor(Math.random() * 6) + 3) * 50; // 150, 200, 250...
    const disc = 20;
    const ans = orig * (1 - disc / 100);
    question = `A store offers a ${disc}% discount on a software license priced at $${orig}. What is the discounted price?`;
    correct = `$${ans}`;
    explanation = `Discount = ${disc}% of $${orig} = $${(orig * disc) / 100}. Final price = $${orig} - $${(orig * disc) / 100} = $${ans}.`;
    distractors = [`$${ans - 10}`, `$${ans + 15}`, `$${ans - 20}`];
  } else {
    // Score percentage
    const total = 80;
    const score = (Math.floor(Math.random() * 4) + 4) * 10; // 40, 50, 60, 70
    const ans = (score / total) * 100;
    question = `A candidate scored ${score} marks out of ${total} on a technical assessment. What is the candidate's percentage score?`;
    correct = `${ans}%`;
    explanation = `Percentage = (${score} / ${total}) * 100 = ${ans}%.`;
    distractors = [`${ans - 5}%`, `${ans + 5}%`, `${ans - 10}%`];
  }

  const optionsSet = new Set(distractors.filter((d) => d !== correct));
  let counter = 1;
  while (optionsSet.size < 3) {
    optionsSet.add(`${correct}_alt${counter++}`);
  }
  const options = Array.from(optionsSet).slice(0, 3);
  options.push(correct);
  options.sort(() => 0.5 - Math.random());

  return {
    questionId: `prac_dyn_perc_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    question,
    options,
    correctAnswer: correct,
    explanation,
    difficulty,
    category: "aptitude",
  };
}

function generateDynamicProfitAndLoss(difficulty = "medium") {
  const cp = (Math.floor(Math.random() * 6) + 2) * 100; // 200, 300, 400, 500, 600, 700
  const margins = [10, 15, 20, 25, 30, 40, 50];
  const marginPct = margins[Math.floor(Math.random() * margins.length)];
  const profit = (cp * marginPct) / 100;
  const sp = cp + profit;

  const question = `An item purchased for $${cp} is sold for $${sp}. What is the profit percentage?`;
  const correct = `${marginPct}%`;
  const explanation = `Profit = $${sp} - $${cp} = $${profit}. Profit % = (${profit} / ${cp}) * 100 = ${marginPct}%.`;

  const distractors = new Set();
  distractors.add(`${Math.max(marginPct - 5, 5)}%`);
  distractors.add(`${marginPct + 5}%`);
  distractors.add(`${marginPct + 10}%`);
  distractors.delete(correct);

  const options = Array.from(distractors).slice(0, 3);
  options.push(correct);
  options.sort(() => 0.5 - Math.random());

  return {
    questionId: `prac_dyn_pl_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    question,
    options,
    correctAnswer: correct,
    explanation,
    difficulty,
    category: "aptitude",
  };
}

/**
 * Curated Question Retriever supporting configurable lengths (5, 10, 15, 20) with robust uniqueness.
 */
const CONCEPT_MATCHERS = [
  { pattern: /\b(where\b.*\bhaving|having\b.*\bwhere)\b/i, concept: "WHERE vs HAVING" },
  { pattern: /\b(inner join|left join|right join|full outer join|cross join|self join|joins?)\b/i, concept: "SQL JOINs" },
  { pattern: /\b(1nf|2nf|3nf|bcnf|normal form|normalization|transitive dependenc)\b/i, concept: "Normalization" },
  { pattern: /\b(window function|over\s*\(|partition by|rank\(\)|dense_rank|row_number)\b/i, concept: "Window Functions" },
  { pattern: /\b(index|indexes|b-tree|clustered|query plan|explain)\b/i, concept: "Indexing & Query Tuning" },
  { pattern: /\b(acid|transaction|rollback|commit|isolation|deadlock)\b/i, concept: "Transactions & ACID" },
  { pattern: /\b(cte|with clause|subquer)\b/i, concept: "CTEs & Subqueries" },
  { pattern: /\b(group by|count\(|sum\(|avg\(|aggregate)\b/i, concept: "Aggregations & GROUP BY" },
  { pattern: /\b(primary key|foreign key|unique constraint|referential integrity|check constraint)\b/i, concept: "Keys & Constraints" },
  { pattern: /\b(truncate|delete|drop|ddl|dml)\b/i, concept: "DDL vs DML Commands" },
  { pattern: /\b(select|order by|distinct|limit)\b/i, concept: "Query Filtering & Clauses" },
  { pattern: /\b(closure|lexical scope|lexical environment)\b/i, concept: "Closures & Lexical Scope" },
  { pattern: /\b(promise|async\/await|rejected|microtask|macrotask|event loop)\b/i, concept: "Async & Event Loop" },
  { pattern: /\b(temporal dead zone|tdz|hoisting|let|const|var)\b/i, concept: "Hoisting & Scoping" },
  { pattern: /\b(prototype|__proto__|inheritance)\b/i, concept: "Prototypes & Inheritance" },
  { pattern: /\b(array|map\(|reduce\(|filter\(|slice|splice)\b/i, concept: "Array Methods" },
  { pattern: /\b(freeze|seal|structuredclone|==|===|typeof|null|undefined)\b/i, concept: "Types, Equality & Objects" },
  { pattern: /\b(this binding|arrow function|call\(|apply\(|bind\()\b/i, concept: "this Binding & Functions" },
  { pattern: /\b(event delegation|bubbling|dom)\b/i, concept: "DOM & Events" },
  { pattern: /\b(useeffect|cleanup|hook|usestate|usememo|usecallback|re-render)\b/i, concept: "React Hooks & Lifecycle" },
  { pattern: /\b(key prop|reconciliation|virtual dom)\b/i, concept: "Reconciliation & Keys" },
  { pattern: /\b(decorator|generator|yield|comprehension|gil|tuple|dictionary)\b/i, concept: "Python Core & Data Model" },
];

function deriveQuestionConcept(question, fallbackTopic = "General") {
  if (
    question?.concept &&
    String(question.concept).trim() &&
    String(question.concept).trim().toLowerCase() !== String(fallbackTopic || "").trim().toLowerCase()
  ) {
    return String(question.concept).trim();
  }
  const text = `${question?.question || ""} ${question?.explanation || ""}`;
  for (const entry of CONCEPT_MATCHERS) {
    if (entry.pattern.test(text)) {
      return entry.concept;
    }
  }
  return `${fallbackTopic || "Core"} Fundamentals`;
}

function scoreCuratedCandidate(q, { difficulty = "medium", weakTerms = [] } = {}) {
  const diffOrder = { easy: 0, medium: 1, hard: 2 };
  let score = 0;

  // Prefer questions matching requested difficulty
  const targetRank = diffOrder[String(difficulty || "medium").toLowerCase()] ?? 1;
  const qRank = diffOrder[String(q?.difficulty || "medium").toLowerCase()] ?? 1;
  const diffDelta = Math.abs(targetRank - qRank);
  if (diffDelta === 0) score += 6;
  else if (diffDelta === 1) score += 2;

  // Prefer questions targeting user's verified weak concepts / weak areas
  if (weakTerms.length > 0) {
    const searchable = `${q?.concept || ""} ${q?.skill || ""} ${q?.question || ""} ${q?.explanation || ""}`.toLowerCase();
    for (const term of weakTerms) {
      if (term.length >= 2 && searchable.includes(term)) {
        score += 8;
        break;
      }
    }
  }

  return score;
}

function getCuratedQuestions({
  topic = "General",
  type = "technical",
  difficulty = "medium",
  count = 10,
  excludedIds = [],
  excludedFingerprints = new Set(),
  seenQuestions = [],
  weakAreas = [],
} = {}) {
  const normalizedKey = normalizeTopicKey(topic);
  const excludedSet = new Set(excludedIds.map(String));
  const excludedFpSet = excludedFingerprints instanceof Set
    ? excludedFingerprints
    : new Set(Array.isArray(excludedFingerprints) ? excludedFingerprints : []);
  const weakTerms = Array.from(
    new Set(
      (Array.isArray(weakAreas) ? weakAreas : [])
        .map((w) => String(typeof w === "string" ? w : w?.concept || w?.area || w?.topic || "").trim().toLowerCase())
        .filter((w) => w.length >= 2)
    )
  );

  let pool = QUESTION_BANK[normalizedKey];

  if (!pool || pool.length === 0) {
    if (type === "aptitude" || normalizedKey.includes("percent")) {
      pool = QUESTION_BANK.percentages;
    } else if (type === "logical_reasoning" || normalizedKey.includes("series")) {
      pool = QUESTION_BANK["number series"];
    } else if (type === "verbal") {
      pool = QUESTION_BANK.grammar;
    } else if (type === "coding") {
      pool = QUESTION_BANK.arrays || QUESTION_BANK.javascript;
    } else {
      pool = QUESTION_BANK.javascript;
    }
  }

  // 1. Filter out previously attempted question IDs, fingerprints, and semantic duplicates
  const unattempted = [];
  for (const q of pool) {
    if (excludedSet.has(String(q.questionId))) continue;
    const fp = q.fingerprint || computeQuestionFingerprint(q);
    if (excludedFpSet.has(fp)) continue;
    if (seenQuestions.length > 0 && isSemanticDuplicate(q, seenQuestions, { threshold: 0.70 }).isDuplicate) {
      continue;
    }
    unattempted.push(q);
  }

  // Rank unattempted candidates by weak-concept relevance and difficulty fit
  unattempted.sort(
    (a, b) =>
      scoreCuratedCandidate(b, { difficulty, weakTerms }) -
      scoreCuratedCandidate(a, { difficulty, weakTerms })
  );

  const selected = [];
  for (const q of unattempted) {
    if (selected.length >= count) break;
    if (!isSemanticDuplicate(q, selected, { threshold: 0.70 }).isDuplicate) {
      const resolvedConcept = deriveQuestionConcept(q, topic || q.topic || "General");
      selected.push({
        ...q,
        concept: resolvedConcept,
        type: q.category || type,
        topic: topic || q.topic || "General",
      });
    }
  }

  // 2. Dynamic procedural generators for math, aptitude & reasoning if more questions needed
  const dynLimit = Math.max(count * 10, 150);
  let dynAttempts = 0;
  while (selected.length < count && dynAttempts < dynLimit) {
    dynAttempts++;
    let dynamicQ = null;

    if (normalizedKey === "number series" || (type === "logical_reasoning" && !pool)) {
      dynamicQ = generateDynamicNumberSeries(difficulty);
    } else if (normalizedKey === "percentages") {
      dynamicQ = generateDynamicPercentages(difficulty);
    } else if (normalizedKey === "profit and loss") {
      dynamicQ = generateDynamicProfitAndLoss(difficulty);
    } else if (normalizedKey === "ratio") {
      dynamicQ = generateDynamicRatio(difficulty);
    } else if (normalizedKey === "simple interest") {
      dynamicQ = generateDynamicSimpleInterest(difficulty);
    }

    if (dynamicQ) {
      if (
        !isSemanticDuplicate(dynamicQ, selected, { threshold: 0.70 }).isDuplicate &&
        (!seenQuestions.length || !isSemanticDuplicate(dynamicQ, seenQuestions, { threshold: 0.70 }).isDuplicate)
      ) {
        selected.push({
          ...dynamicQ,
          type: dynamicQ.category || type,
          topic: topic || "General",
        });
      }
    } else {
      break;
    }
  }

  // 3. Pool exhaustion handling: when user has exhausted the unattempted pool for this topic
  // Ensure we NEVER produce duplicate questions within the SAME session!
  if (selected.length < count && pool && pool.length > 0) {
    for (const base of pool) {
      if (selected.length >= count) break;
      // Never duplicate within the current session
      if (isSemanticDuplicate(base, selected, { threshold: 0.70 }).isDuplicate) {
        continue;
      }

      // Assign a cycle-aware ID if this question was already in excludedSet
      const isRevisit = excludedSet.has(String(base.questionId));
      const qId = isRevisit
        ? `${base.questionId}_cycle_${Date.now()}_${selected.length + 1}`
        : base.questionId;

      const resolvedConcept = deriveQuestionConcept(base, topic || "General");
      selected.push({
        ...base,
        questionId: qId,
        concept: resolvedConcept,
        type: base.category || type,
        topic: topic || "General",
      });
    }
  }

  return selected.slice(0, count);
}

module.exports = {
  QUESTION_BANK,
  TOPIC_ALIASES,
  normalizeTopicKey,
  deriveQuestionConcept,
  getCuratedQuestions,
  generateDynamicNumberSeries,
  generateDynamicPercentages,
  generateDynamicProfitAndLoss,
  generateDynamicRatio,
  generateDynamicSimpleInterest,
};
