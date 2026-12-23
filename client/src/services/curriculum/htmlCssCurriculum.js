/**
 * CareerForge AI — HTML & CSS Complete Course Curriculum
 *
 * Comprehensive HTML5 & Modern CSS curriculum from Beginner to Advanced.
 * 100% original content.
 */

export const HTML_CSS_COURSE = {
  "id": "html-css",
  "slug": "html-css",
  "aliases": [
    "html-css",
    "course-html-css",
    "web-foundations"
  ],
  "title": "HTML5 & Modern CSS Complete Course",
  "tagline": "Master semantic web architecture, modern responsive CSS, Box Model mechanics, Flexbox, and CSS Grid.",
  "skill": "HTML & CSS",
  "category": "WEB",
  "level": "Beginner \u2192 Advanced",
  "estimatedHours": 32,
  "description": "A complete frontend foundation curriculum taking you from semantic HTML5 tags and accessible form validation to modern CSS architecture, the Box Model, specificity calculations, responsive Flexbox, and two-dimensional CSS Grid layouts.",
  "overview": {
    "whatYouWillLearn": [
      "Semantic HTML5: header, nav, main, article, section, aside, footer, and ARIA landmarks",
      "Modern Web Forms: input types, accessibility labels, and native constraint validation",
      "CSS Box Model: content-box vs border-box, margins, collapsing margins, and padding",
      "CSS Specificity, Inheritance, and the Cascade calculation rules",
      "CSS Display modes and Positioning: static, relative, absolute, fixed, and sticky",
      "Modern Flexbox: main vs cross axis, justify-content, align-items, flex-grow, and gap",
      "Modern CSS Grid: two-dimensional systems, fr units, repeat, and auto-fit minmax",
      "Responsive Web Design: mobile-first media queries, fluid units, and breakpoints",
      "CSS Custom Properties (Variables), dark mode theming, and 60fps transitions",
      "Real-world capstone project: Fully Responsive Developer Portfolio Page"
    ],
    "prerequisites": "None. Perfect for absolute beginners starting web engineering.",
    "difficulty": "Beginner to Advanced",
    "estimatedWeeks": 5,
    "totalTopics": 12,
    "totalProjects": 2,
    "hasAssessment": true
  },
  "modules": [
    {
      "id": "html-mod-semantic",
      "number": 1,
      "level": "Beginner",
      "title": "HTML5 Foundations & Semantic Web",
      "description": "Document structures, doctypes, head metadata, semantic architecture, accessible web forms, and validation.",
      "lessons": [
        {
          "id": "html-doctype-structure",
          "title": "HTML5 Document Structure, Doctype & Head Metadata",
          "slug": "html-doctype-structure",
          "aliases": [
            "html-doctype-structure",
            "doctype",
            "head-metadata",
            "html-basics"
          ],
          "keywords": [
            "HTML5",
            "!DOCTYPE",
            "head",
            "meta",
            "viewport",
            "title",
            "charset",
            "DOM"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-semantic",
          "moduleTitle": "HTML5 Foundations & Semantic Web",
          "level": "Beginner",
          "order": 1,
          "duration": "14 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "None"
          ],
          "objectives": [
            "Understand what HTML5 is and how web browsers parse markup into the DOM tree",
            "Declare valid HTML5 documents using the modern `<!DOCTYPE html>` preamble",
            "Configure critical `<head>` metadata: UTF-8 character encoding, responsive viewport, and SEO title",
            "Understand the distinction between document metadata (`<head>`) and visible content (`<body>`)"
          ],
          "explanation": "HyperText Markup Language (HTML) is the standard markup language used to structure web content. Browsers parse HTML documents sequentially, constructing an in-memory tree representation of elements known as the Document Object Model (DOM). The `<!DOCTYPE html>` preamble instructs modern browsers to render in standard mode rather than legacy quirks mode. Inside `<head>`, metadata tags configure the page without rendering directly: `<meta charset=\"UTF-8\">` enables universal character encoding, while `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">` ensures responsive scaling on mobile screens.",
          "intuition": "Think of an HTML document like a human body. The `<!DOCTYPE html>` is the birth certificate identifying species. The `<head>` is the brain: holding thoughts, settings, and instructions not visible from the outside. The `<body>` is the physical torso and limbs: everything people can actually see and interact with.",
          "syntax": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>CareerForge Document</title>\n</head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>",
          "codeExample": {
            "title": "Production-Standard HTML5 Document Template",
            "code": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <!-- Universal character set supporting all languages and emojis -->\n  <meta charset=\"UTF-8\">\n  \n  <!-- Mobile viewport directive for responsive rendering -->\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  \n  <!-- Search engine optimization tags -->\n  <meta name=\"description\" content=\"CareerForge AI - High impact technical learning platform.\">\n  <title>CareerForge AI | Modern Web Engineering</title>\n  \n  <!-- Favicon link -->\n  <link rel=\"icon\" href=\"/favicon.ico\" type=\"image/x-icon\">\n</head>\n<body>\n  <header>\n    <h1>CareerForge AI Learning Hub</h1>\n    <p>Master modern full-stack web architecture from first principles.</p>\n  </header>\n</body>\n</html>",
            "explanation": "Demonstrates the essential HTML5 boilerplate required for search engines, mobile responsiveness, and clean rendering."
          },
          "output": "Browser Display Output:\nCareerForge AI Learning Hub (H1 Heading)\nMaster modern full-stack web architecture from first principles. (Paragraph)\n\nBrowser tab displays favicon and title: \"CareerForge AI | Modern Web Engineering\"",
          "howItWorks": [
            "Browser sends an HTTP GET request and downloads raw HTML bytes.",
            "The HTML parser reads characters and verifies the `<!DOCTYPE html>` declaration to enable standards compliance.",
            "Tags are converted into token streams, which instantiate DOM Element nodes.",
            "Nodes are arranged into a hierarchical Document Object Model (DOM) tree.",
            "The rendering engine combines the DOM with CSSOM to compute visual layouts and paint pixels."
          ],
          "practicalUse": "The mandatory baseline for all websites, web applications, landing pages, and single-page application entry points (e.g. `index.html` in Vite/React).",
          "commonMistakes": [
            "Omitting the viewport `<meta>` tag, causing mobile smartphones to render the website as a tiny, zoomed-out 980px desktop view.",
            "Placing visible content tags like `<h1>` or `<div>` inside the `<head>` section, violating HTML5 specifications and confusing web crawlers."
          ],
          "bestPractices": [
            "Always set the `lang` attribute on the `<html>` root (e.g. `<html lang=\"en\">`) to assist screen readers and search engines.",
            "Always include `<meta charset=\"UTF-8\">` as the very first element inside `<head>` to prevent character encoding vulnerabilities."
          ],
          "interviewTips": "Interviewers frequently ask: 'What does `<!DOCTYPE html>` actually do?' Answer: It is not an HTML tag; it is an instruction to the web browser that the document is written in modern HTML5, forcing the browser to render using modern W3C standards mode instead of legacy 'quirks mode'.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "HTML Document Structure",
          "codingTopic": "html",
          "quickCheck": [
            {
              "question": "What is the primary function of the '<!DOCTYPE html>' declaration at the beginning of an HTML file?",
              "options": [
                "It forces the browser to render the page in standard HTML5 mode rather than legacy quirks mode",
                "It imports the latest version of JavaScript from the CDN",
                "It creates the root database schema for the website",
                "It compresses the HTML file for faster network transfer"
              ],
              "answer": "It forces the browser to render the page in standard HTML5 mode rather than legacy quirks mode",
              "explanation": "<!DOCTYPE html> is the W3C standard mode directive ensuring modern standards-compliant layout and parsing."
            }
          ],
          "relatedTopics": [
            "Semantic HTML5 Elements & Web Accessibility",
            "HTML5 Forms, Accessible Inputs & Native Validation"
          ]
        },
        {
          "id": "html-semantic-elements",
          "title": "Semantic HTML5 Elements & Web Accessibility",
          "slug": "semantic-html",
          "aliases": [
            "a11y",
            "accessibility",
            "html-semantic-elements",
            "html-semantic-structure",
            "html5-semantics",
            "semantic-html",
            "semantic-structure"
          ],
          "keywords": [
            "semantic",
            "header",
            "nav",
            "main",
            "article",
            "section",
            "aside",
            "footer",
            "accessibility",
            "a11y",
            "screen reader"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-semantic",
          "moduleTitle": "HTML5 Foundations & Semantic Web",
          "level": "Beginner",
          "order": 2,
          "duration": "16 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "HTML5 Document Structure, Doctype & Head Metadata"
          ],
          "objectives": [
            "Differentiate between non-semantic elements (`<div>`, `<span>`) and semantic elements (`<main>`, `<article>`, `<nav>`)",
            "Understand how semantic tags generate accessibility landmarks for assistive screen readers",
            "Properly partition a webpage into `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, and `<footer>`",
            "Improve search engine visibility (SEO) through structured semantic hierarchy"
          ],
          "explanation": "A semantic element conveys its meaning and role both to the browser and to human developers, unlike generic container elements like `<div>` (generic division) and `<span>` (generic inline) which convey zero structural context. HTML5 introduced landmark semantic elements: `<header>` (page or section introductory banner), `<nav>` (primary navigation links), `<main>` (the unique, primary content of the document\u2014only one allowed per page!), `<article>` (independent, self-contained syndicatable content like a blog post or comment), `<section>` (thematic grouping of content, typically with a heading), `<aside>` (content tangentially related to the main content, like a sidebar), and `<footer>` (metadata, copyright, and closing links). Semantic tags automatically provide ARIA landmark roles, enabling visually impaired users with screen readers to navigate effortlessly.",
          "intuition": "Think of generic `<div>` soup like a newspaper where every headline, article, photograph, and legal disclaimer is printed in the exact same font and size. Semantic tags are the headlines, columns, and editorial bylines that allow readers and search engines to understand the hierarchy instantly.",
          "syntax": "<header>\n  <nav><!-- Navigation links --></nav>\n</header>\n<main>\n  <article>\n    <h2>Lesson Title</h2>\n    <section><!-- Section content --></section>\n  </article>\n  <aside><!-- Sidebar resources --></aside>\n</main>\n<footer><!-- Copyright & links --></footer>",
          "codeExample": {
            "title": "Accessible Semantic Webpage Layout",
            "code": "<!DOCTYPE html>\n<html lang=\"en\">\n<body>\n  <!-- Banner Landmark -->\n  <header class=\"site-header\">\n    <div class=\"logo\">CareerForge</div>\n    <nav aria-label=\"Primary Navigation\">\n      <ul>\n        <li><a href=\"/learning/python\">Python</a></li>\n        <li><a href=\"/learning/react\">React</a></li>\n        <li><a href=\"/learning/sql\">SQL</a></li>\n      </ul>\n    </nav>\n  </header>\n\n  <!-- Main Content Landmark (One per document) -->\n  <main id=\"content\">\n    <article class=\"tutorial-post\">\n      <header>\n        <h1>Understanding Semantic HTML5</h1>\n        <p><time datetime=\"2025-01-15\">January 15, 2025</time> by CareerForge Team</p>\n      </header>\n      \n      <section>\n        <h2>Why Semantics Matter</h2>\n        <p>Semantic tags improve accessibility, SEO indexing, and developer maintainability.</p>\n      </section>\n    </article>\n\n    <!-- Complementary Landmark -->\n    <aside aria-label=\"Related Topics\">\n      <h3>Recommended Next</h3>\n      <ul>\n        <li><a href=\"/learning/html-css/box-model\">CSS Box Model</a></li>\n      </ul>\n    </aside>\n  </main>\n\n  <!-- Contentinfo Landmark -->\n  <footer class=\"site-footer\">\n    <p>&copy; 2025 CareerForge AI. All rights reserved.</p>\n  </footer>\n</body>\n</html>",
            "explanation": "Uses standard HTML5 semantic elements with accessible landmarks, time tags, and navigational ARIA labels."
          },
          "output": "Accessible Outline Structure:\n[Banner]: Header -> Navigation (Python, React, SQL)\n[Main Content]: Article -> Heading: Understanding Semantic HTML5\n[Complementary]: Aside -> Recommended Next\n[Contentinfo]: Footer -> Copyright",
          "howItWorks": [
            "The browser parses semantic tags into the DOM.",
            "Semantic elements map directly to built-in Accessibility Tree roles (e.g. `<main>` maps to `role=\"main\"`, `<nav>` maps to `role=\"navigation\"`).",
            "Screen reader software (NVDA, JAWS, VoiceOver) reads aloud the landmarks, allowing users to jump directly to `<main>`.",
            "Search engine crawlers (Googlebot) weigh content inside `<main>` and `<article>` higher than headers or footers."
          ],
          "practicalUse": "Architecting accessible corporate websites, technical blogs, learning platforms, e-commerce storefronts, and government portals adhering to ADA / WCAG standards.",
          "commonMistakes": [
            "Falling into 'Div Soup' by nesting hundreds of meaningless `<div class=\"main-wrapper\"><div class=\"content-box\">...` without a single semantic tag.",
            "Having multiple `<main>` elements visible in a single document: HTML5 specifies that a document must have exactly one visible `<main>` tag."
          ],
          "bestPractices": [
            "Always use `<button>` for clickable actions that trigger script logic, and `<a>` for navigation to URLs.",
            "Use `<section>` only when the block has a distinct thematic heading (`<h2>` - `<h6>`); use `<div>` if the element exists purely for CSS layout styling."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the difference between `<section>` and `<article>`?' Memorize: An `<article>` is self-contained and could be syndicated or read in an RSS feed on another website by itself (e.g. blog post, product card). A `<section>` is a thematic chapter of a larger piece and typically shares context with the rest of the document.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Semantic HTML",
          "codingTopic": "html",
          "quickCheck": [
            {
              "question": "What is the primary difference between an <article> and a <section> element in HTML5?",
              "options": [
                "An <article> is self-contained and could be distributed independently, while a <section> is a thematic sub-grouping of content",
                "An <article> is only for newspaper websites, while a <section> is for mobile apps",
                "<section> automatically applies red border styling",
                "An <article> cannot contain headings"
              ],
              "answer": "An <article> is self-contained and could be distributed independently, while a <section> is a thematic sub-grouping of content",
              "explanation": "W3C defines <article> as independent, self-contained content; <section> represents a generic thematic grouping with a heading."
            }
          ],
          "relatedTopics": [
            "HTML5 Document Structure, Doctype & Head Metadata",
            "HTML5 Forms, Accessible Inputs & Native Validation"
          ]
        },
        {
          "id": "html-forms-validation",
          "title": "HTML5 Forms, Accessible Inputs & Native Validation",
          "slug": "html-forms-validation",
          "aliases": [
            "html-forms-validation",
            "forms",
            "inputs",
            "validation",
            "form-accessibility"
          ],
          "keywords": [
            "form",
            "input",
            "label",
            "button",
            "required",
            "pattern",
            "type",
            "validation",
            "accessible forms"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-semantic",
          "moduleTitle": "HTML5 Foundations & Semantic Web",
          "level": "Beginner",
          "order": 3,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "Semantic HTML5 Elements & Web Accessibility"
          ],
          "objectives": [
            "Structure interactive forms using `<form>`, `<input>`, `<textarea>`, `<select>`, and `<button>`",
            "Connect inputs to `<label>` elements via matching `for` and `id` attributes for accessibility",
            "Select modern HTML5 input types: email, number, date, tel, url, and password",
            "Enforce native client-side validation using attributes: `required`, `minlength`, `maxlength`, `min`, `max`, and regex `pattern`"
          ],
          "explanation": "Web forms are the primary mechanism for collecting user input. A `<form>` element groups input fields and defines submission parameters: `action` (target endpoint URL) and `method` (HTTP GET or POST). Every input field MUST be paired with a `<label>` element using the matching `for` and `id` attributes, which ensures screen readers announce the label and allows users to click the text to focus the input. HTML5 introduced specialized input types (`email`, `number`, `tel`, `date`) which automatically activate mobile-optimized virtual keyboards (e.g. numeric keypad for `number`). Furthermore, HTML5 provides declarative client-side validation using attributes like `required` and `pattern`, validating inputs natively before submission without requiring JavaScript.",
          "intuition": "Think of an HTML form like a printed medical intake clipboard. The `<form>` is the clipboard. Each `<label>` is the printed instruction ('First Name:'), and each `<input>` is the blank box you write in. If the label isn't glued next to the box, a visually impaired patient wouldn't know what information to fill in.",
          "syntax": "<form action=\"/api/register\" method=\"POST\">\n  <label for=\"user-email\">Email Address:</label>\n  <input type=\"email\" id=\"user-email\" name=\"email\" required>\n  <button type=\"submit\">Submit</button>\n</form>",
          "codeExample": {
            "title": "Accessible User Registration Form with Native HTML5 Validation",
            "code": "<form action=\"/api/register\" method=\"POST\" class=\"registration-form\">\n  <h2>Create Your Account</h2>\n  \n  <!-- Accessible text input with label binding -->\n  <div class=\"form-group\">\n    <label for=\"full-name\">Full Name <span aria-hidden=\"true\">*</span></label>\n    <input \n      type=\"text\" \n      id=\"full-name\" \n      name=\"fullName\" \n      required \n      minlength=\"2\" \n      maxlength=\"50\"\n      autocomplete=\"name\"\n      placeholder=\"e.g. Alex Chen\"\n    >\n  </div>\n\n  <!-- Mobile-optimized email input with native validation -->\n  <div class=\"form-group\">\n    <label for=\"email-addr\">Email Address <span aria-hidden=\"true\">*</span></label>\n    <input \n      type=\"email\" \n      id=\"email-addr\" \n      name=\"email\" \n      required \n      autocomplete=\"email\"\n      placeholder=\"alex@company.com\"\n    >\n  </div>\n\n  <!-- Password input with minimum security constraint -->\n  <div class=\"form-group\">\n    <label for=\"pass-key\">Password (min 8 characters) <span aria-hidden=\"true\">*</span></label>\n    <input \n      type=\"password\" \n      id=\"pass-key\" \n      name=\"password\" \n      required \n      minlength=\"8\"\n      autocomplete=\"new-password\"\n    >\n  </div>\n\n  <button type=\"submit\" class=\"btn-submit\">Register Account</button>\n</form>",
            "explanation": "Illustrates matching for/id label bindings, HTML5 email validation, minlength constraints, and autocomplete attributes for browser autofill."
          },
          "output": "Interactive Form Behavior:\n- Clicking label \"Email Address\" immediately focuses cursor in the email input box.\n- Submitting empty form: Browser halts submission and shows native tooltip: \"Please fill out this field.\"\n- Typing \"invalid-email\" in email input: Browser halts and displays: \"Please include an '@' in the email address.\"",
          "howItWorks": [
            "Browser binds the `<label>` to the `<input>` via the matching `id`.",
            "Clicking the label dispatches an internal synthetic focus event to the input.",
            "When the user clicks `<button type=\"submit\">`, the browser checks all validation constraints (`validity.valid`).",
            "If any constraint fails, the browser cancels submission, fires an `invalid` event, and displays a localized validation tooltip.",
            "If all pass, form data is serialized into `application/x-www-form-urlencoded` or JSON and transmitted."
          ],
          "practicalUse": "User authentication, checkout forms, survey questionnaires, profile editors, and search query inputs.",
          "commonMistakes": [
            "Using `placeholder` instead of a real `<label>`. Placeholders disappear as soon as the user starts typing, creating severe accessibility barriers for users with cognitive or visual impairments.",
            "Forgetting `name` attributes on inputs: without a `name` attribute, an input's value is completely omitted when submitting the form!"
          ],
          "bestPractices": [
            "Always pair every input with an explicit `<label for=\"inputId\">`.",
            "Always provide appropriate `autocomplete` attributes (e.g. `autocomplete=\"email\"`, `autocomplete=\"current-password\"`) so users can use password managers and autofill."
          ],
          "interviewTips": "Interviewers frequently ask: 'Why is client-side validation not sufficient for web security?' Always emphasize: Client-side validation improves user experience, but can be trivially bypassed (e.g. via cURL or Postman). Server-side validation is strictly mandatory for security and data integrity!",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "HTML Forms",
          "codingTopic": "html",
          "quickCheck": [
            {
              "question": "How do you correctly connect a <label> element to an <input> field for web accessibility?",
              "options": [
                "Set the label's 'for' attribute to match the input's 'id' attribute",
                "Give the label and input the exact same class name",
                "Place the label inside the head section",
                "Use the aria-link attribute"
              ],
              "answer": "Set the label's 'for' attribute to match the input's 'id' attribute",
              "explanation": "The 'for' attribute on a label must match the unique 'id' of the input, connecting them programmatically for assistive technology."
            }
          ],
          "relatedTopics": [
            "Semantic HTML5 Elements & Web Accessibility",
            "CSS Syntax, Selectors, Specificity & The Cascade"
          ]
        }
      ]
    },
    {
      "id": "html-mod-css-basics",
      "number": 2,
      "level": "Beginner",
      "title": "CSS Foundations & The Box Model",
      "description": "CSS rules, specificity hierarchy, inheritance, the cascade, Box Model calculations, display modes, and positioning schemes.",
      "lessons": [
        {
          "id": "css-syntax-selectors",
          "title": "CSS Syntax, Selectors, Specificity & The Cascade",
          "slug": "css-syntax-selectors",
          "aliases": [
            "css-syntax-selectors",
            "css-selectors",
            "specificity",
            "cascade",
            "inheritance"
          ],
          "keywords": [
            "CSS",
            "selectors",
            "specificity",
            "cascade",
            "inheritance",
            "combinators",
            "!important"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-css-basics",
          "moduleTitle": "CSS Foundations & The Box Model",
          "level": "Beginner",
          "order": 1,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "HTML5 Forms, Accessible Inputs & Native Validation"
          ],
          "objectives": [
            "Master CSS rule syntax: Selector, Property, and Value declarations",
            "Apply element, class (`.class`), ID (`#id`), attribute, and pseudo-class selectors",
            "Understand how the Cascade and Inheritance resolve competing styles",
            "Calculate CSS Specificity scores: `(Inline, ID, Class, Element)`",
            "Understand why `!important` should be avoided in production codebases"
          ],
          "explanation": "Cascading Style Sheets (CSS) describe how HTML elements should be visually rendered. A CSS rule consists of a Selector (targeting DOM nodes) and a Declaration Block of `property: value;` pairs. When multiple rules target the same element with conflicting properties, the browser resolves the conflict using The Cascade, which evaluates: 1) Origin & Importance (`!important`), 2) Specificity score, and 3) Source Order (later rules override earlier rules). Specificity is calculated as a 4-part vector `(a, b, c, d)`: Inline styles = (1,0,0,0), IDs = (0,1,0,0), Classes/Attributes/Pseudo-classes = (0,0,1,0), and Elements/Pseudo-elements = (0,0,0,1).",
          "intuition": "Think of CSS Specificity like a sporting tournament. An ID selector is an Olympic gold medal; a class selector is a state medal; a tag selector is a participation ribbon. No matter how many participation ribbons you collect (e.g. 10 tag selectors), a single Olympic medal (1 ID selector) will always win the match!",
          "syntax": "/* Selector { Property: Value; } */\n.card:hover > h3 {\n  color: #4f46e5;\n  font-size: 1.25rem;\n}",
          "codeExample": {
            "title": "Demonstrating Selectors, Specificity and the Cascade",
            "code": "/* 1. Element Selector: Specificity (0, 0, 0, 1) */\np {\n  color: #64748b;\n  font-size: 16px;\n}\n\n/* 2. Class Selector: Specificity (0, 0, 1, 0) - Overrides element rule */\n.announcement {\n  color: #0f172a;\n  font-weight: 600;\n}\n\n/* 3. Compound Class & Pseudo-class: Specificity (0, 0, 2, 0) */\n.announcement.featured {\n  color: #4f46e5;\n  background-color: #eef2ff;\n  padding: 8px 12px;\n  border-radius: 6px;\n}\n\n/* 4. ID Selector: Specificity (0, 1, 0, 0) - Outranks all classes above */\n#urgent-notice {\n  color: #dc2626;\n  border-left: 4px solid #dc2626;\n}",
            "explanation": "Demonstrates specificity hierarchy where ID (#urgent-notice) outranks class combinations, which outrank element selectors."
          },
          "output": "HTML Rendering Output:\n<p id=\"urgent-notice\" class=\"announcement featured\">System Maintenance at Midnight</p>\n\nVisual Result:\nText Color: #dc2626 (Red - applied from ID selector #urgent-notice)\nPadding & Background: #eef2ff (Inherited from .announcement.featured because ID didn't conflict on those properties)",
          "howItWorks": [
            "Browser parses CSS stylesheets into the CSS Object Model (CSSOM).",
            "For every DOM element, the engine matches all qualifying selectors.",
            "If property conflicts exist, the engine compares specificity vectors from left to right.",
            "If specificity is identical, the rule that appears latest in source order wins.",
            "Certain properties (e.g. `color`, `font-family`) automatically inherit down to child nodes unless overridden."
          ],
          "practicalUse": "Designing cohesive UI themes, styling design systems, building hover/active interaction states, and writing scalable CSS architectures (BEM).",
          "commonMistakes": [
            "Overusing `!important` to fix styling bugs. `!important` breaks the cascade, making future overrides virtually impossible and leading to specificity wars.",
            "Over-specifying selectors (e.g. `div.container ul.nav li.item a.link`), which bloats bundle size and prevents clean component reusability."
          ],
          "bestPractices": [
            "Use Class selectors (`.btn-primary`) as the primary styling mechanism; avoid ID selectors in CSS because their high specificity harms reusability.",
            "Adopt a naming convention like BEM (Block-Element-Modifier: `.card`, `.card__title`, `.card--featured`) to keep specificity low and flat."
          ],
          "interviewTips": "Interviewers love asking candidates to calculate specificity: Compare `#nav ul li.active a` (1 ID, 1 class, 3 elements = 0,1,1,3) versus `body div.wrapper .sidebar .menu a` (0 IDs, 3 classes, 3 elements = 0,0,3,3). The first selector wins easily because it has an ID!",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Selectors & Specificity",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "Which CSS selector has the highest specificity score and will override the others?",
              "options": [
                "#user-profile (ID selector: 0,1,0,0)",
                ".card.featured.active (Three class selectors: 0,0,3,0)",
                "body main article section p (Five element selectors: 0,0,0,5)",
                "p::after (Element + pseudo-element: 0,0,0,2)"
              ],
              "answer": "#user-profile (ID selector: 0,1,0,0)",
              "explanation": "A single ID selector (0,1,0,0) has higher specificity than any number of class or element selectors."
            }
          ],
          "relatedTopics": [
            "HTML5 Forms, Accessible Inputs & Native Validation",
            "CSS Box Model: Margin, Border, Padding & box-sizing"
          ]
        },
        {
          "id": "css-box-model",
          "title": "CSS Box Model: Margin, Border, Padding & box-sizing",
          "slug": "css-box-model",
          "aliases": [
            "css-box-model",
            "box-model",
            "box-sizing",
            "padding",
            "margin"
          ],
          "keywords": [
            "box model",
            "content",
            "padding",
            "border",
            "margin",
            "box-sizing",
            "border-box",
            "content-box",
            "margin collapse"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-css-basics",
          "moduleTitle": "CSS Foundations & The Box Model",
          "level": "Beginner",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "CSS Syntax, Selectors, Specificity & The Cascade"
          ],
          "objectives": [
            "Understand every HTML element as a rectangular box composed of Content, Padding, Border, and Margin",
            "Contrast `box-sizing: content-box` (legacy default) with `box-sizing: border-box` (modern standard)",
            "Calculate total element width and height under both box-sizing models",
            "Understand Vertical Margin Collapsing and how to prevent it"
          ],
          "explanation": "In CSS, every single element in the DOM is rendered as a rectangular box. The CSS Box Model defines the layers of this box, from inside out: 1) Content (text, images), 2) Padding (transparent breathing room inside the border), 3) Border (visible boundary stroke), and 4) Margin (transparent spacing outside the border, separating adjacent elements). In the legacy default `content-box`, setting `width: 200px; padding: 20px; border: 5px;` results in a total element width of 250px (width + padding*2 + border*2)! In the modern standard `box-sizing: border-box`, the specified width INCLUDES padding and border, keeping the total box width at exactly 200px.",
          "intuition": "Think of framing a picture. Content is the photo itself. Padding is the white matte board around the photo. Border is the wooden frame. Margin is the empty wall space between this framed picture and the next picture on the wall.",
          "syntax": "/* Universal box-sizing reset (industry standard) */\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\n.card {\n  width: 300px;\n  padding: 24px;\n  border: 1px solid #e2e8f0;\n  margin: 16px auto;\n}",
          "codeExample": {
            "title": "Comparing content-box vs border-box Layout Calculations",
            "code": "/* Legacy Box Model */\n.legacy-box {\n  box-sizing: content-box;\n  width: 200px;\n  padding: 20px;\n  border: 4px solid #3b82f6;\n  margin: 10px;\n  /* Total Rendered Width = 200 + (20 * 2) + (4 * 2) = 248px! */\n}\n\n/* Modern Standard Box Model */\n.modern-box {\n  box-sizing: border-box;\n  width: 200px;\n  padding: 20px;\n  border: 4px solid #10b981;\n  margin: 10px;\n  /* Total Rendered Width = Exactly 200px (content shrinks to 152px) */\n}",
            "explanation": "Illustrates how border-box keeps overall element dimensions predictable and prevents layout breaking."
          },
          "output": "Calculated Browser Metrics:\n- .legacy-box total width: 248px (breaks 200px container columns!)\n- .modern-box total width: 200px (fits perfectly inside 200px container column)",
          "howItWorks": [
            "Browser computes physical layout dimensions before painting.",
            "In `content-box`, width specifies content area only; padding and borders push the element outward.",
            "In `border-box`, width defines the outer border edge; padding and borders compress content inward.",
            "Vertical margins between adjacent block elements collapse: if element A has `margin-bottom: 30px` and element B has `margin-top: 20px`, the distance between them is 30px (the larger of the two), NOT 50px!"
          ],
          "practicalUse": "Grid column calculations, card padding, button sizing, responsive container layouts, and preventing horizontal page scrollbars.",
          "commonMistakes": [
            "Omitting the `* { box-sizing: border-box; }` reset, leading to columns that unexpectedly drop to the next line when padding is added.",
            "Expecting horizontal margins to collapse: ONLY adjacent vertical margins collapse; horizontal margins are always additive!"
          ],
          "bestPractices": [
            "Always include `*, *::before, *::after { box-sizing: border-box; }` at the very top of your global CSS stylesheet.",
            "Use CSS Flexbox or Grid `gap` instead of complicated margins to space items cleanly without dealing with margin collapse."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is Margin Collapsing?' Explain that when two vertical margins meet in standard document flow, they collapse into a single margin equal to the maximum of the two margins.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Box Model",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "If an element has 'width: 200px; padding: 20px; border: 5px solid black; box-sizing: border-box;', what is its total rendered width in the browser?",
              "options": [
                "200px",
                "250px",
                "240px",
                "150px"
              ],
              "answer": "200px",
              "explanation": "Under 'box-sizing: border-box', the declared width encompasses padding and border, ensuring the outer box width remains exactly 200px."
            }
          ],
          "relatedTopics": [
            "CSS Syntax, Selectors, Specificity & The Cascade",
            "CSS Display & Positioning: Static, Relative, Absolute, Fixed & Sticky"
          ]
        },
        {
          "id": "css-display-positioning",
          "title": "CSS Display & Positioning: Static, Relative, Absolute, Fixed & Sticky",
          "slug": "css-display-positioning",
          "aliases": [
            "css-display-positioning",
            "css-positioning",
            "display",
            "relative",
            "absolute",
            "fixed",
            "sticky"
          ],
          "keywords": [
            "display",
            "block",
            "inline",
            "inline-block",
            "none",
            "position",
            "static",
            "relative",
            "absolute",
            "fixed",
            "sticky",
            "z-index"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-css-basics",
          "moduleTitle": "CSS Foundations & The Box Model",
          "level": "Beginner",
          "order": 3,
          "duration": "20 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "CSS Box Model: Margin, Border, Padding & box-sizing"
          ],
          "objectives": [
            "Master CSS display modes: `block`, `inline`, `inline-block`, and `none`",
            "Understand normal document flow and CSS Positioning schemes",
            "Contrast `static` (default), `relative`, `absolute`, `fixed`, and `sticky`",
            "Anchor absolutely positioned elements using a `position: relative` parent container",
            "Manage stacking order and 3D layering using `z-index` and Stacking Contexts"
          ],
          "explanation": "The `display` property dictates an element's rendering behavior in relation to surrounding elements: `block` elements (e.g. `<div>`, `<p>`) take up full available width and start on a new line; `inline` elements (`<span>`, `<a>`) flow within text without respecting top/bottom margin or width/height; `inline-block` flows inline while respecting width, height, and padding; and `none` removes the element from layout entirely. The `position` property defines how an element is placed: `static` (normal document flow), `relative` (positioned relative to its normal position without disturbing surroundings), `absolute` (removed from flow and positioned relative to the nearest positioned ancestor), `fixed` (anchored relative to the browser viewport, staying in place during scroll), and `sticky` (behaves like relative until a scroll threshold, then sticks like fixed).",
          "intuition": "Think of normal flow like typing in Microsoft Word: letters flow side-by-side (`inline`), and paragraphs start on a new line (`block`). `Absolute` positioning is like inserting a floating text box that you can drag anywhere on top of the document. `Fixed` is like taping a sticky note directly onto your computer monitor: as you scroll the document, the note stays in the exact same spot on the screen.",
          "syntax": "/* Anchored Badge Pattern */\n.card-container {\n  position: relative; /* Anchor for absolute children */\n}\n\n.badge {\n  position: absolute;\n  top: -8px;\n  right: -8px;\n  z-index: 10;\n}",
          "codeExample": {
            "title": "Sticky Header and Absolutely Positioned Notification Badge",
            "code": "/* 1. Sticky Navigation Bar: sticks to top during scroll */\n.sticky-navbar {\n  position: sticky;\n  top: 0;\n  z-index: 100;\n  background: rgba(255, 255, 255, 0.9);\n  backdrop-filter: blur(8px);\n  border-bottom: 1px solid #e2e8f0;\n  padding: 12px 24px;\n}\n\n/* 2. Relative Parent Container */\n.notification-bell {\n  position: relative;\n  display: inline-block;\n  cursor: pointer;\n}\n\n/* 3. Absolute Badge anchored to the bell's top-right corner */\n.unread-badge {\n  position: absolute;\n  top: -6px;\n  right: -6px;\n  background-color: #ef4444;\n  color: white;\n  font-size: 10px;\n  font-weight: bold;\n  border-radius: 9999px;\n  padding: 2px 6px;\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);\n}",
            "explanation": "Illustrates position: sticky for modern navigation bars, and position: relative + absolute for anchoring overlapping badges."
          },
          "output": "Visual Layout:\n- Navbar remains pinned at top: 0 as the user scrolls down the page.\n- Bell icon displays small red \"3\" badge securely anchored to its top-right corner.",
          "howItWorks": [
            "`position: absolute` removes the element completely from document flow (sibling elements behave as if it does not exist).",
            "The browser traverses up the ancestor tree to find the nearest ancestor with a `position` other than `static`.",
            "If found, `top`, `right`, `bottom`, `left` coordinates are calculated relative to that ancestor's padding box.",
            "If no positioned ancestor exists, it positions relative to the Initial Containing Block (the viewport).",
            "`z-index` specifies layer priority along the Z-axis within the current Stacking Context."
          ],
          "practicalUse": "Sticky headers, floating action buttons (FABs), notification counter badges, modal backdrop overlays, and dropdown menus.",
          "commonMistakes": [
            "Forgetting `position: relative` on the parent container when using `position: absolute` on a child, causing the child to fly off and position against the entire browser window.",
            "Assuming `z-index: 999999` will always appear on top. `z-index` only works on positioned elements (`relative`, `absolute`, `fixed`, `sticky`), and cannot escape a parent Stacking Context with a lower z-index."
          ],
          "bestPractices": [
            "Always set `position: relative` on parent cards when placing absolute badges or tooltips inside.",
            "Use `position: sticky` instead of legacy JavaScript scroll listeners to achieve smooth 60fps sticky headers."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is the reference point for `position: absolute`?' Answer: It is positioned relative to its closest ancestor element that has a `position` value other than `static`. If no such ancestor exists, it is positioned relative to the initial containing block (the viewport).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Positioning",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "What is an absolutely positioned element (position: absolute) positioned relative to?",
              "options": [
                "Its closest ancestor element with a position other than 'static'",
                "Always the body element",
                "Its immediate sibling element",
                "The center of the computer screen"
              ],
              "answer": "Its closest ancestor element with a position other than 'static'",
              "explanation": "An absolutely positioned element searches up the DOM tree for the nearest ancestor with position relative, absolute, fixed, or sticky."
            }
          ],
          "relatedTopics": [
            "CSS Box Model: Margin, Border, Padding & box-sizing",
            "CSS Flexbox: One-Dimensional Fluid Layouts"
          ]
        }
      ]
    },
    {
      "id": "html-mod-modern-layouts",
      "number": 3,
      "level": "Intermediate",
      "title": "Modern Responsive Layouts: Flexbox & Grid",
      "description": "One-dimensional Flexbox, two-dimensional CSS Grid, media queries, mobile-first design, and portfolio capstone.",
      "lessons": [
        {
          "id": "css-flexbox-layout",
          "title": "CSS Flexbox: One-Dimensional Fluid Layouts",
          "slug": "css-flexbox-layout",
          "aliases": [
            "css-flexbox-layout",
            "flexbox",
            "flex",
            "justify-content",
            "align-items"
          ],
          "keywords": [
            "Flexbox",
            "display: flex",
            "main axis",
            "cross axis",
            "justify-content",
            "align-items",
            "flex-grow",
            "gap"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-layouts",
          "moduleTitle": "Modern Responsive Layouts: Flexbox & Grid",
          "level": "Intermediate",
          "order": 1,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "CSS Display & Positioning: Static, Relative, Absolute, Fixed & Sticky"
          ],
          "objectives": [
            "Understand Flexbox as a 1-dimensional layout model (Row or Column)",
            "Distinguish Main Axis (`justify-content`) from Cross Axis (`align-items`)",
            "Center elements horizontally and vertically in 2 lines of CSS",
            "Control item flexibility using `flex-grow`, `flex-shrink`, and `flex-basis`",
            "Space items cleanly using the modern `gap` property"
          ],
          "explanation": "Flexible Box Layout (Flexbox) is a 1-dimensional CSS layout model designed to distribute space and align items along a single axis (either horizontally as a row or vertically as a column). Setting `display: flex` transforms an element into a Flex Container, turning its direct children into Flex Items. The layout is governed by two axes: the Main Axis (controlled by `flex-direction`, aligned via `justify-content`) and the perpendicular Cross Axis (aligned via `align-items`). Items can grow to fill extra space (`flex-grow: 1`), shrink when space is restricted (`flex-shrink: 1`), or wrap onto multiple lines (`flex-wrap: wrap`).",
          "intuition": "Think of a row of passengers on a subway bench. If you tell them to space out evenly (`justify-content: space-between`), they slide apart until they fill the bench. If you want everyone centered vertically (`align-items: center`), tall and short passengers align along their midsections.",
          "syntax": "/* Perfect centering template */\n.parent {\n  display: flex;\n  justify-content: center; /* Main axis center */\n  align-items: center;     /* Cross axis center */\n  gap: 16px;\n}",
          "codeExample": {
            "title": "Responsive Navigation Bar and Card Row using Flexbox",
            "code": "/* 1. Header with Space-Between Distribution */\n.navbar {\n  display: flex;\n  justify-content: space-between; /* Logo on left, links on right */\n  align-items: center;            /* Vertically aligned */\n  padding: 1rem 2rem;\n  background-color: #ffffff;\n  border-bottom: 1px solid #e2e8f0;\n}\n\n.nav-links {\n  display: flex;\n  gap: 1.5rem;                   /* Modern spacing between links */\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n\n/* 2. Fluid Card Row with Flex-Grow */\n.card-row {\n  display: flex;\n  flex-wrap: wrap;               /* Wrap to next row on mobile screens */\n  gap: 1rem;\n}\n\n.card {\n  flex: 1 1 250px;              /* grow: 1, shrink: 1, basis: 250px */\n  padding: 1.5rem;\n  background: #f8fafc;\n  border-radius: 0.5rem;\n}",
            "explanation": "Demonstrates space-between navigation, modern gap property, and flex-wrap with flex shorthand (1 1 250px)."
          },
          "output": "Desktop View (> 800px):\nLogo [---------------------- space ----------------------] Home About Contact\nCard 1 (33%) | Card 2 (33%) | Card 3 (33%)\n\nMobile View (< 500px):\nCards automatically wrap into single full-width vertical stack without breaking layout.",
          "howItWorks": [
            "`display: flex` establishes a new flex formatting context.",
            "`flex-direction: row` (default) sets the horizontal direction as the Main Axis.",
            "`justify-content` distributes leftover space along the Main Axis (`flex-start`, `center`, `flex-end`, `space-between`, `space-around`).",
            "`align-items` aligns items along the Cross Axis (`stretch`, `center`, `flex-start`, `flex-end`).",
            "`flex: 1 1 250px` instructs items to start at 250px basis, shrink if screen is narrow, or grow equally to consume empty space."
          ],
          "practicalUse": "Navigation headers, button groups, modal action bars, centering hero content, and mobile card stacks.",
          "commonMistakes": [
            "Using legacy `float: left` or manual margin hacks for horizontal layouts when Flexbox solves it in 1 line.",
            "Confusing `justify-content` and `align-items` when `flex-direction: column` is set! (When direction is column, Main Axis becomes vertical and Cross Axis becomes horizontal!)."
          ],
          "bestPractices": [
            "Always use `gap` instead of margin on children for clean, margin-free spacing between flex items.",
            "Use the `flex` shorthand (`flex: 1` or `flex: 1 1 auto`) rather than declaring `flex-grow`, `flex-shrink`, and `flex-basis` separately."
          ],
          "interviewTips": "A staple interview question: 'How do you center a div vertically and horizontally in CSS?' The modern answer: Put `display: flex; justify-content: center; align-items: center;` on the parent container (or `display: grid; place-items: center;`).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Flexbox",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "When flex-direction is set to 'column', which property controls the HORIZONTAL alignment of items?",
              "options": [
                "align-items",
                "justify-content",
                "flex-direction",
                "float"
              ],
              "answer": "align-items",
              "explanation": "In column mode, the vertical direction is the Main Axis (justify-content) and the horizontal direction becomes the Cross Axis (align-items)."
            }
          ],
          "relatedTopics": [
            "CSS Display & Positioning: Static, Relative, Absolute, Fixed & Sticky",
            "CSS Grid: Two-Dimensional Grid Systems"
          ]
        },
        {
          "id": "css-grid-layout",
          "title": "CSS Grid: Two-Dimensional Grid Systems",
          "slug": "css-grid-layout",
          "aliases": [
            "css-grid-layout",
            "css-grid",
            "grid",
            "grid-template-columns",
            "fr-units"
          ],
          "keywords": [
            "CSS Grid",
            "display: grid",
            "grid-template-columns",
            "fr unit",
            "repeat",
            "minmax",
            "grid-area",
            "gap"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-layouts",
          "moduleTitle": "Modern Responsive Layouts: Flexbox & Grid",
          "level": "Intermediate",
          "order": 2,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "CSS Flexbox: One-Dimensional Fluid Layouts"
          ],
          "objectives": [
            "Understand CSS Grid as a 2-dimensional layout system managing Rows AND Columns simultaneously",
            "Master the flexible fractional unit (`fr`) for fluid space distribution",
            "Build responsive grids without media queries using `repeat(auto-fit, minmax(250px, 1fr))`",
            "Position items across grid tracks using `grid-column` and `grid-row` spans"
          ],
          "explanation": "While Flexbox is 1-dimensional (handling either a row OR a column), CSS Grid is a 2-dimensional layout system that handles both rows and columns at the exact same time. Setting `display: grid` creates a grid container. Columns are defined using `grid-template-columns` and rows using `grid-template-rows`. The modern fractional unit (`fr`) allocates shares of available free space (e.g. `1fr 2fr` gives 1/3 to the first column and 2/3 to the second). Combining `repeat()`, `auto-fit`, and `minmax()` creates the 'holy grail' of responsive design: a grid that automatically reconfigures from 4 columns to 3, 2, and 1 as the screen narrows\u2014without writing a single media query!",
          "intuition": "Think of Flexbox like beads on a necklace (1 line of items). Think of CSS Grid like an architect's graph paper (a full 2D matrix of intersecting rows and columns where you place rooms).",
          "syntax": "/* Auto-responsive card grid without media queries */\n.grid-container {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));\n  gap: 20px;\n}",
          "codeExample": {
            "title": "Two-Dimensional Dashboard Layout and Auto-Responsive Grid",
            "code": "/* 1. Full Dashboard Layout using Grid Template Areas */\n.dashboard-layout {\n  display: grid;\n  grid-template-columns: 240px 1fr;\n  grid-template-rows: 60px 1fr 40px;\n  grid-template-areas:\n    \"sidebar header\"\n    \"sidebar main\"\n    \"sidebar footer\";\n  min-height: 100vh;\n}\n\n.header  { grid-area: header; background: #fff; }\n.sidebar { grid-area: sidebar; background: #0f172a; color: white; }\n.main    { grid-area: main; padding: 2rem; }\n.footer  { grid-area: footer; }\n\n/* 2. Responsive 12-Column Product Grid */\n.product-grid {\n  display: grid;\n  /* Automatically fits as many 280px cards as possible, filling extra space with 1fr */\n  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));\n  gap: 1.5rem;\n}",
            "explanation": "Illustrates 2D dashboard template areas with fixed sidebar, and auto-fit minmax responsive card grid."
          },
          "output": "Grid Architecture:\n- Sidebar (240px) spans full height from header down to footer.\n- Header and Main occupy remaining 1fr horizontal space.\n- Product Grid dynamically reflows:\n  Screen 1200px -> 4 columns\n  Screen 900px  -> 3 columns\n  Screen 600px  -> 2 columns\n  Screen 375px  -> 1 column",
          "howItWorks": [
            "`grid-template-columns` defines explicit column track sizes.",
            "`1fr` represents 1 fraction of remaining free space after fixed pixel values are subtracted.",
            "`repeat(auto-fit, minmax(280px, 1fr))` creates as many 280px columns as fit in the container.",
            "If the container shrinks so that 280px cannot fit, the rightmost column wraps to a new row and remaining columns expand equally via `1fr`.",
            "`gap: 1.5rem` creates gutters between cells without touching container edges."
          ],
          "practicalUse": "Application dashboard shells, responsive image galleries, magazine editorial spreads, and e-commerce product catalogs.",
          "commonMistakes": [
            "Using CSS Grid when a 1-dimensional Flexbox is simpler (e.g. for a horizontal list of 3 buttons in a modal).",
            "Confusing `auto-fill` (preserves empty ghost column tracks) with `auto-fit` (collapses empty tracks so active cards stretch to fill width)."
          ],
          "bestPractices": [
            "Use Flexbox for 1D micro-layouts (navbars, card headers, button groups).",
            "Use CSS Grid for 2D macro-layouts (page layouts, dashboards, responsive photo/product grids).",
            "Master `repeat(auto-fit, minmax(MIN_WIDTH, 1fr))` to build responsive card grids without media query clutter."
          ],
          "interviewTips": "Interviewers frequently ask: 'When should you choose CSS Grid over Flexbox?' Answer: Choose Flexbox for 1-dimensional layouts (where content dictates flow in a single direction). Choose CSS Grid for 2-dimensional layouts (where alignment must be locked across both rows and columns simultaneously).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Grid",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "What is the primary difference between CSS Grid and CSS Flexbox?",
              "options": [
                "CSS Grid is a 2-dimensional layout system (rows and columns), while Flexbox is 1-dimensional (single axis)",
                "CSS Grid only works in Chrome",
                "Flexbox cannot align items vertically",
                "CSS Grid requires JavaScript to calculate column widths"
              ],
              "answer": "CSS Grid is a 2-dimensional layout system (rows and columns), while Flexbox is 1-dimensional (single axis)",
              "explanation": "Grid controls both horizontal and vertical positioning simultaneously, whereas Flexbox works along a single direction at a time."
            }
          ],
          "relatedTopics": [
            "CSS Flexbox: One-Dimensional Fluid Layouts",
            "Responsive Web Design, Mobile-First & Media Queries"
          ]
        },
        {
          "id": "css-responsive-media-queries",
          "title": "Responsive Web Design, Mobile-First & Media Queries",
          "slug": "responsive-web-design",
          "aliases": [
            "css-responsive-media-queries",
            "media-queries",
            "responsive",
            "mobile-first",
            "breakpoints"
          ],
          "keywords": [
            "responsive",
            "media queries",
            "@media",
            "mobile-first",
            "min-width",
            "breakpoints",
            "viewport"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-layouts",
          "moduleTitle": "Modern Responsive Layouts: Flexbox & Grid",
          "level": "Intermediate",
          "order": 3,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "CSS Grid: Two-Dimensional Grid Systems"
          ],
          "objectives": [
            "Understand the core principles of Responsive Web Design (Fluid grids, flexible media, media queries)",
            "Adopt the Mobile-First design philosophy using `min-width` breakpoints",
            "Configure industry-standard breakpoints: 640px (Mobile), 768px (Tablet), 1024px (Laptop), 1280px (Desktop)",
            "Test responsive layouts across mobile (375px), tablet (768px), and desktop (1440px) viewports"
          ],
          "explanation": "Responsive Web Design (RWD) is an approach where a website automatically adapts its layout, typography, and interactive controls to provide an optimal viewing experience across devices ranging from mobile smartphones to ultra-wide desktop monitors. The cornerstone of RWD is the Mobile-First strategy: write baseline CSS for mobile screens without media queries first, then apply progressive enhancement for larger screens using `@media (min-width: ...)` queries. This minimizes CSS overhead on mobile devices and prevents media query override conflicts.",
          "intuition": "Think of water poured into different containers: water takes the shape of a cup, a pitcher, or a bowl. A responsive website is fluid: on a narrow phone screen it stacks vertically into a single column; on a wide desktop it flows into a multi-column dashboard.",
          "syntax": "/* Mobile-First baseline styles (Mobile default) */\n.container {\n  width: 100%;\n  padding: 1rem;\n}\n\n/* Tablet Breakpoint (min-width: 768px) */\n@media (min-width: 768px) {\n  .container {\n    padding: 2rem;\n  }\n}\n\n/* Desktop Breakpoint (min-width: 1024px) */\n@media (min-width: 1024px) {\n  .container {\n    max-width: 1200px;\n    margin: 0 auto;\n  }\n}",
          "codeExample": {
            "title": "Mobile-First Responsive Layout with Breakpoints",
            "code": "/* 1. Mobile Baseline (375px - 767px) */\n.hero-section {\n  display: flex;\n  flex-direction: column; /* Stacked on mobile */\n  gap: 1.5rem;\n  padding: 2rem 1rem;\n  text-align: center;\n}\n\n.hero-image {\n  width: 100%;\n  height: auto;\n  order: -1; /* Place image on top on mobile */\n}\n\n/* 2. Tablet Breakpoint (>= 768px) */\n@media (min-width: 768px) {\n  .hero-section {\n    padding: 3rem 2rem;\n    font-size: 1.125rem;\n  }\n}\n\n/* 3. Desktop Breakpoint (>= 1024px) */\n@media (min-width: 1024px) {\n  .hero-section {\n    flex-direction: row; /* Side-by-side on desktop */\n    align-items: center;\n    text-align: left;\n    padding: 4rem;\n  }\n\n  .hero-content {\n    flex: 1;\n  }\n\n  .hero-image {\n    flex: 1;\n    order: 1; /* Image on right side on desktop */\n  }\n}",
            "explanation": "Employs mobile-first progressive enhancement with min-width media queries to transition from a stacked mobile view to a dual-column desktop view."
          },
          "output": "Responsive Test Matrix:\n- Mobile (375px): Stacked single column, text-align: center, full-width image.\n- Tablet (768px): Increased padding, refined font scale.\n- Desktop (1440px): Side-by-side two-column row with left text and right image.",
          "howItWorks": [
            "Browser evaluates the viewport width against `@media (min-width: ...)` rules.",
            "If the screen meets or exceeds the threshold, the media query block activates.",
            "Rules inside the media query cascade on top of baseline mobile styles.",
            "As the viewport resizes, the browser recalculates layout without reloading the page."
          ],
          "practicalUse": "E-commerce stores, SaaS dashboards, blogs, news portals, and learning hubs requiring seamless mobile and desktop experiences.",
          "commonMistakes": [
            "Writing desktop-first CSS with `max-width` queries everywhere, resulting in messy overrides and resetting desktop styles on mobile.",
            "Using device-specific pixel breakpoints (e.g. `width: 390px` for iPhone 14). Always use broad content-driven breakpoints (`640px`, `768px`, `1024px`, `1280px`)."
          ],
          "bestPractices": [
            "Always design Mobile-First using `min-width` media queries.",
            "Test layouts across standard breakpoints: Mobile (375px), Tablet (768px), and Desktop (1440px).",
            "Use relative units (`rem`, `em`, `%`, `vh`, `vw`) rather than fixed pixels for font sizes and fluid container widths."
          ],
          "interviewTips": "Interviewers frequently ask: 'Why is mobile-first design preferred over desktop-first?' Answer: Over 60% of global web traffic is mobile. Mobile-first forces focus on core content, reduces CSS bundle overhead on mobile devices, and makes CSS maintenance easier by progressively layering styles with `min-width` rather than undoing desktop styles with `max-width`.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Responsive Design",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "Which media query follows the Mobile-First design pattern?",
              "options": [
                "@media (min-width: 768px) { ... }",
                "@media (max-width: 768px) { ... }",
                "@media (max-device-width: 1024px) { ... }",
                "@media (orientation: portrait) { ... }"
              ],
              "answer": "@media (min-width: 768px) { ... }",
              "explanation": "Mobile-first begins with mobile default styles and progressively applies enhancements for larger screens using min-width."
            }
          ],
          "relatedTopics": [
            "CSS Grid: Two-Dimensional Grid Systems",
            "CSS Custom Properties (Variables) & Transitions"
          ]
        }
      ]
    },
    {
      "id": "html-mod-modern-css-capstone",
      "number": 4,
      "level": "Advanced",
      "title": "Modern CSS Features & Capstone Project",
      "description": "CSS custom properties, smooth transitions, keyframe animations, developer portfolio capstone, and skills assessment.",
      "lessons": [
        {
          "id": "css-variables-animations",
          "title": "CSS Custom Properties (Variables) & Transitions",
          "slug": "css-variables-animations",
          "aliases": [
            "css-variables-animations",
            "css-variables",
            "custom-properties",
            "transitions",
            "animations"
          ],
          "keywords": [
            "CSS variables",
            "custom properties",
            "var()",
            "transitions",
            "transform",
            "dark mode",
            "keyframes"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-css-capstone",
          "moduleTitle": "Modern CSS Features & Capstone Project",
          "level": "Advanced",
          "order": 1,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Responsive Web Design, Mobile-First & Media Queries"
          ],
          "objectives": [
            "Declare and consume CSS Custom Properties (Variables) using `:root` and `var()`",
            "Implement instantaneous Dark/Light theme switching by updating variable scopes",
            "Animate visual state changes smoothly using CSS `transition` and `transform`",
            "Understand GPU-accelerated CSS properties (`transform`, `opacity`) vs CPU reflow properties (`width`, `top`)"
          ],
          "explanation": "CSS Custom Properties (commonly called CSS Variables) allow you to store reusable values (colors, spacing, typography) that cascade throughout the DOM tree. Declared with a double dash prefix (e.g. `--primary-color: #4f46e5;`) and consumed via `var(--primary-color)`, CSS variables update dynamically at runtime, enabling effortless Dark/Light theme switching with zero JavaScript rebuilds. For animation, CSS `transition` smoothly interpolates property changes over time. To ensure 60fps butter-smooth animations, only animate GPU-composited properties (`transform` and `opacity`) rather than properties that trigger expensive browser layout recalculations (`width`, `height`, `top`).",
          "intuition": "CSS Variables are like centralized color swatches at an interior design agency: if the client decides to switch from ocean blue to forest green, you change one master color swatch in the binder, and every room in the blueprint updates instantly.",
          "syntax": ":root {\n  --brand-color: #4f46e5;\n  --surface-bg: #ffffff;\n}\n\n[data-theme=\"dark\"] {\n  --surface-bg: #0f172a;\n}\n\n.button {\n  background: var(--brand-color);\n  transition: transform 0.2s ease, opacity 0.2s ease;\n}\n.button:hover {\n  transform: translateY(-2px);\n}",
          "codeExample": {
            "title": "Theme Switching with CSS Variables and 60fps Micro-Interactions",
            "code": "/* 1. Global Custom Properties */\n:root {\n  --bg-primary: #ffffff;\n  --text-primary: #0f172a;\n  --accent: #6366f1;\n  --radius-lg: 12px;\n  --shadow-card: 0 4px 6px -1px rgba(0, 0, 0, 0.1);\n}\n\n/* Dark theme override */\n[data-theme=\"dark\"] {\n  --bg-primary: #0f172a;\n  --text-primary: #f8fafc;\n  --accent: #818cf8;\n  --shadow-card: 0 4px 6px -1px rgba(0, 0, 0, 0.5);\n}\n\n/* 2. Interactive Card Component */\n.interactive-card {\n  background-color: var(--bg-primary);\n  color: var(--text-primary);\n  border-radius: var(--radius-lg);\n  box-shadow: var(--shadow-card);\n  padding: 1.5rem;\n  border: 1px solid rgba(226, 232, 240, 0.2);\n  \n  /* GPU-Accelerated 60fps Transition */\n  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s ease;\n  will-change: transform;\n}\n\n.interactive-card:hover {\n  transform: translateY(-4px);\n  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.15);\n}",
            "explanation": "Illustrates dynamic theme variables with dark mode overrides and GPU-accelerated translateY card hover elevation."
          },
          "output": "Visual Interaction:\n- Hovering over card lifts it up 4px with smooth acceleration.\n- Toggling data-theme=\"dark\" on body instantaneously updates background, text, and shadow without page reload.",
          "howItWorks": [
            "CSS custom properties are inherited down through the DOM hierarchy.",
            "When a class or attribute like `[data-theme=\"dark\"]` overrides a variable, all child nodes using that variable re-compute their values.",
            "`transform: translateY(-4px)` operates strictly on the GPU compositor layer, skipping browser DOM reflow and layout passes.",
            "Animations run at locked 60/120 frames per second without stuttering."
          ],
          "practicalUse": "Dark mode toggles, design system tokens, button click ripples, card hover effects, and animated loading spinners.",
          "commonMistakes": [
            "Animating layout-triggering properties like `top`, `left`, `width`, or `margin`. This forces the browser to recalculate the entire page geometry on every frame, causing noticeable animation lag. Always animate `transform` and `opacity` instead!",
            "Forgetting fallback values in `var()`: `var(--accent, #4f46e5)` ensures styles still render if the custom property is undefined."
          ],
          "bestPractices": [
            "Store all design system tokens (colors, font sizes, spacing, shadows) in `:root` variables.",
            "Always use `transform` and `opacity` for animations to maintain 60fps performance."
          ],
          "interviewTips": "Interviewers frequently ask: 'Why should you animate transform instead of top/left?' Explain the Critical Rendering Path: mutating `top/left` triggers Layout (Reflow), Paint, and Composite. Mutating `transform` bypasses Layout and Paint entirely, executing directly on the GPU Compositor thread.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "CSS Variables & Transitions",
          "codingTopic": "css",
          "quickCheck": [
            {
              "question": "Which CSS properties can be animated smoothly on the GPU without triggering expensive layout reflows?",
              "options": [
                "transform and opacity",
                "width and height",
                "margin and padding",
                "top and left"
              ],
              "answer": "transform and opacity",
              "explanation": "Transform and opacity are processed directly by the GPU compositor, avoiding browser layout and repaint passes."
            }
          ],
          "relatedTopics": [
            "Responsive Web Design, Mobile-First & Media Queries",
            "HTML & CSS Capstone: Responsive Developer Portfolio Page"
          ]
        },
        {
          "id": "css-capstone-portfolio",
          "title": "HTML & CSS Capstone: Responsive Developer Portfolio Page",
          "slug": "html-css-capstone",
          "aliases": [
            "css-capstone-portfolio",
            "portfolio-capstone",
            "html-css-project"
          ],
          "keywords": [
            "capstone",
            "portfolio",
            "project",
            "responsive",
            "semantic HTML",
            "Flexbox",
            "CSS Grid"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-css-capstone",
          "moduleTitle": "Modern CSS Features & Capstone Project",
          "level": "Advanced",
          "order": 2,
          "duration": "30 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "CSS Custom Properties (Variables) & Transitions"
          ],
          "objectives": [
            "Synthesize all curriculum skills: Semantic HTML5, accessibility, Box Model, Flexbox, Grid, and Media Queries",
            "Build a production-grade personal developer portfolio website from scratch",
            "Implement a responsive 2D project gallery using CSS Grid and auto-fit minmax",
            "Verify accessibility and responsive layouts across mobile (375px), tablet (768px), and desktop (1440px)"
          ],
          "explanation": "In this hands-on capstone project, you combine every pillar of the HTML5 and CSS curriculum to architect and construct a polished, modern Developer Portfolio website. You will structure semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<footer>`), implement an accessible contact form with native validation, design a fluid Flexbox navigation bar, construct an auto-responsive CSS Grid project showcase, apply CSS custom properties for theming, and ensure flawless responsive scaling across all screen sizes.",
          "intuition": "This capstone is your public identity as a web engineer: proving that you can write clean, accessible, modern semantic HTML and responsive CSS that looks breathtaking on an iPhone, an iPad, and a 4K desktop monitor.",
          "syntax": "/* Capstone project layout snippet */\n.portfolio-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));\n  gap: 2rem;\n}",
          "codeExample": {
            "title": "Production Developer Portfolio Architecture",
            "code": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Alex River | Senior Software Engineer</title>\n  <style>\n    :root {\n      --bg: #0f172a;\n      --card-bg: #1e293b;\n      --text: #f8fafc;\n      --accent: #38bdf8;\n    }\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n    body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }\n    header { display: flex; justify-content: space-between; align-items: center; padding: 1.5rem 2rem; border-bottom: 1px solid #334155; }\n    .hero { padding: 4rem 2rem; text-align: center; max-width: 800px; margin: 0 auto; }\n    .hero h1 { font-size: 2.5rem; margin-bottom: 1rem; color: var(--accent); }\n    .projects-grid {\n      display: grid;\n      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));\n      gap: 1.5rem;\n      max-width: 1200px;\n      margin: 2rem auto;\n      padding: 0 1.5rem;\n    }\n    .project-card {\n      background: var(--card-bg);\n      padding: 1.5rem;\n      border-radius: 12px;\n      border: 1px solid #334155;\n      transition: transform 0.2s;\n    }\n    .project-card:hover { transform: translateY(-4px); }\n  </style>\n</head>\n<body>\n  <header>\n    <h2>Alex River</h2>\n    <nav><a href=\"#projects\" style=\"color: var(--accent);\">Projects</a></nav>\n  </header>\n  <main>\n    <section class=\"hero\">\n      <h1>Full-Stack Systems Engineer</h1>\n      <p>Building high-throughput cloud infrastructure and modern web applications.</p>\n    </section>\n    <section id=\"projects\" class=\"projects-grid\">\n      <article class=\"project-card\">\n        <h3>CareerForge AI</h3>\n        <p>AI-powered career accelerator with real-time coding simulations.</p>\n      </article>\n      <article class=\"project-card\">\n        <h3>CloudMesh</h3>\n        <p>Distributed microservice mesh telemetry in Go and React.</p>\n      </article>\n    </section>\n  </main>\n</body>\n</html>",
            "explanation": "Complete standalone portfolio implementation utilizing semantic HTML5, CSS custom properties, Flexbox header, and auto-responsive CSS Grid."
          },
          "output": "Fully Functional Responsive Portfolio:\n- Hero section with responsive typography.\n- Projects grid reflows automatically between 1, 2, and 3 columns based on viewport.\n- 60fps card hover transitions.",
          "howItWorks": [
            "HTML5 tags provide semantic structure and accessibility landmarks.",
            "CSS custom properties manage theme palette from `:root`.",
            "CSS Grid handles 2D project cards reflow.",
            "Transitions deliver smooth visual feedback on hover without layout thrashing."
          ],
          "practicalUse": "Creating your live professional developer portfolio, deploying personal brand websites, and shipping responsive client web applications.",
          "commonMistakes": [
            "Hardcoding fixed pixel widths on container elements (e.g. `width: 1200px;`), which creates horizontal scrolling on mobile screens. Always use `max-width: 1200px; width: 100%;`.",
            "Failing to optimize images, loading multi-megabyte pictures that slow down mobile performance."
          ],
          "bestPractices": [
            "Use fluid widths and responsive images (`max-width: 100%; height: auto;`).",
            "Always audit your finished portfolio using Google Lighthouse to achieve 100/100 scores in Performance and Accessibility."
          ],
          "interviewTips": "Interviewers will inspect your portfolio source code! Having semantic HTML5, zero div soup, CSS variables, and clean responsive CSS Grid demonstrates elite frontend fundamentals.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "HTML/CSS Capstone",
          "codingTopic": "html",
          "quickCheck": [
            {
              "question": "What CSS rule ensures that an image scales down responsively inside its container without distorting its aspect ratio?",
              "options": [
                "max-width: 100%; height: auto;",
                "width: 1000px; height: 1000px;",
                "display: none;",
                "position: absolute; top: 0;"
              ],
              "answer": "max-width: 100%; height: auto;",
              "explanation": "'max-width: 100%; height: auto;' ensures the image never exceeds its parent container and preserves its proportional aspect ratio."
            }
          ],
          "relatedTopics": [
            "CSS Custom Properties (Variables) & Transitions",
            "HTML5 & Modern CSS Skills Assessment Benchmark"
          ]
        },
        {
          "id": "html-css-assessment",
          "title": "HTML5 & Modern CSS Skills Assessment Benchmark",
          "slug": "html-css-assessment",
          "aliases": [
            "html-css-assessment",
            "html-quiz",
            "css-assessment",
            "web-foundations-test"
          ],
          "keywords": [
            "assessment",
            "benchmark",
            "exam",
            "quiz",
            "certification",
            "HTML5",
            "CSS"
          ],
          "courseId": "html-css",
          "moduleId": "html-mod-modern-css-capstone",
          "moduleTitle": "Modern CSS Features & Capstone Project",
          "level": "Advanced",
          "order": 3,
          "duration": "20 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "HTML & CSS Capstone: Responsive Developer Portfolio Page"
          ],
          "objectives": [
            "Validate comprehensive mastery of HTML5 document semantics, landmarks, and forms",
            "Evaluate deep understanding of the CSS Box Model, Specificity, and Stacking Contexts",
            "Test proficiency in Flexbox and 2D CSS Grid layout calculations",
            "Confirm readiness for modern frontend engineering and framework development"
          ],
          "explanation": "This skills assessment benchmark evaluates your core understanding of modern web foundations. Mastering semantic HTML5 and modern CSS is the prerequisite for all frontend engineering\u2014including React, Vue, Angular, and Next.js. This benchmark tests your ability to anticipate layout rendering, debug specificity conflicts, design accessible interfaces, and engineer responsive layouts across device viewports.",
          "intuition": "Like a flight simulator for pilots before flying solo: this assessment confirms you can navigate any web styling challenge with speed, precision, and confidence.",
          "syntax": "/* Verified Web Architecture Mastery */\n* { box-sizing: border-box; }\n:root { --brand: #38bdf8; }\n.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); }",
          "codeExample": {
            "title": "Web Foundations Architecture Diagnostic",
            "code": "/* Comprehensive verification snippet testing modern CSS architecture */\n:root {\n  --primary: #4f46e5;\n  --surface: #ffffff;\n  --text: #0f172a;\n}\n\n@media (prefers-color-scheme: dark) {\n  :root {\n    --surface: #0f172a;\n    --text: #f8fafc;\n  }\n}\n\n.app-container {\n  box-sizing: border-box;\n  min-height: 100vh;\n  display: flex;\n  flex-direction: column;\n  background-color: var(--surface);\n  color: var(--text);\n}",
            "explanation": "Tests system color scheme preferences, custom properties, and fluid flexbox viewport sizing."
          },
          "output": "HTML5 & Modern CSS Core Competencies Verified.\nReady for advanced frontend frameworks and full-stack application development.",
          "howItWorks": [
            "Browser matches system dark mode via `@media (prefers-color-scheme: dark)`.",
            "Variables dynamically rebind without JavaScript intervention.",
            "Full-height flex column layout prevents bottom whitespace."
          ],
          "practicalUse": "Technical interviewing, frontend architecture audits, and production web engineering.",
          "commonMistakes": [
            "Relying on frameworks (Bootstrap, Tailwind) without understanding the underlying CSS mechanics.",
            "Ignoring accessibility (a11y) standards and keyboard navigability."
          ],
          "bestPractices": [
            "Write semantic, accessible HTML first, then layer CSS styling progressively.",
            "Maintain low specificity and use CSS custom properties for maintainable design systems."
          ],
          "interviewTips": "Solid fundamental knowledge of HTML and CSS sets candidates apart from those who only know framework abstractions. Be confident explaining the Box Model, Specificity, Flexbox, and Grid.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "HTML/CSS Assessment",
          "codingTopic": "html",
          "quickCheck": [
            {
              "question": "What is the recommended approach for modern web styling?",
              "options": [
                "Write semantic HTML first, apply a border-box reset, and use Flexbox and Grid with CSS custom properties",
                "Use only inline styles on every HTML tag",
                "Use HTML tables for all page layouts",
                "Avoid using CSS and render the UI on a canvas"
              ],
              "answer": "Write semantic HTML first, apply a border-box reset, and use Flexbox and Grid with CSS custom properties",
              "explanation": "Modern web development combines semantic HTML, border-box sizing, Flexbox/Grid layouts, and CSS custom properties."
            }
          ],
          "relatedTopics": [
            "HTML & CSS Capstone: Responsive Developer Portfolio Page",
            "CSS Custom Properties (Variables) & Transitions"
          ]
        }
      ]
    }
  ]
};
