"use strict";

/**
 * High-yield curated questions for Technical topics.
 * Every question meets CareerForge AI strict validation:
 * - Exactly 4 distinct options
 * - correctAnswer strictly present in options
 * - Meaningful explanation > 15 characters
 * - Zero placeholder / forbidden template text
 */

const TECHNICAL_BANKS = {
  // ==========================================
  // PYTHON SUPPLEMENT (Questions 16-20 to support full 20-count sessions)
  // ==========================================
  python_supplement: [
    {
      questionId: "prac_py_16",
      question: "What is the key functional difference between a Python generator and a regular function?",
      options: [
        "A generator uses 'yield' to produce values lazily on demand and maintains internal state between iterations",
        "A generator executes exclusively in multi-threaded C extensions",
        "A regular function cannot return collections or tuples",
        "A generator compiles directly to machine code rather than bytecode"
      ],
      correctAnswer: "A generator uses 'yield' to produce values lazily on demand and maintains internal state between iterations",
      explanation: "Generators return an iterator object that produces items one at a time using 'yield', avoiding allocating memory for the entire sequence at once.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_17",
      question: "What is the primary memory optimization provided by defining __slots__ in a Python class?",
      options: [
        "Prevents the creation of the default dynamic __dict__ instance dictionary, drastically reducing per-instance memory consumption",
        "Enables automatic GPU hardware acceleration for object attributes",
        "Forces class variables to be stored in CPU L1 cache",
        "Compresses object string attributes using zlib"
      ],
      correctAnswer: "Prevents the creation of the default dynamic __dict__ instance dictionary, drastically reducing per-instance memory consumption",
      explanation: "By defining __slots__, Python allocates a fixed amount of space for attributes instead of allocating a dynamic dictionary (__dict__) for every instance.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_py_18",
      question: "What capability does defining the __call__ magic method provide to a Python class?",
      options: [
        "Allows class instances to be invoked directly as callable functions (e.g. obj())",
        "Initializes class static variables when the module is imported",
        "Invokes the destructor when garbage collection cleans up the object",
        "Executes method calls in a separate background OS worker thread"
      ],
      correctAnswer: "Allows class instances to be invoked directly as callable functions (e.g. obj())",
      explanation: "Implementing __call__ turns instances of a class into callables, enabling object instances to maintain state across invocations while behaving syntactically like functions.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_19",
      question: "Which algorithm does Python use to resolve method inheritance order (MRO) in multiple inheritance hierarchies?",
      options: [
        "C3 Linearization algorithm",
        "Dijkstra's Shortest Path algorithm",
        "Depth-First Search with backtracking",
        "Breadth-First Search with topological sorting"
      ],
      correctAnswer: "C3 Linearization algorithm",
      explanation: "Python adopts the C3 Linearization algorithm to compute a deterministic Method Resolution Order (MRO) while respecting monotonicity and local precedence.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_py_20",
      question: "What is the key difference between @classmethod and @staticmethod in Python?",
      options: [
        "@classmethod receives the class object (cls) as its first implicit parameter; @staticmethod receives neither self nor cls",
        "@classmethod can only be called from class instances; @staticmethod can only be called from module scope",
        "@staticmethod automatically memoizes return values; @classmethod does not",
        "@classmethod cannot access class attributes or subclass methods"
      ],
      correctAnswer: "@classmethod receives the class object (cls) as its first implicit parameter; @staticmethod receives neither self nor cls",
      explanation: "Class methods receive the class itself as 'cls', allowing factory patterns and class state mutation, whereas static methods behave like plain functions attached to a class namespace.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_21",
      question: "What is the primary role of the asyncio event loop in asynchronous Python?",
      options: [
        "Manages and distributes the execution of cooperative coroutines and I/O events on a single thread",
        "Spawns a new native OS thread for every async def function call",
        "Encrypts data payloads transmitted over asynchronous WebSockets",
        "Compiles Python bytecode to native machine instructions at runtime"
      ],
      correctAnswer: "Manages and distributes the execution of cooperative coroutines and I/O events on a single thread",
      explanation: "asyncio uses an event loop to run cooperative tasks and handle non-blocking socket I/O multiplexing without multi-threaded lock overhead.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_py_22",
      question: "What is the difference between a Python set and a frozenset?",
      options: [
        "set is mutable and cannot be used as dictionary keys; frozenset is immutable and hashable",
        "frozenset can only store numbers; set stores strings",
        "set stores sorted items; frozenset is unsorted",
        "frozenset is stored on disk; set is stored in RAM"
      ],
      correctAnswer: "set is mutable and cannot be used as dictionary keys; frozenset is immutable and hashable",
      explanation: "frozenset is an immutable, hashable variant of set. Because its contents cannot change after creation, it can be used as dictionary keys or elements of other sets.",
      difficulty: "easy",
      category: "technical",
    },
  ],

  // ==========================================
  // HTML (15 questions)
  // ==========================================
  html: [
    {
      questionId: "prac_html_1",
      question: "What is the primary benefit of using semantic HTML5 elements like <article>, <section>, and <nav> instead of generic <div> tags?",
      options: [
        "Improves accessibility for screen readers and search engine indexability by conveying structural meaning",
        "Automatically centers child elements using CSS grid without styling",
        "Compiles the document into a compressed binary DOM tree in modern browsers",
        "Enables background service worker threading for DOM nodes"
      ],
      correctAnswer: "Improves accessibility for screen readers and search engine indexability by conveying structural meaning",
      explanation: "Semantic elements provide clear contextual meaning to user agents, assistive technologies, and web crawlers, improving accessibility and SEO.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_2",
      question: "How does the 'defer' attribute on a <script> tag alter browser script execution compared to 'async'?",
      options: [
        "'defer' downloads scripts in parallel and executes them strictly in document order after the DOM is fully parsed",
        "'defer' halts HTML parsing immediately until the script downloads and executes",
        "'async' executes scripts only after the DOMContentLoaded event fires",
        "'defer' executes scripts before any CSS style sheets are fetched"
      ],
      correctAnswer: "'defer' downloads scripts in parallel and executes them strictly in document order after the DOM is fully parsed",
      explanation: "Both async and defer fetch in parallel, but async executes as soon as downloaded (interrupting parsing), while defer preserves execution order and waits until HTML parsing finishes.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_html_3",
      question: "What is the purpose of the <!DOCTYPE html> declaration at the beginning of an HTML document?",
      options: [
        "Informs the browser to render the page in modern Standards Mode rather than Quirks Mode",
        "Imports the HTML5 standard library into the JavaScript global scope",
        "Encrypts the document transmission over HTTPS protocols",
        "Allocates browser memory for DOM manipulation events"
      ],
      correctAnswer: "Informs the browser to render the page in modern Standards Mode rather than Quirks Mode",
      explanation: "<!DOCTYPE html> is the minimal doctype declaration required to ensure modern rendering engines operate in standards mode according to W3C specifications.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_4",
      question: "Which HTML attribute provides alternative descriptive text for users who rely on screen readers or when images fail to render?",
      options: ["alt", "title", "aria-hidden", "src-desc"],
      correctAnswer: "alt",
      explanation: "The 'alt' attribute provides critical text alternatives for non-text image content, satisfying WCAG accessibility requirements.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_5",
      question: "What is the security purpose of the rel='noopener noreferrer' attribute when opening external links with target='_blank'?",
      options: [
        "Prevents the newly opened tab from accessing the opening page via window.opener and strips referral HTTP headers",
        "Encrypts cross-origin cookies transferred between tabs",
        "Blocks third-party advertisements and pop-ups on the host domain",
        "Forces the browser to open the target link in a private browsing sandbox"
      ],
      correctAnswer: "Prevents the newly opened tab from accessing the opening page via window.opener and strips referral HTTP headers",
      explanation: "Without rel='noopener', target='_blank' allows the target page to manipulate window.opener.location, enabling reverse tabnabbing phishing exploits.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_html_6",
      question: "How does localStorage differ from sessionStorage in HTML Web Storage?",
      options: [
        "localStorage data persists indefinitely until cleared; sessionStorage data is deleted when the browser tab or window closes",
        "localStorage stores binary blobs; sessionStorage stores only UTF-8 strings",
        "sessionStorage data is sent automatically with every outgoing HTTP header",
        "localStorage is scoped strictly to the current top-level iframe"
      ],
      correctAnswer: "localStorage data persists indefinitely until cleared; sessionStorage data is deleted when the browser tab or window closes",
      explanation: "localStorage provides persistent origin-scoped key-value storage across sessions, whereas sessionStorage is tied strictly to the lifecycle of the specific browser tab.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_7",
      question: "What is the purpose of the <meta name='viewport' content='width=device-width, initial-scale=1.0'> tag?",
      options: [
        "Controls the layout viewport dimension and zoom scaling on mobile devices for responsive rendering",
        "Forces desktop monitors to match mobile aspect ratios",
        "Pre-renders responsive images in device memory buffers",
        "Enables WebGL 3D hardware rendering in the browser"
      ],
      correctAnswer: "Controls the layout viewport dimension and zoom scaling on mobile devices for responsive rendering",
      explanation: "The viewport meta tag instructs mobile browsers to render the page at the device's actual screen width and sets the initial zoom scale to 1:1.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_8",
      question: "What is the role of the HTML <template> tag?",
      options: [
        "Holds client-side HTML markup that is parsed but not rendered until instantiated dynamically via JavaScript",
        "Defines a server-side template engine tag for Node.js",
        "Applies pre-defined layout themes across multiple web pages",
        "Caches static CSS stylesheets in browser cache"
      ],
      correctAnswer: "Holds client-side HTML markup that is parsed but not rendered until instantiated dynamically via JavaScript",
      explanation: "<template> contents are inert DOM fragments that do not render or execute scripts until cloned and appended into the active DOM document.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_html_9",
      question: "Which attribute on an <input> element binds it directly to an external <datalist> for autocomplete suggestions?",
      options: ["list", "autocomplete", "datalist", "source"],
      correctAnswer: "list",
      explanation: "The 'list' attribute accepts the id of a <datalist> element containing predefined <option> suggestions for the text input.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_html_10",
      question: "In HTML forms, what is the default value of the 'method' attribute on a <form> tag if omitted?",
      options: ["GET", "POST", "PUT", "FETCH"],
      correctAnswer: "GET",
      explanation: "The HTML standard defines GET as the default form submission method, appending input values to the query string.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_html_11",
      question: "What is the primary function of the ARIA attribute aria-live in accessible web applications?",
      options: [
        "Notifies assistive screen readers of dynamic content updates without requiring a full page refresh",
        "Enables real-time WebRTC audio streaming to the client",
        "Tracks live user cursor coordinates for heatmaps",
        "Triggers automatic browser speech recognition"
      ],
      correctAnswer: "Notifies assistive screen readers of dynamic content updates without requiring a full page refresh",
      explanation: "aria-live ('polite' or 'assertive') informs screen readers to announce changes to a DOM region when dynamic updates occur.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_html_12",
      question: "What is the difference between the HTML <i> tag and the <em> tag?",
      options: [
        "<em> conveys semantic emphasis (influencing screen reader intonation); <i> represents alternate voice or technical terms purely visually",
        "<i> is semantic while <em> is purely decorative styling",
        "<em> renders text in bold; <i> renders text in italics",
        "<i> is deprecated in HTML5 while <em> is valid"
      ],
      correctAnswer: "<em> conveys semantic emphasis (influencing screen reader intonation); <i> represents alternate voice or technical terms purely visually",
      explanation: "<em> imparts linguistic stress emphasis to the sentence, while <i> represents text in an alternate voice or mood without conveying emphasis.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_html_13",
      question: "What does the 'sandbox' attribute on an <iframe> do?",
      options: [
        "Applies strict security restrictions preventing script execution, form submission, and same-origin access unless explicitly permitted",
        "Creates a virtual 3D canvas environment for physics engines",
        "Runs the iframe content inside an isolated Docker container",
        "Blocks incoming HTTP network requests to external domains"
      ],
      correctAnswer: "Applies strict security restrictions preventing script execution, form submission, and same-origin access unless explicitly permitted",
      explanation: "The 'sandbox' attribute restricts capabilities of untrusted iframe content, lifting specific restrictions only through flags like 'allow-scripts' or 'allow-forms'.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_html_14",
      question: "What does the 'preload' value for the 'rel' attribute on a <link> tag instruct the browser to do?",
      options: [
        "Fetches a critical resource declaratively early in the page lifecycle with high priority before browser parser discovery",
        "Downloads all future navigation links in the background",
        "Stores the linked stylesheet permanently in indexedDB",
        "Compiles JavaScript modules ahead of time"
      ],
      correctAnswer: "Fetches a critical resource declaratively early in the page lifecycle with high priority before browser parser discovery",
      explanation: "<link rel='preload'> tells the browser to initiate a mandatory high-priority fetch for a key asset (fonts, hero images, scripts) ahead of standard parser scheduling.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_html_15",
      question: "Which HTML5 API allows client-side JavaScript to run intensive computations in background threads without freezing the main UI thread?",
      options: ["Web Workers", "Service Workers", "WebSockets", "Shadow DOM"],
      correctAnswer: "Web Workers",
      explanation: "Web Workers provide true operating-system-level background threads for running compute-heavy tasks without blocking the browser event loop or rendering UI.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // CSS (15 questions)
  // ==========================================
  css: [
    {
      questionId: "prac_css_1",
      question: "In the CSS Box Model, what components make up the total calculated width of an element when using 'box-sizing: content-box'?",
      options: [
        "Width + padding-left + padding-right + border-left + border-right",
        "Width only, because padding and borders are contained inside",
        "Width + margin-left + margin-right only",
        "Width + padding + border + margin combined"
      ],
      correctAnswer: "Width + padding-left + padding-right + border-left + border-right",
      explanation: "Under 'content-box', the CSS 'width' property applies strictly to the content area, so borders and padding add onto the total rendered width.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_css_2",
      question: "What is the primary behavioral difference between CSS Flexbox and CSS Grid?",
      options: [
        "Flexbox is one-dimensional (content flows primarily across a row OR a column); Grid is two-dimensional (aligns rows AND columns simultaneously)",
        "Flexbox is only for mobile layouts; Grid is only for desktop monitors",
        "Grid does not support gap properties between elements",
        "Flexbox cannot vertically center child elements"
      ],
      correctAnswer: "Flexbox is one-dimensional (content flows primarily across a row OR a column); Grid is two-dimensional (aligns rows AND columns simultaneously)",
      explanation: "Flexbox manages layout along a single main axis at a time, whereas CSS Grid establishes a 2D matrix controlling both rows and columns together.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_3",
      question: "What is the order of CSS selector specificity calculation from highest priority to lowest priority?",
      options: [
        "Inline styles > IDs > Classes/Attributes/Pseudo-classes > Elements/Pseudo-elements",
        "IDs > Inline styles > Classes > Elements",
        "Classes > IDs > Elements > Inline styles",
        "Elements > Classes > IDs > Inline styles"
      ],
      correctAnswer: "Inline styles > IDs > Classes/Attributes/Pseudo-classes > Elements/Pseudo-elements",
      explanation: "Specificity weighting assigns (1,0,0,0) for inline styles, (0,1,0,0) for ID selectors, (0,0,1,0) for class/attribute/pseudo-class selectors, and (0,0,0,1) for element selectors.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_css_4",
      question: "How does 'position: absolute' position an element within the DOM?",
      options: [
        "Relative to its closest ancestor element whose position is something other than 'static'",
        "Strictly relative to the top-left corner of the browser viewport at all times",
        "Directly below its preceding sibling element in normal document flow",
        "Relative to the document body root element exclusively"
      ],
      correctAnswer: "Relative to its closest ancestor element whose position is something other than 'static'",
      explanation: "An absolutely positioned element is removed from normal flow and positioned relative to its nearest positioned ancestor (relative, absolute, fixed, or sticky).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_css_5",
      question: "What is the difference between the CSS units 'rem' and 'em'?",
      options: [
        "'rem' is relative to the root <html> font-size; 'em' is relative to the font-size of the element's direct parent",
        "'rem' stands for responsive millimeters; 'em' stands for elastic millimeters",
        "'em' is fixed across all screen sizes; 'rem' scales with browser window width",
        "'rem' applies only to padding; 'em' applies only to font size"
      ],
      correctAnswer: "'rem' is relative to the root <html> font-size; 'em' is relative to the font-size of the element's direct parent",
      explanation: "1rem equals the root element's font-size (typically 16px by default), avoiding compound nesting multiplication issues caused by cascading 'em' values.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_6",
      question: "What condition creates a new Stacking Context in CSS?",
      options: [
        "An element with position: relative/absolute and a z-index other than 'auto', or opacity less than 1",
        "Any element with display: flex applied to it",
        "Adding a margin-top greater than 50px to a block element",
        "Applying a CSS border-radius greater than 50%"
      ],
      correctAnswer: "An element with position: relative/absolute and a z-index other than 'auto', or opacity less than 1",
      explanation: "Stacking contexts isolate z-index hierarchies; they are triggered by positioned elements with integer z-index, opacity < 1, transforms, filters, and mix-blend-mode.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_css_7",
      question: "What does the CSS property 'display: none' do compared to 'visibility: hidden'?",
      options: [
        "'display: none' removes the element from document layout flow entirely; 'visibility: hidden' hides it while preserving its layout space",
        "'visibility: hidden' deletes the element from the DOM tree",
        "'display: none' reduces opacity to 0 but keeps the element clickable",
        "'visibility: hidden' triggers an asynchronous reflow on every frame"
      ],
      correctAnswer: "'display: none' removes the element from document layout flow entirely; 'visibility: hidden' hides it while preserving its layout space",
      explanation: "display: none prevents render tree generation and takes zero space. visibility: hidden paints the element invisible while preserving its dimensions and surrounding layout.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_css_8",
      question: "What does the CSS rule 'justify-content: space-between' do on a flex container?",
      options: [
        "Distributes flex items evenly along the main axis, placing the first item flush against the start and the last item flush against the end",
        "Centers all child flex items in the middle of the container with equal margins",
        "Places equal blank space around every flex item including outer boundaries",
        "Aligns items along the cross axis perpendicular to flex direction"
      ],
      correctAnswer: "Distributes flex items evenly along the main axis, placing the first item flush against the start and the last item flush against the end",
      explanation: "space-between pushes the first child to the leading edge, the last child to the trailing edge, and distributes remaining free space equally between intermediate items.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_css_9",
      question: "What is the purpose of the CSS 'clamp(min, preferred, max)' function?",
      options: [
        "Restricts a property value between a defined lower bound, flexible preferred calculation, and upper bound",
        "Snaps element dimensions to 8px grid multiples automatically",
        "Limits the number of lines of text before truncating with an ellipsis",
        "Clamps RGB color channels to prevent color distortion"
      ],
      correctAnswer: "Restricts a property value between a defined lower bound, flexible preferred calculation, and upper bound",
      explanation: "clamp(MIN, VAL, MAX) enables fluid responsive typography and spacing (e.g., clamp(1rem, 2.5vw, 2rem)) without requiring multiple media query breakpoints.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_10",
      question: "What is CSS BEM methodology designed to accomplish?",
      options: [
        "A naming convention (Block__Element--Modifier) that creates modular, reusable styles and minimizes specificity conflicts",
        "A JavaScript build tool that bundles CSS modules into web components",
        "A browser rendering optimization that skips reflows on animations",
        "A binary encryption method for inline stylesheets"
      ],
      correctAnswer: "A naming convention (Block__Element--Modifier) that creates modular, reusable styles and minimizes specificity conflicts",
      explanation: "BEM organizes CSS into standalone Blocks, constituent Elements (Block__Element), and state Modifiers (Block--Modifier) with flat single-class specificity.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_11",
      question: "Which CSS pseudo-class matches elements that match ANY selector in a provided argument list without adding compound specificity?",
      options: [":where()", ":is()", ":has()", ":not()"],
      correctAnswer: ":where()",
      explanation: ":where(selector1, selector2) matches any item in the list while always possessing exactly zero (0,0,0) specificity, making overrides trivial.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_css_12",
      question: "What does the CSS 'content-visibility: auto' property do to improve page rendering performance?",
      options: [
        "Skips layout, style, and painting for off-screen elements until they approach the user viewport",
        "Compresses text nodes inside DOM containers using Brotli",
        "Replaces raster images with SVG vector shapes automatically",
        "Pre-renders all hidden dropdown menus in a background worker"
      ],
      correctAnswer: "Skips layout, style, and painting for off-screen elements until they approach the user viewport",
      explanation: "content-visibility: auto instructs the browser rendering engine to skip the initial rendering work for off-screen elements, dramatically reducing initial page load time.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_css_13",
      question: "Why are CSS 'transform' and 'opacity' animations preferred over animating 'top', 'left', or 'width'?",
      options: [
        "They execute on the GPU Compositor thread without triggering expensive Layout (reflow) or Paint recalculations",
        "They automatically pause when the battery level drops below 20%",
        "They are supported in legacy text-only terminals",
        "They bypass CSS specificity checks during keyframe execution"
      ],
      correctAnswer: "They execute on the GPU Compositor thread without triggering expensive Layout (reflow) or Paint recalculations",
      explanation: "Animating transform and opacity allows the compositor to composite layers on the GPU at 60fps without triggering the expensive Layout or Paint pipeline stages.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_14",
      question: "What does the pseudo-class selector ':has()' allow developers to do in modern CSS?",
      options: [
        "Select an ancestor element based on its descendant elements or state (parent selector capability)",
        "Select elements that have inline styles applied to them",
        "Check whether a JavaScript variable exists in global window scope",
        "Verify if an image file has finished downloading"
      ],
      correctAnswer: "Select an ancestor element based on its descendant elements or state (parent selector capability)",
      explanation: "The :has() relational pseudo-class enables developers to style parent containers conditionally based on their child elements or states (e.g., card:has(img)).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_css_15",
      question: "What is Margin Collapsing in CSS?",
      options: [
        "When the adjoining vertical margins of two block elements combine into a single margin equal to the maximum of the two",
        "When horizontal margins overlap on flex items",
        "When a margin becomes negative due to window resize events",
        "When padding cancels out an equal sized margin"
      ],
      correctAnswer: "When the adjoining vertical margins of two block elements combine into a single margin equal to the maximum of the two",
      explanation: "In normal block flow, adjacent top and bottom margins collapse into a single margin whose size is the largest individual margin value.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // NODE.JS (15 questions)
  // ==========================================
  "node.js": [
    {
      questionId: "prac_node_1",
      question: "What library provides the underlying cross-platform asynchronous I/O and event loop abstraction for Node.js?",
      options: ["libuv", "V8", "BoringSSL", "Zlib"],
      correctAnswer: "libuv",
      explanation: "libuv is the multi-platform C library that handles the thread pool, event loop, file system operations, and network sockets in Node.js.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_node_2",
      question: "What is the key timing difference between process.nextTick() and setImmediate() in Node.js?",
      options: [
        "process.nextTick() runs immediately after the current operation finishes before the event loop advances; setImmediate() runs in the Check phase",
        "setImmediate() has higher execution priority than process.nextTick()",
        "process.nextTick() schedules tasks on the OS thread pool",
        "setImmediate() executes only when all network sockets close"
      ],
      correctAnswer: "process.nextTick() runs immediately after the current operation finishes before the event loop advances; setImmediate() runs in the Check phase",
      explanation: "process.nextTick() callbacks are processed in the microtask queue immediately after the current phase completes, before the event loop continues to the next phase.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_3",
      question: "What is the primary architectural purpose of Streams in Node.js?",
      options: [
        "Processing continuous data chunk-by-chunk in memory buffers rather than reading the entire payload into RAM at once",
        "Managing multiple worker threads across CPU cores",
        "Encrypting database connections using TLS certificates",
        "Rendering HTML templates asynchronously"
      ],
      correctAnswer: "Processing continuous data chunk-by-chunk in memory buffers rather than reading the entire payload into RAM at once",
      explanation: "Streams allow reading and transforming large files or network payloads chunk by chunk, keeping memory consumption low and enabling backpressure handling.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_node_4",
      question: "What happens in a Node.js Stream pipeline when a consumer reads data slower than the producer writes it?",
      options: [
        "Backpressure signals the readable stream to pause pushing data until the writable buffer drains below highWaterMark",
        "The process crashes with an Out Of Memory (OOM) heap error",
        "The stream automatically drops the slowest 50% of chunks",
        "The data is written to a temporary hard drive swap file"
      ],
      correctAnswer: "Backpressure signals the readable stream to pause pushing data until the writable buffer drains below highWaterMark",
      explanation: "Backpressure is the mechanism where stream.write() returns false when internal buffers are full, notifying the producer to pause until the 'drain' event fires.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_node_5",
      question: "What will happen if an EventEmitter emits an 'error' event and there are no listeners registered for 'error'?",
      options: [
        "Node.js throws an unhandled error exception and terminates the process with a non-zero exit code",
        "The error is silently printed to console.warn and ignored",
        "The event is queued until an error listener is attached later",
        "Node.js automatically retries the operation 3 times"
      ],
      correctAnswer: "Node.js throws an unhandled error exception and terminates the process with a non-zero exit code",
      explanation: "EventEmitter has special behavior for 'error': if no listener is attached, an unhandled exception is thrown, crashing the application unless caught by uncaughtException.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_6",
      question: "What is the default size of the libuv thread pool used for file system, DNS lookup, and crypto operations in Node.js?",
      options: ["4 threads", "1 thread", "16 threads", "Unlimited threads"],
      correctAnswer: "4 threads",
      explanation: "The default libuv thread pool size is 4, configurable via the UV_THREADPOOL_SIZE environment variable up to 1024.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_7",
      question: "How does the Node.js Cluster module scale HTTP server applications across multi-core processors?",
      options: [
        "Forks multiple child processes sharing the same server port using round-robin IPC connection distribution",
        "Creates lightweight virtual threads inside the V8 JavaScript heap",
        "Transfers HTTP requests to external NGINX reverse proxies",
        "Splits memory heaps across hardware CPU caches"
      ],
      correctAnswer: "Forks multiple child processes sharing the same server port using round-robin IPC connection distribution",
      explanation: "The cluster module forks identical child worker processes that share server ports, allowing multi-core CPU utilization without changing application code.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_node_8",
      question: "What is the difference between CommonJS (CJS) and ECMAScript Modules (ESM) in Node.js regarding module loading?",
      options: [
        "CJS loads modules synchronously via require(); ESM imports modules asynchronously and supports static tree shaking",
        "CJS is compiled ahead-of-time; ESM is interpreted line-by-line",
        "ESM does not support importing JSON or third-party packages",
        "CJS runs in worker threads; ESM runs in the main thread"
      ],
      correctAnswer: "CJS loads modules synchronously via require(); ESM imports modules asynchronously and supports static tree shaking",
      explanation: "CommonJS uses synchronous runtime resolution via require(), while ESM uses static asynchronous module loading enabling top-level await and tree shaking.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_9",
      question: "What is the role of Buffer in Node.js?",
      options: [
        "Provides a way to handle raw octet binary data allocated outside the V8 heap in native memory",
        "Acts as a temporary database cache for MongoDB queries",
        "Stores parsed JSON strings before sending over HTTP",
        "Manages session cookies in Express applications"
      ],
      correctAnswer: "Provides a way to handle raw octet binary data allocated outside the V8 heap in native memory",
      explanation: "The Buffer class is designed to handle raw binary data streams directly in memory allocated outside the V8 garbage-collected heap.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_10",
      question: "What is the difference between child_process.exec() and child_process.spawn() in Node.js?",
      options: [
        "exec() buffers the entire command output in memory before returning; spawn() streams stdout/stderr chunks via streams",
        "spawn() runs commands in a subshell; exec() does not",
        "exec() is asynchronous while spawn() blocks the main thread",
        "spawn() can only execute Python scripts"
      ],
      correctAnswer: "exec() buffers the entire command output in memory before returning; spawn() streams stdout/stderr chunks via streams",
      explanation: "exec() invokes a shell and buffers output up to maxBuffer (default 1MB), whereas spawn() streams data in chunks without memory limits.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_node_11",
      question: "Which Node.js core module allows creating worker threads that share memory via SharedArrayBuffer?",
      options: ["worker_threads", "cluster", "child_process", "v8_threads"],
      correctAnswer: "worker_threads",
      explanation: "The worker_threads module enables running multiple JavaScript execution threads sharing memory via SharedArrayBuffer and MessageChannel communication.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_12",
      question: "In Express.js middleware architecture, what happens if a middleware function does NOT call next() or send a response?",
      options: [
        "The HTTP request hangs indefinitely until the client or server times out",
        "Express automatically passes control to the next route handler",
        "The server throws a 500 Internal Server Error immediately",
        "The request is rerouted to the home index page"
      ],
      correctAnswer: "The HTTP request hangs indefinitely until the client or server times out",
      explanation: "Express middleware must either invoke next() to pass control down the chain or terminate the request by sending a response (e.g., res.send()); otherwise the connection hangs.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_node_13",
      question: "What does the NODE_ENV=production environment variable typically do in Node.js applications?",
      options: [
        "Enables view template caching, suppresses detailed stack traces, and optimizes package runtime performance",
        "Forces the application to run over HTTPS with automated TLS certificate renewal",
        "Enables automatic clustering across all CPU cores",
        "Restricts database queries to read-only transactions"
      ],
      correctAnswer: "Enables view template caching, suppresses detailed stack traces, and optimizes package runtime performance",
      explanation: "Frameworks like Express check NODE_ENV === 'production' to cache compiled templates, avoid logging internal errors to clients, and disable development debugging overhead.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_node_14",
      question: "What is the purpose of the 'unhandledRejection' event on the Node.js process object?",
      options: [
        "Fires whenever a Promise rejects without an attached .catch() handler or try/catch block",
        "Catches synchronous runtime syntax errors",
        "Monitors disconnected WebSocket connections",
        "Logs dropped TCP network packets"
      ],
      correctAnswer: "Fires whenever a Promise rejects without an attached .catch() handler or try/catch block",
      explanation: "process.on('unhandledRejection') listens for any unhandled rejected promise, allowing graceful shutdown and structured logging before Node.js terminates.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_node_15",
      question: "How does the Node.js garbage collector determine when memory can be freed from the heap?",
      options: [
        "V8 uses generational garbage collection (Scavenge for young generation, Mark-Sweep-Compact for old generation) tracking reachable roots",
        "Deallocates memory immediately when a function scope closes",
        "Clears all objects older than 5 minutes every hour",
        "Requires manual invocation of free() by the programmer"
      ],
      correctAnswer: "V8 uses generational garbage collection (Scavenge for young generation, Mark-Sweep-Compact for old generation) tracking reachable roots",
      explanation: "V8 organizes memory into young and old generations, using fast Scavenger pointer swaps for short-lived items and Mark-Sweep-Compact for long-lived surviving objects.",
      difficulty: "hard",
      category: "technical",
    },
  ],

  // ==========================================
  // DOCKER (15 questions)
  // ==========================================
  docker: [
    {
      questionId: "prac_doc_1",
      question: "What is the primary architectural difference between a Docker container and a traditional Virtual Machine?",
      options: [
        "Containers share the host OS kernel and isolate user space using Linux cgroups and namespaces; VMs require a hypervisor and full guest OS",
        "Containers emulate hardware chips; VMs run natively on the host CPU",
        "Containers cannot run Linux applications on Windows hosts",
        "VMs share memory caches; containers have dedicated RAM chips"
      ],
      correctAnswer: "Containers share the host OS kernel and isolate user space using Linux cgroups and namespaces; VMs require a hypervisor and full guest OS",
      explanation: "Docker containers share the underlying host kernel, making them lightweight, fast to start, and memory-efficient compared to VMs with full guest OS overhead.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_doc_2",
      question: "In a Dockerfile, what is the difference between the ENTRYPOINT and CMD instructions?",
      options: [
        "ENTRYPOINT defines the default executable that always runs; CMD provides default arguments that can be easily overridden from the command line",
        "CMD runs at image build time; ENTRYPOINT runs at container runtime",
        "ENTRYPOINT can only execute shell scripts; CMD executes binary files",
        "CMD defines container environment variables; ENTRYPOINT defines network ports"
      ],
      correctAnswer: "ENTRYPOINT defines the default executable that always runs; CMD provides default arguments that can be easily overridden from the command line",
      explanation: "ENTRYPOINT configures the container to run as an executable. CMD parameters are appended to ENTRYPOINT and can be overridden by passing arguments to 'docker run'.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_3",
      question: "What is the primary benefit of Multi-stage builds in Dockerfiles?",
      options: [
        "Separates build environments from final production runtime images, resulting in significantly smaller and more secure images",
        "Allows containers to run on multiple Docker hosts simultaneously",
        "Compiles Docker images into standalone desktop executables",
        "Accelerates container network bandwidth between hosts"
      ],
      correctAnswer: "Separates build environments from final production runtime images, resulting in significantly smaller and more secure images",
      explanation: "Multi-stage builds allow compiling code and installing devDependencies in an initial build stage, copying only the final artifact into a minimal production image.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_4",
      question: "What is the difference between Docker Volumes and Bind Mounts?",
      options: [
        "Volumes are managed completely by Docker in host storage areas (/var/lib/docker/volumes); Bind mounts map directly to arbitrary host directories",
        "Bind mounts persist data after container removal; Volumes do not",
        "Volumes can only store read-only data files",
        "Bind mounts are stored in cloud object storage"
      ],
      correctAnswer: "Volumes are managed completely by Docker in host storage areas (/var/lib/docker/volumes); Bind mounts map directly to arbitrary host directories",
      explanation: "Docker volumes are isolated and managed entirely by Docker, offering higher performance and portability, while bind mounts tie directly to specific host file paths.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_5",
      question: "Why should developers place 'COPY package*.json ./' and 'RUN npm install' BEFORE 'COPY . .' in a Node.js Dockerfile?",
      options: [
        "To take advantage of Docker layer caching so dependencies are only re-installed when package files change",
        "To prevent npm from installing malware packages",
        "Because npm cannot read files in the root container directory",
        "To compile JavaScript into WebAssembly automatically"
      ],
      correctAnswer: "To take advantage of Docker layer caching so dependencies are only re-installed when package files change",
      explanation: "Docker caches intermediate image layers. If package.json hasn't changed, Docker reuses the cached node_modules layer instead of running a slow npm install on every code edit.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_doc_6",
      question: "What does the command 'docker-compose down -v' do?",
      options: [
        "Stops and removes containers, networks, and all named volumes declared in the Compose file",
        "Downloads the latest image versions from Docker Hub",
        "Exports container logs into a verbose text file",
        "Deletes all images on the host machine"
      ],
      correctAnswer: "Stops and removes containers, networks, and all named volumes declared in the Compose file",
      explanation: "The -v (or --volumes) flag instructs docker compose down to delete named persistent volumes created by the compose configuration along with the containers.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_7",
      question: "What is the purpose of a .dockerignore file?",
      options: [
        "Prevents unnecessary files (e.g., node_modules, .git, temp files) from being sent into the Docker build context, speeding up builds",
        "Lists Docker containers that should never be stopped",
        "Disables specific Docker daemon logging events",
        "Blocks incoming HTTP network traffic from blacklisted IPs"
      ],
      correctAnswer: "Prevents unnecessary files (e.g., node_modules, .git, temp files) from being sent into the Docker build context, speeding up builds",
      explanation: "The .dockerignore file excludes files and directories from the build context sent to the Docker daemon, shrinking build context size and preserving image layer cache.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_doc_8",
      question: "What Linux kernel mechanism is used by Docker to limit the maximum CPU and Memory resources a container can consume?",
      options: ["cgroups (Control Groups)", "namespaces", "seccomp", "iptables"],
      correctAnswer: "cgroups (Control Groups)",
      explanation: "Linux cgroups throttle and limit hardware resources (CPU shares, memory quotas, disk I/O) assigned to container processes.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_doc_9",
      question: "What Linux kernel feature isolates container view of processes, network interfaces, and file system mounts?",
      options: ["namespaces", "cgroups", "AppArmor", "SELinux"],
      correctAnswer: "namespaces",
      explanation: "Linux namespaces isolate system resources (PID, NET, MNT, IPC, UTS, USER), making processes inside a container feel like they are running on their own private OS.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_doc_10",
      question: "What does the command 'docker run -p 8080:80 nginx' accomplish?",
      options: [
        "Forwards incoming traffic from host port 8080 to container port 80 running Nginx",
        "Restricts Nginx to run only between 8080ms and 80ms intervals",
        "Allocates 8080MB of memory and 80% CPU to the container",
        "Runs 8080 parallel replicas of Nginx across 80 nodes"
      ],
      correctAnswer: "Forwards incoming traffic from host port 8080 to container port 80 running Nginx",
      explanation: "The -p (publish) flag format is <host_port>:<container_port>, routing host network requests to the internal container application port.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_doc_11",
      question: "What is a 'distroless' container image?",
      options: [
        "An image containing only the application and runtime dependencies, omitting package managers, shells, and standard OS utilities for security",
        "A container image that runs without a Linux kernel",
        "An image that does not support network communication",
        "A temporary testing container created by Docker daemon"
      ],
      correctAnswer: "An image containing only the application and runtime dependencies, omitting package managers, shells, and standard OS utilities for security",
      explanation: "Distroless images minimize attack surfaces and vulnerability scan flags by excluding bash shells, curl, and package managers, containing strictly the application runtime.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_doc_12",
      question: "What is the default network driver assigned to standalone containers when created in Docker?",
      options: ["bridge", "host", "overlay", "macvlan"],
      correctAnswer: "bridge",
      explanation: "The default network driver is 'bridge', providing a private internal software bridge network with NAT translation to communicate with the host and other containers.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_13",
      question: "What does the HEALTHCHECK instruction in a Dockerfile do?",
      options: [
        "Configures a periodic test command for Docker to verify whether the container application is functioning properly or unhealthy",
        "Scans container layers for known security vulnerabilities",
        "Monitors CPU temperature on the physical server",
        "Verifies container image checksums against Docker Hub"
      ],
      correctAnswer: "Configures a periodic test command for Docker to verify whether the container application is functioning properly or unhealthy",
      explanation: "HEALTHCHECK instructs Docker how to test the container (e.g. curl localhost:3000/health) and flags container status as healthy, starting, or unhealthy.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_doc_14",
      question: "What is the difference between 'docker stop' and 'docker kill'?",
      options: [
        "'docker stop' sends SIGTERM first and waits 10s for graceful shutdown before SIGKILL; 'docker kill' sends SIGKILL immediately",
        "'docker stop' deletes container data; 'docker kill' retains container volumes",
        "'docker kill' pauses container execution; 'docker stop' restarts it",
        "'docker stop' is only for Windows containers; 'docker kill' is for Linux"
      ],
      correctAnswer: "'docker stop' sends SIGTERM first and waits 10s for graceful shutdown before SIGKILL; 'docker kill' sends SIGKILL immediately",
      explanation: "docker stop allows processes to clean up sockets and transactions by issuing SIGTERM with a 10s grace timeout before forcing shutdown via SIGKILL.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_doc_15",
      question: "How does the 'overlay2' storage driver manage image layers in Docker?",
      options: [
        "Uses a Union File System combining multiple read-only lower directories with a single read-write upper container layer via Copy-on-Write (CoW)",
        "Compresses container files into zip archives on the host",
        "Stores image layers in cloud bucket object storage",
        "Creates a separate virtual hard disk drive file for every container"
      ],
      correctAnswer: "Uses a Union File System combining multiple read-only lower directories with a single read-write upper container layer via Copy-on-Write (CoW)",
      explanation: "overlay2 stacks read-only image layers under a writable container layer. When a container modifies an image file, it copies the file to the upper layer via Copy-on-Write.",
      difficulty: "hard",
      category: "technical",
    },
  ],

  // ==========================================
  // MONGODB (15 questions)
  // ==========================================
  mongodb: [
    {
      questionId: "prac_mongo_1",
      question: "In MongoDB, what data format is used internally for network transmission and disk storage of documents?",
      options: ["BSON (Binary JSON)", "Raw JSON strings", "Protocol Buffers", "XML"],
      correctAnswer: "BSON (Binary JSON)",
      explanation: "MongoDB stores documents as BSON, a binary serialization of JSON that adds data types like Date, ObjectId, and 64-bit integers.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_mongo_2",
      question: "What components make up MongoDB's default 12-byte ObjectId structure?",
      options: [
        "4-byte timestamp, 5-byte random value per process, 3-byte incrementing counter",
        "8-byte UUID and 4-byte host hash",
        "6-byte MAC address and 6-byte millisecond counter",
        "12-byte cryptographically secure random bytes"
      ],
      correctAnswer: "4-byte timestamp, 5-byte random value per process, 3-byte incrementing counter",
      explanation: "An ObjectId encodes a 4-byte UNIX epoch timestamp, a 5-byte random value unique to the machine and process, and a 3-byte incrementing counter.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_mongo_3",
      question: "In the MongoDB Aggregation Pipeline, what is the role of the $match stage?",
      options: [
        "Filters documents to allow only those matching specified conditions into the next pipeline stage",
        "Joins documents from another collection like a SQL JOIN",
        "Groups documents by a shared accumulator expression",
        "Sorts documents in ascending or descending order"
      ],
      correctAnswer: "Filters documents to allow only those matching specified conditions into the next pipeline stage",
      explanation: "$match filters incoming documents like a query predicate. Placing it early in the pipeline allows MongoDB to leverage indexes and reduce data volume.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_mongo_4",
      question: "What aggregation stage in MongoDB performs a left outer join to an unsharded collection in the same database?",
      options: ["$lookup", "$join", "$merge", "$unwind"],
      correctAnswer: "$lookup",
      explanation: "$lookup performs a left outer join to another collection in the same database, attaching matched documents as an array field on the parent document.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_mongo_5",
      question: "What index property should you use in MongoDB to automatically delete documents after a specified duration or timestamp?",
      options: ["TTL (Time To Live) index", "Sparse index", "Partial index", "Clustered index"],
      correctAnswer: "TTL (Time To Live) index",
      explanation: "TTL indexes (expireAfterSeconds) allow MongoDB to automatically purge expired documents (like sessions or logs) via a background thread.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_mongo_6",
      question: "What is a 'covered query' in MongoDB?",
      options: [
        "A query where all searched fields and projected return fields are fulfilled directly from an index without inspecting documents in RAM or disk",
        "A query protected by database role-based access control (RBAC)",
        "A query wrapped inside a multi-document ACID transaction",
        "A query that searches all replica set secondary nodes simultaneously"
      ],
      correctAnswer: "A query where all searched fields and projected return fields are fulfilled directly from an index without inspecting documents in RAM or disk",
      explanation: "A covered query is fulfilled entirely by index keys (with _id: 0 excluded if not in index), bypassing document retrieval for maximum query speed.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_mongo_7",
      question: "What does the $unwind aggregation pipeline stage do in MongoDB?",
      options: [
        "Deconstructs an array field from the input documents to output a document for each element in the array",
        "Rolls back an uncommitted multi-document transaction",
        "Reverses the sorting order of an aggregation result set",
        "Compresses nested subdocuments into top-level key-value pairs"
      ],
      correctAnswer: "Deconstructs an array field from the input documents to output a document for each element in the array",
      explanation: "$unwind splits an array field into individual documents, duplicating other document fields for each item in the array to enable grouping and filtering.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_mongo_8",
      question: "In MongoDB replication, what role does the Primary node serve?",
      options: [
        "The sole node in a replica set that receives all write operations by default",
        "A node that only stores index metadata",
        "A load balancer that distributes queries across secondary nodes",
        "A backup node that remains offline until disaster recovery"
      ],
      correctAnswer: "The sole node in a replica set that receives all write operations by default",
      explanation: "A replica set has exactly one primary node that accepts all write operations, recording changes to its oplog which are replicated asynchronously by secondaries.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_mongo_9",
      question: "What is horizontal scaling across multiple machines called in MongoDB?",
      options: ["Sharding", "Clustering", "Replication", "Mirroring"],
      correctAnswer: "Sharding",
      explanation: "Sharding distributes data sets across multiple shards using a shard key, enabling horizontal partitioning and scaling for large data volumes.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_mongo_10",
      question: "What is the purpose of the MongoDB 'write concern' option (e.g. w: 'majority')?",
      options: [
        "Specifies the level of acknowledgement requested from MongoDB that a write operation has succeeded before returning to the client",
        "Restricts write permissions to database administrators",
        "Validates document schemas against JSON Schema rules",
        "Enables encryption at rest for incoming write payloads"
      ],
      correctAnswer: "Specifies the level of acknowledgement requested from MongoDB that a write operation has succeeded before returning to the client",
      explanation: "Write concerns specify acknowledgement guarantees; w: 'majority' ensures a write has been committed to a majority of replica set nodes before acknowledging.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_mongo_11",
      question: "What type of MongoDB collection maintains a fixed maximum byte size and overwrites oldest documents automatically when full in FIFO order?",
      options: ["Capped collection", "Clustered collection", "Temporary collection", "System collection"],
      correctAnswer: "Capped collection",
      explanation: "Capped collections are fixed-size circular collections that maintain insertion order and automatically overwrite oldest entries when space is exhausted, ideal for logs.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_mongo_12",
      question: "What is the difference between an embedded document model and a reference model in MongoDB schema design?",
      options: [
        "Embedding nests related data directly within the parent document; Referencing stores related documents in separate collections linked by IDs",
        "Embedding is strictly for arrays; Referencing is strictly for primitive strings",
        "Referencing prevents duplicate keys; Embedding allows duplicate keys",
        "Embedding requires SQL schemas; Referencing is NoSQL"
      ],
      correctAnswer: "Embedding nests related data directly within the parent document; Referencing stores related documents in separate collections linked by IDs",
      explanation: "Embedding stores related data together for fast single-read retrieval (1:1 and 1:few), while referencing avoids data duplication and 16MB document size limits (1:many).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_mongo_13",
      question: "What is the maximum BSON document size limit enforced by MongoDB?",
      options: ["16 Megabytes", "4 Megabytes", "64 Megabytes", "128 Megabytes"],
      correctAnswer: "16 Megabytes",
      explanation: "MongoDB enforces a strict 16MB limit per BSON document to prevent excessive RAM utilization and ensure efficient network serialization. GridFS is used for larger files.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_mongo_14",
      question: "In a compound index on { status: 1, createdAt: -1 }, which query CANNOT take advantage of the index?",
      options: [
        "A query filtering only on { createdAt: -1 } without status",
        "A query filtering on { status: 'active', createdAt: { $gt: date } }",
        "A query filtering only on { status: 'pending' }",
        "A query sorting by { status: 1, createdAt: -1 }"
      ],
      correctAnswer: "A query filtering only on { createdAt: -1 } without status",
      explanation: "Compound indexes follow the 'Equality, Sort, Range' prefix rule. A query omitting the leading index field (status) cannot navigate the B-tree index from the root.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_mongo_15",
      question: "What Mongoose method returns a plain JavaScript object instead of a full Mongoose Document with change tracking overhead?",
      options: [".lean()", ".plain()", ".toObject()", ".exec()"],
      correctAnswer: ".lean()",
      explanation: "Appending .lean() skips Mongoose document instantiation and change tracking, returning raw JavaScript objects that are significantly faster for read queries.",
      difficulty: "easy",
      category: "technical",
    },
  ],
};

module.exports = {
  TECHNICAL_BANKS,
};
