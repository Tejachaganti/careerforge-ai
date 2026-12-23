/**
 * CareerForge AI — Python Complete Course Curriculum
 *
 * Comprehensive, end-to-end Python curriculum from Absolute Beginner to Advanced,
 * Practical Development, Projects, and Assessments.
 * All explanations, examples, and questions are 100% original.
 */

export const PYTHON_COURSE = {
  id: "python",
  slug: "python",
  aliases: ["python", "course-python-developers"],
  title: "Python Complete Course",
  tagline: "Master Python from Beginner to Advanced with practical code, projects, and interview preparation.",
  skill: "Python",
  category: "PROGRAMMING",
  level: "Beginner → Advanced",
  estimatedHours: 48,
  description: "A comprehensive, structured curriculum taking you from fundamental syntax and control flow through object-oriented design, advanced generators, decorators, async concurrency, and real-world backend projects.",
  overview: {
    whatYouWillLearn: [
      "Core Python fundamentals: syntax, data types, control flow, functions, and scoping rules",
      "Built-in data structures in-depth: lists, tuples, dictionaries, sets, and comprehensions",
      "Object-Oriented Programming: classes, dunder methods, inheritance, polymorphism, and encapsulation",
      "Advanced Python: iterators, generators, decorators, context managers, type hints, and async programming",
      "Practical ecosystem skills: file I/O, database persistence (SQL & SQLite), REST APIs, and pytest",
      "Production best practices: packaging, logging, virtual environments, and debugging",
      "Real-world capstone projects: Expense Tracker, REST API Microservice, and Data Pipeline",
      "Technical interview preparation with top conceptual and coding questions",
    ],
    prerequisites: "No prior programming experience required. Basic computer literacy.",
    difficulty: "Beginner to Advanced",
    estimatedWeeks: 8,
    totalTopics: 26,
    totalProjects: 4,
    hasAssessment: true,
  },
  modules: [
    // ------------------------------------------------------------------------
    // MODULE 1: GETTING STARTED & FOUNDATIONS
    // ------------------------------------------------------------------------
    {
      id: "py-mod-basics",
      number: 1,
      level: "Beginner",
      title: "Getting Started & Foundations",
      description: "Python execution model, syntax conventions, variables, memory, and dynamic typing.",
      lessons: [
        {
          id: "py-what-is-python",
          title: "What is Python & Why Python?",
          slug: "what-is-python",
          aliases: ["intro", "why-python", "about-python", "python-introduction"],
          keywords: ["interpreted", "dynamic", "guido", "zen of python", "general-purpose"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 1,
          duration: "10 min",
          difficulty: "Beginner",
          prerequisites: ["None"],
          objectives: [
            "Understand what Python is, its philosophy, and why it is the dominant language for modern computing",
            "Differentiate between compiled languages (C++, Rust) and interpreted/bytecode languages like Python",
            "Explore the Zen of Python (PEP 20) and read Pythonic design guidelines",
          ],
          keyTakeaways: [
            "Python is a high-level, interpreted, general-purpose language prioritizing readability and developer productivity",
            "Python uses dynamic typing and automatic memory management (garbage collection via reference counting)",
            "Python powers everything from web servers (FastAPI/Django) to AI/ML (PyTorch/TensorFlow) and automation",
          ],
          explanation:
            "Python was conceived in the late 1980s by Guido van Rossum and released in 1991. Unlike low-level languages that require manual memory pointers and hardware-specific compilation steps, Python was engineered to maximize developer happiness and code readability. In Python, code reads like executable pseudocode. It compiles source files (.py) into intermediate bytecode (.pyc), which executes on the Python Virtual Machine (PVM). This design allows Python to be cross-platform: write once on Windows or macOS, and deploy seamlessly on Linux cloud containers.",
          intuition:
            "Imagine writing cooking instructions. Low-level languages require specifying the exact chemical composition of the pan and the gas molecule velocity. Python lets you write: 'Heat pan to medium, add olive oil, sauté onions for 5 minutes.' Clean, clear, and focused on the outcome.",
          syntax: `# The Zen of Python principles\nimport this\n\n# Basic clean execution\nprint("Welcome to CareerForge AI!")`,
          codeExample: {
            title: "Exploring Python Philosophy and Version",
            code: `import sys\nimport platform\n\nprint("Python Version:", platform.python_version())\nprint("System Platform:", platform.system())\nprint("Bytecode Cache Active:", sys.dont_write_bytecode is False)\n\n# Dynamic typing demonstration\nmessage = "Learning Python 3"\nprint(f"Message: {message} (type: {type(message).__name__})")\nmessage = 2026\nprint(f"Rebound: {message} (type: {type(message).__name__})")`,
            explanation: "Python dynamically tracks types at runtime without requiring static type declarations.",
          },
          output: `Python Version: 3.12.0\nSystem Platform: Windows\nBytecode Cache Active: True\nMessage: Learning Python 3 (type: str)\nRebound: 2026 (type: int)`,
          howItWorks: [
            "The Python compiler parses source text into an Abstract Syntax Tree (AST).",
            "The AST is compiled into portable bytecode instructions stored in memory or `__pycache__`.",
            "The Python Virtual Machine (PVM) loop decodes and executes bytecode opcodes sequentially.",
            "The runtime handles memory allocation, garbage collection, and dynamic method dispatch automatically.",
          ],
          practicalUse:
            "Used by Google, NASA, Netflix, and OpenAI for web backend microservices, data science pipelines, AI engineering, and automation.",
          commonMistakes: [
            "Assuming Python 2 code works in Python 3; Python 2 reached End-of-Life in 2020. Modern systems use Python 3.10+.",
            "Believing Python is solely a scripting language; it is a full-featured object-oriented and functional platform.",
          ],
          interviewTips:
            "When asked 'What is Python?', highlight: 'Python is an interpreted, high-level, dynamically typed language that compiles to bytecode and executes on the PVM, optimized for developer productivity and rapid prototyping.'",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Fundamentals",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary role of the Python Virtual Machine (PVM)?",
              options: [
                "It executes compiled Python bytecode (.pyc) instructions line-by-line",
                "It converts Python source directly into raw x86 machine assembly code ahead of time",
                "It manages database queries in PostgreSQL",
                "It runs Python in a web browser using WebAssembly only",
              ],
              answer: "It executes compiled Python bytecode (.pyc) instructions line-by-line",
              explanation: "The PVM is the runtime interpreter that executes Python bytecode.",
            },
            {
              question: "Which of the following describes Python's type system?",
              options: [
                "Dynamically typed and strongly typed",
                "Statically typed and weakly typed",
                "Dynamically typed and weakly typed",
                "Untyped",
              ],
              answer: "Dynamically typed and strongly typed",
              explanation: "Python types are checked at runtime (dynamic), but types cannot be silently coerced in incompatible operations (strong).",
            },
          ],
          relatedTopics: ["Installing Python & First Program", "Python Syntax & Indentation"],
        },
        {
          id: "py-install-first-program",
          title: "Installing Python & First Program",
          slug: "python-installation-first-program",
          aliases: ["install", "first-program", "hello-world", "installation", "setup"],
          keywords: ["pip", "python3", "repl", "terminal", "powershell", "print", "hello world"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 2,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["What is Python & Why Python?"],
          objectives: [
            "Install Python 3 and verify environment PATH configurations in PowerShell/Terminal",
            "Use the interactive Python REPL (Read-Eval-Print Loop) for quick experimentation",
            "Write, save, and execute your first standalone `.py` script with the `print()` function",
          ],
          keyTakeaways: [
            "Verify installation with `python --version` and ensure 'Add Python to PATH' is checked during setup",
            "The interactive REPL is accessed by typing `python` in your terminal; exit with `exit()`",
            "Scripts are saved with a `.py` extension and executed via `python script_name.py`",
          ],
          explanation:
            "To run Python code on your computer, you need the Python runtime environment. On Windows, Python is installed via python.org or package managers like Winget. During installation on Windows, it is essential to check 'Add python.exe to PATH' so the terminal recognizes the `python` and `pip` CLI commands. Python provides two primary execution modes: the interactive REPL for fast testing, and script mode where code is saved in files and executed by the interpreter.",
          intuition:
            "The REPL is like a calculator: you punch in one calculation, hit enter, and see the immediate answer. A script file (`.py`) is like a recipe card: you write out 10 steps in advance, hand it to the chef, and they prepare the entire dish from start to finish.",
          syntax: `# Shell commands to verify:\n# python --version\n# pip --version\n\n# Your first script (main.py):\nprint("Hello, CareerForge Learner!")`,
          codeExample: {
            title: "First Complete Interactive Program",
            code: `# main.py - First Python Program\nlearner_name = "Alex"\nrole = "Full Stack Engineer"\nhours_per_week = 15\n\nprint("=" * 40)\nprint(" CAREERFORGE AI LEARNER ONBOARDING")\nprint("=" * 40)\nprint(f"Learner Name : {learner_name}")\nprint(f"Target Role  : {role}")\nprint(f"Weekly Study : {hours_per_week} hours")\nprint(f"Goal Mastery : Ready for production code!")\nprint("=" * 40)`,
            explanation: "Demonstrates formatted printing, variable assignment, and string repetition with the `*` operator.",
          },
          output: `========================================\n CAREERFORGE AI LEARNER ONBOARDING\n========================================\nLearner Name : Alex\nTarget Role  : Full Stack Engineer\nWeekly Study : 15 hours\nGoal Mastery : Ready for production code!\n========================================`,
          howItWorks: [
            "The terminal invokes `python main.py`.",
            "The OS locates `python.exe` through the system `PATH` environment variable.",
            "The interpreter loads `main.py` into memory, compiles it into bytecode, and binds variables.",
            "`print()` formats the stream and flushes text to standard output (`stdout`).",
          ],
          practicalUse:
            "Creating onboarding scripts, devops sanity checks, and initializing enterprise developer environments.",
          commonMistakes: [
            "Forgetting to check 'Add Python to PATH' during installation, resulting in `'python' is not recognized as an internal or external command`.",
            "Writing `Print()` with a capital P; Python is strictly case-sensitive and will throw `NameError: name 'Print' is not defined`.",
          ],
          interviewTips:
            "Remember that `print()` in Python 3 is a built-in function, unlike Python 2 where it was a statement (`print 'hello'`). In Python 3, parentheses are mandatory.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Basics",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What terminal command checks which version of Python is active?",
              options: [
                "python --version",
                "python -check",
                "py version()",
                "get-python",
              ],
              answer: "python --version",
              explanation: "`python --version` (or `python -V`) outputs the installed Python release number.",
            },
            {
              question: "Why does calling Print('Hello') fail in Python?",
              options: [
                "Python identifiers are strictly case-sensitive; the function is spelled 'print'",
                "Print must be imported from the math module",
                "Python only supports uppercase function names",
                "Quotes are not allowed in Print",
              ],
              answer: "Python identifiers are strictly case-sensitive; the function is spelled 'print'",
              explanation: "Python is case-sensitive: `print` is the built-in function, while `Print` does not exist.",
            },
          ],
          relatedTopics: ["What is Python & Why Python?", "Python Syntax & Indentation"],
        },
        {
          id: "py-intro-syntax",
          title: "Python Syntax & Indentation",
          slug: "python-syntax",
          aliases: ["intro-syntax", "syntax", "indentation", "pep8"],
          keywords: ["whitespace", "indentation", "colons", "comments", "blocks"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 3,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Installing Python & First Program"],
          objectives: [
            "Understand how Python uses indentation (standard 4 spaces) instead of curly braces for code blocks",
            "Master statements, single-line comments (`#`), and multi-line docstrings (`\"\"\"`)",
            "Write clean code adhering to PEP 8 standards and clean formatting conventions",
          ],
          keyTakeaways: [
            "Indentation defines block scope in Python: tabs and spaces must never be mixed",
            "Colons `:` introduce every new block (after `def`, `if`, `for`, `class`, `try`)",
            "PEP 8 is the official Python style guide recommending 4 spaces per indentation level",
          ],
          explanation:
            "Python is a high-level, interpreted, dynamically-typed programming language designed with an emphasis on code readability. When you run a Python script, the source code (.py) is first compiled into intermediate bytecode (.pyc) in memory, which is then executed line-by-line by the Python Virtual Machine (PVM). Unlike C or Java which use curly braces `{}` to define code blocks, Python uses indentation (typically 4 spaces). This syntactical rule enforces clean, visually uniform code across teams.",
          intuition:
            "Imagine an architect reading a blueprint. Instead of requiring walls marked with heavy brackets, the blueprint naturally uses neat indents and paragraphs to organize rooms. Python enforces neat structure directly as part of the language.",
          syntax: `# Defining a block using indentation\ndef greet(name):\n    if name:\n        return f"Hello, {name}!"\n    return "Hello, World!"`,
          codeExample: {
            title: "Clean Indentation & Dynamic Execution",
            code: `def calculate_shipping(weight_kg, express=False):\n    # Indentation defines the function scope\n    base_fee = 5.0\n    if express:\n        multiplier = 2.5\n    else:\n        multiplier = 1.2\n    \n    total = base_fee + (weight_kg * multiplier)\n    return round(total, 2)\n\norder_total = calculate_shipping(3.4, express=True)\nprint(f"Express Shipping Total: $" + str(order_total))`,
            explanation: "Indentation explicitly demarcates the scope of the function and conditional branches without semicolons or curly braces.",
          },
          output: `Express Shipping Total: $13.5`,
          howItWorks: [
            "The Python interpreter tokenizes source code lines and checks indentation levels.",
            "Indentation depth must match exactly within a single block (standard is 4 spaces; tabs and spaces must never be mixed).",
            "The compiler translates the structured block into Python bytecode instructions.",
            "The PVM executes instructions sequentially until a return or exit condition.",
          ],
          practicalUse:
            "Used in microservices, scripting automation, machine learning pipelines, and CLI tools where rapid readability and maintainability are critical.",
          commonMistakes: [
            "Mixing tabs and spaces, which triggers an `IndentationError: unindent does not match any outer indentation level`.",
            "Forgetting the colon `:` at the end of `def`, `if`, `for`, or `while` statements.",
          ],
          interviewTips:
            "Interviewers frequently ask whether Python is interpreted or compiled. The precise answer is: Python is both. It first compiles source code to bytecode (.pyc), which is then interpreted by the Python Virtual Machine (PVM).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Syntax",
          codingTopic: "python",
          quickCheck: [
            {
              question: "How does Python define code blocks and scope?",
              options: [
                "Through consistent whitespace indentation (standard 4 spaces)",
                "Through curly braces { and }",
                "Through BEGIN and END keywords",
                "Through trailing semicolons ;",
              ],
              answer: "Through consistent whitespace indentation (standard 4 spaces)",
              explanation: "Python enforces block scoping through whitespace indentation rather than curly brackets.",
            },
            {
              question: "What happens when you run a Python script?",
              options: [
                "Source code is compiled into bytecode (.pyc) and executed by the Python Virtual Machine (PVM)",
                "Source code is directly converted into x86 machine binary by an ahead-of-time compiler",
                "Source code is converted into JavaScript and executed in Node.js",
                "Source code executes directly without any intermediate translation",
              ],
              answer: "Source code is compiled into bytecode (.pyc) and executed by the Python Virtual Machine (PVM)",
              explanation: "Python performs an on-the-fly compilation to bytecode before the PVM executes the bytecode instructions.",
            },
          ],
          relatedTopics: ["Variables & Memory Model", "Data Types & Type Casting"],
        },
        {
          id: "py-variables-memory",
          title: "Variables & Memory Model",
          slug: "variables",
          aliases: ["variables", "memory", "pointers", "garbage-collection", "id"],
          keywords: ["assignment", "heap", "reference counting", "identity", "equality"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 4,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Python Syntax & Indentation"],
          objectives: [
            "Understand variables as dynamic name tags pointing to heap objects",
            "Differentiate between object identity (`id()` / `is`) and value equality (`==`)",
            "Understand reference counting and Python's automatic garbage collection",
          ],
          keyTakeaways: [
            "Variables do not contain data values directly; they are references (pointers) to heap objects",
            "`==` tests value equality, whereas `is` tests memory identity (`id(a) == id(b)`)",
            "Python automatically recycles memory when an object's reference counter hits zero",
          ],
          explanation:
            "In Python, variables do not hold values directly inside memory slots. Instead, variables are symbolic names (pointers or tags) referencing objects stored in heap memory. When you execute `a = 100`, Python creates an integer object `100` in the heap and binds the identifier `a` to its memory address. If you later write `b = a`, both `a` and `b` reference the exact same object in memory. Python tracks the number of references pointing to each object using reference counting; when an object's reference count drops to zero, its memory is automatically reclaimed by the garbage collector.",
          intuition:
            "Think of a variable as a sticky name tag placed onto a physical box. When you assign `b = a`, you are not duplicating the box; you are sticking a second name tag onto the exact same box. Reassigning `a = 200` merely moves tag 'a' to a new box.",
          syntax: `# Binding name to object\nx = 42\n\n# Multiple assignment\nfirst, second = 1, 2\n\n# Identity vs Equality\nx is y  # Checks memory address\nx == y  # Checks value equality`,
          codeExample: {
            title: "Object Identity and Reference Inspection",
            code: `a = [1, 2, 3]\nb = a           # b points to the same list object\nc = [1, 2, 3]     # c is a new list object with identical values\n\nprint(f"a == b: {a == b} (Value Equality)")\nprint(f"a is b: {a is b} (Same Memory Address: {id(a)} vs {id(b)})")\nprint(f"a == c: {a == c} (Value Equality)")\nprint(f"a is c: {a is c} (Different Objects: {id(a)} vs {id(c)})")\n\n# Mutating through reference 'b'\nb.append(4)\nprint(f"a after b.append(4): {a}")`,
            explanation: "Because `a` and `b` reference the same mutable list object, mutating `b` immediately reflects when inspecting `a`.",
          },
          output: `a == b: True (Value Equality)\na is b: True (Same Memory Address: 140723812 vs 140723812)\na == c: True (Value Equality)\na is c: False (Different Objects: 140723812 vs 140723896)\na after b.append(4): [1, 2, 3, 4]`,
          howItWorks: [
            "Python evaluates the expression on the right-hand side, creating an object in heap memory.",
            "It binds the variable identifier in the current namespace dictionary (`locals()`) to that object's memory address.",
            "The object's internal reference counter is incremented by 1.",
            "When a variable is rebound or goes out of scope, the reference count decrements. At zero, memory is recycled.",
          ],
          practicalUse:
            "Critical when managing shared application state, passing mutable data structures through backend services, and avoiding unintended state mutations.",
          commonMistakes: [
            "Assuming `b = a` copies a list or dictionary. It only copies the pointer, leading to accidental mutations.",
            "Using `is` instead of `==` for comparing numbers or strings. Python caches small integers (-5 to 256), so `x is y` may coincidentally be True for 100 but False for 1000.",
          ],
          interviewTips:
            "Always be prepared to explain the difference between `==` and `is`. `==` compares data values using the object's `__eq__` method, whereas `is` checks whether two variables point to the identical memory address (`id(x) == id(y)`).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Variables",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What does the expression 'x is y' test in Python?",
              options: [
                "Whether x and y reference the exact same object in memory",
                "Whether x and y have the same data value",
                "Whether x is an instance of y's class",
                "Whether x was declared before y",
              ],
              answer: "Whether x and y reference the exact same object in memory",
              explanation: "The `is` operator tests object identity (memory address), equivalent to `id(x) == id(y)`.",
            },
          ],
          relatedTopics: ["Python Syntax & Indentation", "Data Types & Type Casting"],
        },
        {
          id: "py-datatypes-casting",
          title: "Data Types & Type Casting",
          slug: "datatypes",
          aliases: ["datatypes", "types", "casting", "type-conversion", "immutability"],
          keywords: ["int", "float", "str", "bool", "type", "isinstance", "mutable"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 5,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Variables & Memory Model"],
          objectives: [
            "Master Python's built-in core types: int, float, str, bool, list, tuple, dict, set, NoneType",
            "Differentiate mutable types from immutable types",
            "Execute explicit and implicit type casting with `int()`, `float()`, `str()`, and `bool()`",
          ],
          keyTakeaways: [
            "Immutable types (int, float, str, tuple, bool) cannot be modified after creation",
            "Mutable types (list, dict, set) can be altered in-place without changing memory address",
            "Python enforces strong typing: numbers and strings cannot be added without explicit casting",
          ],
          explanation:
            "Python is dynamically but strongly typed. 'Dynamically typed' means variables do not have fixed types; types belong to the objects themselves. 'Strongly typed' means Python will not implicitly convert incompatible types in operations (e.g. `'age: ' + 25` raises a `TypeError`, unlike JavaScript). Python categorizes data into immutable types (integers, floats, strings, tuples, booleans, frozensets) whose values cannot change after creation, and mutable types (lists, dictionaries, sets) which can be altered in-place.",
          intuition:
            "Think of immutable objects as carved stone tablets: if you want a different text, you must carve an entirely new tablet. Mutable objects are like whiteboards: you can erase, add, or edit words on the same surface without buying a new board.",
          syntax: `# Checking types\ntype(42)            # <class 'int'>\nisinstance("hi", str) # True\n\n# Explicit casting\nage = int("25")\nprice = float("19.99")\nstatus = bool(1)    # True`,
          codeExample: {
            title: "Strong Typing and Immutability in Practice",
            code: `# String immutability demonstration\nname = "CareerForge"\ntry:\n    name[0] = "c"  # Attempting in-place mutation\nexcept TypeError as e:\n    print(f"Caught expected error: {e}")\n\n# Creating a new string object\nupdated_name = "c" + name[1:]\nprint(f"Updated string: {updated_name}")\n\n# Type casting user input safely\nraw_count = "48"\nparsed_count = int(raw_count)\nprint(f"Count + 2: {parsed_count + 2} (type: {type(parsed_count).__name__})")`,
            explanation: "Strings are immutable in Python; updating a character requires instantiating a new string.",
          },
          output: `Caught expected error: 'str' object does not support item assignment\nUpdated string: careerForge\nCount + 2: 50 (type: int)`,
          howItWorks: [
            "Every object in Python has a header containing its type pointer and reference count.",
            "`type(obj)` inspects the `ob_type` pointer in the C-structure (`PyObject`).",
            "When performing explicit type conversions like `int('25')`, Python invokes the type constructor, parsing the input and allocating a new integer object.",
            "Truthy/Falsy rules evaluate empty collections (`[]`, `{}`, `''`), `0`, and `None` to `False` in boolean contexts.",
          ],
          practicalUse:
            "Handling user inputs, deserializing JSON API payloads, and validating request parameters in backend microservices.",
          commonMistakes: [
            "Attempting string concatenation with numbers without explicit casting: `'Error count: ' + 5` raises `TypeError`.",
            "Expecting `bool('False')` to be `False`. In Python, any non-empty string evaluates to `True`! Use `val.lower() == 'true'` instead.",
          ],
          interviewTips:
            "A classic interview question: 'Is Python strongly or weakly typed?' The correct answer is: strongly typed and dynamically typed. Python determines types at runtime, but enforces strict type constraints with zero implicit string-number coercion.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Data Types",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the result of bool('False') in Python?",
              options: [
                "True, because any non-empty string is truthy in Python",
                "False, because the string characters spell 'False'",
                "None",
                "A ValueError exception is thrown",
              ],
              answer: "True, because any non-empty string is truthy in Python",
              explanation: "Python evaluates truthiness based on collection/string emptiness. Any string containing characters evaluates to True.",
            },
          ],
          relatedTopics: ["Variables & Memory Model", "Operators & Expressions"],
        },
        {
          id: "py-operators-expressions",
          title: "Operators & Expressions",
          slug: "python-operators",
          aliases: ["operators", "expressions", "arithmetic", "logical-operators", "membership"],
          keywords: ["arithmetic", "modulo", "floor-division", "comparison", "in", "is", "walrus"],
          courseId: "python",
          moduleId: "py-mod-basics",
          moduleTitle: "Getting Started & Foundations",
          level: "Beginner",
          order: 6,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Data Types & Type Casting"],
          objectives: [
            "Master arithmetic operators including floor division `//`, exponentiation `**`, and modulo `%`",
            "Use comparison (`==`, `!=`, `<`, `>`) and logical (`and`, `or`, `not`) operators",
            "Leverage Python's unique membership (`in`, `not in`) and identity (`is`, `is not`) operators",
          ],
          keyTakeaways: [
            "`/` always returns a float in Python 3; use `//` for integer floor division",
            "`**` is the exponentiation operator (`2 ** 3 == 8`); `^` is bitwise XOR, not exponentiation!",
            "`in` and `not in` test membership across sequences and dictionaries in readable English",
          ],
          explanation:
            "Operators are special symbols that carry out computation on operands. Python provides a rich set of operators: Arithmetic (`+`, `-`, `*`, `/`, `//`, `%`, `**`), Comparison (`==`, `!=`, `<`, `>`, `<=`, `>=`), Logical (`and`, `or`, `not`), Identity (`is`, `is not`), and Membership (`in`, `not in`). Notice that in Python 3, regular division `5 / 2` evaluates to float `2.5`. If you need an integer quotient, use floor division `5 // 2` which yields `2`.",
          intuition:
            "Think of operators as standard mathematical verbs. Arithmetic computes numbers, comparisons act like balance scales, and membership operators are like checking whether an item is on your shopping list (`'milk' in grocery_list`).",
          syntax: `# Arithmetic\nquotient = 17 // 3  # 5\nremainder = 17 % 3  # 2\npower = 2 ** 8      # 256\n\n# Membership\n"py" in "python"    # True\n5 in [1, 2, 3]      # False`,
          codeExample: {
            title: "Arithmetic, Membership, and Identity In Depth",
            code: `# Floor division vs true division\nprint("15 / 4  =", 15 / 4)   # 3.75\nprint("15 // 4 =", 15 // 4)  # 3\nprint("15 % 4  =", 15 % 4)   # 3\nprint("3 ** 3  =", 3 ** 3)   # 27\n\n# Membership check in collections\nroles = ["frontend", "backend", "fullstack", "devops"]\nuser_role = "backend"\nprint(f"Role allowed: {user_role in roles}")\n\n# Chained comparisons (Pythonic feature!)\nscore = 85\nprint("Grade B range (80 <= score < 90):", 80 <= score < 90)`,
            explanation: "Python allows mathematical chained comparisons like `80 <= score < 90`, avoiding repetitive `and` clauses.",
          },
          output: `15 / 4  = 3.75\n15 // 4 = 3\n15 % 4  = 3\n3 ** 3  = 27\nRole allowed: True\nGrade B range (80 <= score < 90): True`,
          howItWorks: [
            "Operators map directly to dunder magic methods on operand objects (e.g. `a + b` invokes `a.__add__(b)`).",
            "Chained comparisons like `a < b < c` evaluate as `a < b and b < c`, with `b` evaluated only once.",
            "Short-circuiting applies to logical `and` and `or` expressions.",
          ],
          practicalUse:
            "Pagination calculations (`total_pages = (total_items + page_size - 1) // page_size`), permission validation (`role in ADMIN_ROLES`), and mathematical formulas.",
          commonMistakes: [
            "Using `^` for exponentiation: in Python `2 ^ 3` is bitwise XOR (result: 1), while exponentiation is `2 ** 3` (result: 8).",
            "Forgetting operator precedence: multiplication and division precede addition and subtraction. Use parentheses for clarity.",
          ],
          interviewTips:
            "Be ready to explain how `//` works with negative numbers in Python: `-7 // 2` is `-4` (flooring towards negative infinity), not `-3` like in C++ or Java!",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Operators",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the result of 7 // 2 and 7 / 2 in Python 3?",
              options: [
                "3 and 3.5",
                "3.5 and 3.5",
                "3 and 3",
                "4 and 3.5",
              ],
              answer: "3 and 3.5",
              explanation: "`//` performs floor division (3), while `/` always performs float true division (3.5).",
            },
            {
              question: "Which operator computes powers/exponents in Python?",
              options: ["**", "^", "pow only", "exp()"],
              answer: "**",
              explanation: "`**` is the exponentiation operator in Python (`2 ** 4 == 16`). `^` is bitwise XOR.",
            },
          ],
          relatedTopics: ["Data Types & Type Casting", "Strings & String Methods"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 2: TEXT & STRINGS
    // ------------------------------------------------------------------------
    {
      id: "py-mod-strings",
      number: 2,
      level: "Beginner",
      title: "Text & String Manipulation",
      description: "String slicing, methods, immutability, formatting with f-strings, and regex basics.",
      lessons: [
        {
          id: "py-strings-methods",
          title: "Strings & String Methods",
          slug: "python-strings",
          aliases: ["strings", "string-methods", "slicing", "str"],
          keywords: ["indexing", "slicing", "split", "join", "strip", "replace", "immutability"],
          courseId: "python",
          moduleId: "py-mod-strings",
          moduleTitle: "Text & String Manipulation",
          level: "Beginner",
          order: 7,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Operators & Expressions"],
          objectives: [
            "Index and slice strings using `[start:stop:step]` syntax with positive and negative indices",
            "Master essential string transformation methods: `.strip()`, `.lower()`, `.upper()`, `.replace()`",
            "Split and join strings efficiently with `.split()` and `.join()`",
          ],
          keyTakeaways: [
            "Strings are immutable sequences: operations always return a new string object",
            "Slicing `[start:stop:step]` excludes the stop index; negative indices count from the end",
            "`delimiter.join(iterable)` is the idiomatic, performant way to concatenate lists of strings",
          ],
          explanation:
            "In Python, strings (`str`) are immutable sequences of Unicode characters. Individual characters can be accessed using zero-based indexing (`s[0]`), and substrings can be extracted using slicing syntax `s[start:stop:step]`. Negative indexing allows access from the end (`s[-1]` is the last character). Because strings are immutable, methods like `.lower()`, `.strip()`, or `.replace()` never mutate the original string; they return a brand new string.",
          intuition:
            "Think of a train with numbered cars. Index 0 is the locomotive, and index -1 is the caboose. A slice `[1:4]` hooks cars 1, 2, and 3 onto a new track, leaving the original train unchanged.",
          syntax: `text = "  CareerForge AI  "\nclean = text.strip().lower()  # "careerforge ai"\n\n# Slicing: [start:stop:step]\nfirst_word = clean[:11]       # "careerforge"\nreversed_str = clean[::-1]    # Reverses string\n\n# Split and Join\nwords = clean.split(" ")      # ['careerforge', 'ai']\nslug = "-".join(words)        # "careerforge-ai"`,
          codeExample: {
            title: "Sanitizing and Parsing Candidate Profiles",
            code: `raw_input = "  devina.nair@careerforge.io  "\nemail = raw_input.strip().lower()\n\nusername, domain = email.split("@")\nprint(f"Sanitized Email : {email}")\nprint(f"Username        : {username}")\nprint(f"Domain          : {domain}")\n\n# String inspection methods\nprint("Ends with .io?  :", email.endswith(".io"))\nprint("Contains 'forge':", "forge" in email)\n\n# Reversing with slicing step\ncode = "ABC123XYZ"\nprint("Reversed Code   :", code[::-1])`,
            explanation: "Combines `.strip()`, `.split()`, membership checks, and slicing step `-1` to reverse a string.",
          },
          output: `Sanitized Email : devina.nair@careerforge.io\nUsername        : devina.nair\nDomain          : careerforge.io\nEnds with .io?  : True\nContains 'forge': True\nReversed Code   : ZYX321CBA`,
          howItWorks: [
            "Python strings store UTF-8/UTF-16 encoded code points in contiguous heap memory.",
            "Indexing computes memory offset `base_address + (index * char_size)` in O(1) time.",
            "Slicing creates a new string by copying the requested range.",
            "`delimiter.join(list)` precomputes total buffer length to allocate memory once, avoiding O(N^2) reallocation.",
          ],
          practicalUse:
            "Data cleansing in ETL pipelines, URL slugification, email validation, parsing log files, and preparing natural language processing inputs.",
          commonMistakes: [
            "Concatenating strings inside a loop using `+`: `s += word`. This causes O(N^2) memory reallocations. Use `''.join(word_list)` instead.",
            "Expecting string methods to mutate in place: `s.upper()` does nothing to `s` unless reassigned (`s = s.upper()`).",
          ],
          interviewTips:
            "When asked to reverse a string in a Python interview, `s[::-1]` is the idiomatic one-liner. Explain that slicing creates a new string with a step of `-1`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Strings",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What does the expression 'python'[1:4] evaluate to?",
              options: ["'yth'", "'pyt'", "'ytho'", "'ythn'"],
              answer: "'yth'",
              explanation: "Indices 1, 2, and 3 are extracted ('y', 't', 'h'). Stop index 4 is excluded.",
            },
            {
              question: "What is the most memory-efficient way to concatenate a list of 10,000 strings in Python?",
              options: [
                "''.join(string_list)",
                "Using a for loop with the + operator",
                "Using string.concat()",
                "Writing each string to a temp file",
              ],
              answer: "''.join(string_list)",
              explanation: "`.join()` calculates total memory once, running in O(N) time versus O(N^2) for loop concatenation.",
            },
          ],
          relatedTopics: ["Operators & Expressions", "String Formatting & F-Strings"],
        },
        {
          id: "py-string-formatting",
          title: "String Formatting & F-Strings",
          slug: "python-string-formatting",
          aliases: ["f-strings", "format", "string-formatting", "interpolation"],
          keywords: ["f-strings", "formatting", "precision", "padding", "debugging"],
          courseId: "python",
          moduleId: "py-mod-strings",
          moduleTitle: "Text & String Manipulation",
          level: "Beginner",
          order: 8,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Strings & String Methods"],
          objectives: [
            "Format dynamic strings using modern Python 3.6+ formatted string literals (f-strings)",
            "Format numeric values with precision specifiers (currency, decimals, percentages, commas)",
            "Use Python 3.8+ self-documenting f-string syntax (`{var=}`) for rapid debugging",
          ],
          keyTakeaways: [
            "F-strings (`f\"...\"`) evaluate expressions inside `{}` at runtime with superior performance to `%` and `.format()`",
            "Format specifiers control formatting: `{val:.2f}` (decimals), `{val:,}` (commas), `{val:.1%}` (percentages)",
            "Python 3.8+ `{variable=}` prints both the variable identifier and its value for instant debugging",
          ],
          explanation:
            "Formatting strings is a daily task in modern software development. Historically, Python used `%` formatting and `str.format()`. Python 3.6 introduced Formatted String Literals (f-strings), which prefix the string with `f` and evaluate expressions inside curly braces `{}` at runtime. F-strings are faster than legacy alternatives because they are parsed at compile time into optimized bytecode. They also support format specifiers for currency, alignment, padding, and datetime display.",
          intuition:
            "Imagine a form letter with blank boxes. Legacy formatting required numbering the boxes and listing the names at the bottom of the page. F-strings let you write the person's name directly inside the box right where it belongs.",
          syntax: `name = "Devina"\nscore = 94.678\n\n# Basic f-string\nmsg = f"Candidate {name} scored {score:.1f}%"\n\n# Number formatting with commas and decimals\nrevenue = 1450250.75\nformatted = f"Revenue: \${revenue:,.2f}"\n\n# Debugging syntax (Python 3.8+)\nprint(f"{name=}, {score=}")`,
          codeExample: {
            title: "Financial and Metric Formatting with F-Strings",
            code: `candidate = "Marcus Vance"\nscore = 0.942\nsalary = 125000\nitems_processed = 4820100\n\n# Precision and currency\nprint(f"Candidate : {candidate}")\nprint(f"Readiness : {score:.1%} (Formatted percentage)")\nprint(f"Salary    : \${salary:,.2f}")\nprint(f"Throughput: {items_processed:,} records")\n\n# Table alignment with padding\nprint("\\n" + "-" * 35)\nprint(f"{'SKILL':<15} | {'LEVEL':<10} | {'SCORE':>6}")\nprint("-" * 35)\nskills = [("Python", "Advanced", 95), ("React", "Senior", 92), ("SQL", "Expert", 98)]\nfor name, lvl, pts in skills:\n    print(f"{name:<15} | {lvl:<10} | {pts:>6}")\nprint("-" * 35)`,
            explanation: "Demonstrates percentage specifiers, thousands commas, and alignment padding (`<` left, `>` right).",
          },
          output: `Candidate : Marcus Vance\nReadiness : 94.2% (Formatted percentage)\nSalary    : $125,000.00\nThroughput: 4,820,100 records\n\n-----------------------------------\nSKILL           | LEVEL      |  SCORE\n-----------------------------------\nPython          | Advanced   |     95\nReact           | Senior     |     92\nSQL             | Expert     |     98\n-----------------------------------`,
          howItWorks: [
            "The compiler scans the string literal and replaces expressions inside `{}` with bytecode `BUILD_STRING` instructions.",
            "Format specifiers after `:` invoke the object's `__format__()` method.",
            "Values are interpolated directly into the string buffer without intermediate tuple allocation.",
          ],
          practicalUse:
            "Generating CLI reports, preparing financial summaries, building log messages, and formatting user-facing notifications.",
          commonMistakes: [
            "Using backslashes `\\` inside f-string expressions prior to Python 3.12 (e.g. `f'{name.replace(\"\\\", \"/\")}'`).",
            "Using f-strings to construct SQL queries, which causes SQL Injection vulnerabilities! Use database parameterization instead.",
          ],
          interviewTips:
            "F-strings are evaluated at runtime, meaning you can place arbitrary Python expressions inside `{}` (e.g. `f'{len(users)} users'`). Always choose f-strings over `%` and `.format()`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python String Formatting",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What does the format specifier f'{1234567:,}' produce?",
              options: ["'1,234,567'", "'1234567'", "'1.234.567'", "SyntaxError"],
              answer: "'1,234,567'",
              explanation: "The `,` format specifier adds commas as thousands separators.",
            },
          ],
          relatedTopics: ["Strings & String Methods", "Conditionals & Control Flow"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 3: CONTROL FLOW & LOGIC
    // ------------------------------------------------------------------------
    {
      id: "py-mod-control-flow",
      number: 3,
      level: "Beginner",
      title: "Control Flow & Decision Making",
      description: "Conditional logic, loop constructs, comprehension iteration, and loop control statements.",
      lessons: [
        {
          id: "py-conditionals",
          title: "Conditionals & Control Flow",
          slug: "conditionals",
          aliases: ["conditionals", "if-else", "boolean-logic", "branching"],
          keywords: ["if", "elif", "else", "short-circuit", "ternary", "walrus"],
          courseId: "python",
          moduleId: "py-mod-control-flow",
          moduleTitle: "Control Flow & Decision Making",
          level: "Beginner",
          order: 9,
          duration: "15 min",
          difficulty: "Beginner",
          prerequisites: ["Data Types & Type Casting"],
          objectives: [
            "Master `if`, `elif`, and `else` decision trees",
            "Apply short-circuit evaluation with `and` and `or` logical operators",
            "Use ternary conditional expressions (`x if condition else y`) for clean assignments",
          ],
          keyTakeaways: [
            "`if`, `elif`, and `else` blocks control execution paths based on truthiness",
            "Short-circuit evaluation halts as soon as the outcome is guaranteed (`False and ...` or `True or ...`)",
            "Ternary expressions provide concise inline conditional assignments: `val = a if cond else b`",
          ],
          explanation:
            "Control flow statements govern the execution path of a program based on boolean evaluations. Python uses `if`, `elif`, and `else` blocks with indentation to branch logic. Logical expressions evaluate lazily using short-circuit evaluation: for `A and B`, if `A` evaluates to `False`, `B` is never executed; for `A or B`, if `A` is `True`, `B` is bypassed. Python also supports ternary expressions: `value = true_val if condition else false_val`.",
          intuition:
            "Think of a railway switch. The train heads down Track A if the signal is green. If not, it checks Signal B (`elif`). If none match, it defaults to the siding (`else`).",
          syntax: `if condition_1:\n    # executed if condition_1 is True\nelif condition_2:\n    # executed if condition_2 is True\nelse:\n    # executed if all conditions are False\n\n# Ternary expression\nstatus = "Admin" if is_admin else "Member"`,
          codeExample: {
            title: "Access Control Decision Engine with Short-Circuiting",
            code: `def authorize_request(user):\n    # Short-circuiting guards against accessing None attributes\n    if user and user.get("is_authenticated") and user.get("role") == "senior_engineer":\n        tier = "FULL_ACCESS"\n    elif user and user.get("is_authenticated"):\n        tier = "READ_ONLY"\n    else:\n        tier = "DENIED"\n    \n    return tier\n\nprint("Valid Admin:", authorize_request({"is_authenticated": True, "role": "senior_engineer"}))\nprint("Guest User:", authorize_request(None))`,
            explanation: "Short-circuiting ensures `user.get()` is never called when `user` is `None`, preventing `AttributeError`.",
          },
          output: `Valid Admin: FULL_ACCESS\nGuest User: DENIED`,
          howItWorks: [
            "The interpreter evaluates the boolean expression following `if`.",
            "If truthy, the indented block executes and Python jumps to the end of the entire `if-elif-else` construct.",
            "If falsy, subsequent `elif` conditions are evaluated in sequence.",
            "If all previous checks fail, the optional `else` block executes.",
          ],
          practicalUse:
            "Request validation, role-based authorization, feature flagging, and pipeline error handling.",
          commonMistakes: [
            "Using `=` (assignment) instead of `==` (comparison). In Python 3.8+, assignment expressions use `:=` (walrus operator).",
            "Chaining multiple separate `if` statements instead of `elif`, causing all blocks to execute independently.",
          ],
          interviewTips:
            "Be prepared to explain short-circuit evaluation and how to safely write guard clauses: `if obj is not None and obj.value > 10`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Conditionals",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is short-circuit evaluation in Python?",
              options: [
                "The second operand of a logical operation is only evaluated if the first operand does not determine the result",
                "Python skips all loops if an error occurs",
                "A compiler optimization that strips dead code",
                "A hardware safety feature in the Python virtual machine",
              ],
              answer: "The second operand of a logical operation is only evaluated if the first operand does not determine the result",
              explanation: "In `A and B`, if A is False, the result must be False, so B is never executed.",
            },
          ],
          relatedTopics: ["Data Types & Type Casting", "Loops & Iteration"],
        },
        {
          id: "py-loops",
          title: "Loops & Iteration (for, while, range, enumerate)",
          slug: "loops",
          aliases: ["loops", "for-loop", "while-loop", "range", "enumerate", "iteration"],
          keywords: ["for", "while", "break", "continue", "range", "zip", "loop-else"],
          courseId: "python",
          moduleId: "py-mod-control-flow",
          moduleTitle: "Control Flow & Decision Making",
          level: "Beginner",
          order: 10,
          duration: "20 min",
          difficulty: "Beginner",
          prerequisites: ["Conditionals & Control Flow"],
          objectives: [
            "Iterate over sequences using Python's `for in` loop",
            "Use `enumerate()`, `zip()`, and `range()` for idiomatic loops",
            "Control iteration flow with `break`, `continue`, and loop `else` clauses",
          ],
          keyTakeaways: [
            "`for item in iterable` is Python's standard iterator consuming any iterable object",
            "`enumerate(seq)` yields `(index, item)` pairs without manual counter bookkeeping",
            "The loop `else` clause executes only if the loop exhausts naturally without hitting a `break`",
          ],
          explanation:
            "In Python, the `for` loop is a generic iterator that consumes any iterable object (lists, strings, generators, dicts) through Python's iterator protocol (`iter()` and `next()`). The `while` loop executes as long as a condition remains true. Python provides powerful loop utilities like `range(start, stop, step)` for arithmetic progressions, `enumerate(iterable)` for index-value pairs, and `zip()` for parallel iteration. Uniquely, Python loops support an `else` block which executes ONLY if the loop completes normally without encountering a `break`.",
          intuition:
            "Think of a factory conveyor belt. The `for` loop picks items off the belt one-by-one until the belt is empty. `break` hits the emergency stop button. The loop `else` is the notification that runs only if the shift finished cleanly without the emergency button ever being pressed.",
          syntax: `# for loop with enumerate\nfor index, item in enumerate(items, start=1):\n    print(index, item)\n\n# Loop else clause\nfor item in items:\n    if target == item:\n        break\nelse:\n    print("Target not found")`,
          codeExample: {
            title: "Idiomatic Python Loop Patterns",
            code: `skills = ["React", "Python", "SQL", "Docker"]\n\n# 1. Enumerate index and value cleanly\nfor rank, skill in enumerate(skills, start=1):\n    print(f"Skill #{rank}: {skill}")\n\n# 2. Searching with loop-else clause\ntarget = "Kubernetes"\nfor skill in skills:\n    if skill == target:\n        print(f"Found {target}!")\n        break\nelse:\n    print(f"'{target}' was not present in the verified skill list.")`,
            explanation: "The loop-else executes because the loop completed without encountering a break statement, avoiding clumsy flag variables.",
          },
          output: `Skill #1: React\nSkill #2: Python\nSkill #3: SQL\nSkill #4: Docker\n'Kubernetes' was not present in the verified skill list.`,
          howItWorks: [
            "`for item in iterable` calls `iter(iterable)` under the hood to obtain an iterator.",
            "On each iteration, it calls `next(iterator)` and binds the returned value to the loop variable.",
            "When the iterator raises `StopIteration`, the loop terminates gracefully.",
            "If terminated without `break`, control transfers to the loop's `else` block if present.",
          ],
          practicalUse:
            "Batch processing database records, iterating over paginated API responses, and scanning data structures in algorithms.",
          commonMistakes: [
            "Modifying a list while iterating over it (e.g. `for x in my_list: my_list.remove(x)`). This shifts indexes and causes items to be skipped.",
            "Using `range(len(items))` instead of iterating directly over elements or using `enumerate()`.",
          ],
          interviewTips:
            "Interviewers love asking what the `else` clause on a loop does. Remember: the loop `else` runs only if the loop finishes without hitting a `break` statement.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Loops",
          codingTopic: "python",
          quickCheck: [
            {
              question: "When does the 'else' block of a Python for loop execute?",
              options: [
                "Only when the loop completes all iterations without encountering a break statement",
                "Whenever an error occurs in the loop body",
                "On every iteration where the condition is false",
                "Immediately before the loop starts",
              ],
              answer: "Only when the loop completes all iterations without encountering a break statement",
              explanation: "The loop `else` construct executes only upon normal loop exhaustion, skipping execution if a `break` occurred.",
            },
          ],
          relatedTopics: ["Conditionals & Control Flow", "Functions & Scope"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 4: FUNCTIONS & MODULARITY
    // ------------------------------------------------------------------------
    {
      id: "py-mod-functions",
      number: 4,
      level: "Intermediate",
      title: "Functions, Scoping & Modules",
      description: "Function definitions, parameter binding (*args, **kwargs), closures, the LEGB scope rule, and modular imports.",
      lessons: [
        {
          id: "py-functions-args",
          title: "Functions, *args, **kwargs & Scope",
          slug: "functions",
          aliases: ["functions", "args", "kwargs", "scope", "legb", "def"],
          keywords: ["parameters", "arguments", "default-arguments", "LEGB", "first-class"],
          courseId: "python",
          moduleId: "py-mod-functions",
          moduleTitle: "Functions, Scoping & Modules",
          level: "Intermediate",
          order: 11,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Loops & Iteration (for, while, range, enumerate)"],
          objectives: [
            "Define modular functions with default, keyword, and positional arguments",
            "Leverage `*args` (variable positional) and `**kwargs` (variable keyword) parameters",
            "Understand the LEGB (Local, Enclosing, Global, Built-in) scope resolution rule",
          ],
          keyTakeaways: [
            "Functions are first-class objects: they can be assigned to variables, passed to functions, and returned",
            "`*args` collects extra positional arguments into a tuple; `**kwargs` collects extra keyword arguments into a dictionary",
            "Scope resolves strictly following LEGB: Local -> Enclosing -> Global -> Built-in",
          ],
          explanation:
            "Functions in Python are first-class citizens: they can be assigned to variables, passed as arguments to other functions, and returned from functions. Python offers flexible parameter mechanics: positional arguments, keyword arguments, default parameters, variable positional arguments (`*args` packing arguments into a tuple), and variable keyword arguments (`**kwargs` packing arguments into a dictionary). Scope resolution strictly follows the LEGB rule: Local -> Enclosing (closures) -> Global (module level) -> Built-in (`len`, `range`, `print`).",
          intuition:
            "Imagine a chef taking an order. `*args` is a basket where any number of extra sides can be tossed together. `**kwargs` is an order slip with custom labeled requests like `sauce='spicy'`, `dressing='ranch'`. The chef can accept any number of custom requests without rewriting the menu.",
          syntax: `def func(pos_only, /, standard, *args, kw_only, **kwargs):\n    # LEGB scope applies\n    pass`,
          codeExample: {
            title: "Flexible API Handler with *args and **kwargs",
            code: `def build_query(table, *columns, **filters):\n    cols = ", ".join(columns) if columns else "*"\n    query = f"SELECT {cols} FROM {table}"\n    \n    if filters:\n        conditions = [f"{k} = '{v}'" for k, v in filters.items()]\n        query += " WHERE " + " AND ".join(conditions)\n    \n    return query\n\n# Positional columns captured in *args, filters in **kwargs\nq1 = build_query("candidates", "name", "role", status="active", verified=True)\nprint(q1)`,
            explanation: "`*columns` collects multiple positional arguments into a tuple, while `**filters` collects key-value pairs into a dictionary.",
          },
          output: `SELECT name, role FROM candidates WHERE status = 'active' AND verified = 'True'`,
          howItWorks: [
            "When the function is called, Python binds positional parameters first.",
            "Any extra positional arguments are packed into a tuple bound to `*args`.",
            "Explicit keyword arguments match named parameters.",
            "Remaining keyword arguments are packed into a dictionary bound to `**kwargs`.",
            "Name lookup in the function body checks Local first, then Enclosing closures, Global module scope, and Built-ins.",
          ],
          practicalUse:
            "Building wrapper decorators, API client methods, microservice routers, and flexible database query builders.",
          commonMistakes: [
            "Using a mutable default argument like `def append_to(item, target=[])`. Default arguments are evaluated once at function definition time, so the same list is reused across calls! Use `target=None` instead.",
            "Placing positional arguments after `*args` without specifying them as keyword-only arguments.",
          ],
          interviewTips:
            "The mutable default argument pitfall is asked in nearly every Python interview: 'What happens when `def fn(a=[])` is called multiple times?' Always use `def fn(a=None): if a is None: a = []`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Functions",
          codingTopic: "python",
          quickCheck: [
            {
              question: "Why should you never use a mutable object (like a list or dict) as a default argument in Python?",
              options: [
                "The default value is evaluated once at function definition time and shared across all subsequent calls",
                "Python throws a SyntaxError if a default argument is mutable",
                "Mutable default arguments disable function garbage collection",
                "Default arguments are stored in read-only ROM memory",
              ],
              answer: "The default value is evaluated once at function definition time and shared across all subsequent calls",
              explanation: "Default arguments are bound when the `def` statement executes. A mutable object will accumulate changes across multiple function calls.",
            },
          ],
          relatedTopics: ["Loops & Iteration", "Lambda Functions & Built-in Utilities"],
        },
        {
          id: "py-lambdas-builtins",
          title: "Lambda Functions, Map, Filter & Zip",
          slug: "python-lambdas",
          aliases: ["lambda", "anonymous-functions", "map-filter", "zip", "builtins"],
          keywords: ["lambda", "anonymous", "map", "filter", "zip", "sorted", "any", "all"],
          courseId: "python",
          moduleId: "py-mod-functions",
          moduleTitle: "Functions, Scoping & Modules",
          level: "Intermediate",
          order: 12,
          duration: "15 min",
          difficulty: "Intermediate",
          prerequisites: ["Functions, *args, **kwargs & Scope"],
          objectives: [
            "Write concise anonymous `lambda` functions for inline callback operations",
            "Transform and filter data with `map()`, `filter()`, `zip()`, and `sorted()` key functions",
            "Evaluate collections with boolean aggregator utilities `any()` and `all()`",
          ],
          keyTakeaways: [
            "`lambda arguments: expression` creates an anonymous function limited to a single expression",
            "`sorted(items, key=lambda x: ...)` provides custom sorting criteria without modifying items",
            "`zip(a, b)` pairs elements in parallel, terminating at the shortest sequence",
          ],
          explanation:
            "In Python, a `lambda` is an anonymous function defined without the `def` keyword. Lambdas are syntactically restricted to a single expression whose result is implicitly returned. They are most commonly passed as key functions to `sorted()`, `min()`, and `max()`, or used in functional pipelines with `map()` and `filter()`. Python also provides essential built-in utilities: `zip()` for combining parallel iterables, `any()` to check if at least one item is truthy, and `all()` to verify all items are truthy.",
          intuition:
            "Think of a lambda as a temporary disposable name tag. If you need a function only once to sort candidates by their test score, you don't need to draft an official blueprint (`def`); you just write a quick sticky note (`lambda c: c['score']`).",
          syntax: `# Lambda syntax\nsquare = lambda x: x ** 2\n\n# Custom sorting with key\nsorted_users = sorted(users, key=lambda u: u["score"], reverse=True)\n\n# Parallel pairing with zip\npairs = list(zip(["A", "B"], [1, 2]))  # [('A', 1), ('B', 2)]`,
          codeExample: {
            title: "Functional Data Processing Pipeline",
            code: `candidates = [\n    {"name": "Devina", "score": 92, "active": True},\n    {"name": "Marcus", "score": 78, "active": False},\n    {"name": "Elena",  "score": 96, "active": True},\n    {"name": "Tariq",  "score": 85, "active": True},\n]\n\n# 1. Custom sort descending by score using lambda\nby_score = sorted(candidates, key=lambda c: c["score"], reverse=True)\nprint("Top Candidate:", by_score[0]["name"])\n\n# 2. Filter active candidates using lambda\nactive_cands = list(filter(lambda c: c["active"], candidates))\nprint(f"Active count : {len(active_cands)}")\n\n# 3. Aggregation with any() and all()\nall_passed = all(c["score"] >= 70 for c in candidates)\nhas_elite  = any(c["score"] >= 95 for c in candidates)\nprint(f"All passed (>=70) : {all_passed}")\nprint(f"Has elite  (>=95) : {has_elite}")`,
            explanation: "Combines `sorted` with lambda key, `filter`, and boolean aggregation with `all` and `any`.",
          },
          output: `Top Candidate: Elena\nActive count : 3\nAll passed (>=70) : True\nHas elite  (>=95) : True`,
          howItWorks: [
            "`lambda` creates a function object in memory with `__name__ = '<lambda>'`.",
            "`sorted()` evaluates the `key` lambda on each element once, producing a decorate-sort-undecorate algorithm (Timsort).",
            "`all()` and `any()` short-circuit on the first element that determines the boolean outcome.",
          ],
          practicalUse:
            "Sorting complex dictionaries/objects, sorting database records in memory, and fast predicate validation.",
          commonMistakes: [
            "Overusing lambdas for complex logic. If a lambda requires multiple statements or is hard to read, use a standard `def` function.",
            "Assigning a lambda to a variable (`f = lambda x: ...`). PEP 8 explicitly recommends `def f(x): return ...` instead.",
          ],
          interviewTips:
            "Know how `sorted()` works with the `key` argument. In technical interviews, sorting complex objects with `key=lambda x: (x.priority, -x.timestamp)` is an indispensable pattern.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Lambdas",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary syntactic restriction of a Python lambda function?",
              options: [
                "It can only contain a single expression and cannot contain statements like return, if-else blocks, or loops",
                "It cannot accept more than 2 arguments",
                "It can only return integer values",
                "It cannot be passed into other functions",
              ],
              answer: "It can only contain a single expression and cannot contain statements like return, if-else blocks, or loops",
              explanation: "Lambdas are restricted to a single expression that is automatically evaluated and returned.",
            },
          ],
          relatedTopics: ["Functions, *args, **kwargs & Scope", "Modules, Packages & Virtual Environments"],
        },
        {
          id: "py-modules-packages",
          title: "Modules, Packages & Standard Library",
          slug: "python-modules-packages",
          aliases: ["modules", "packages", "import", "pip", "venv", "virtual-environment"],
          keywords: ["import", "sys", "os", "math", "pip", "requirements.txt", "__name__"],
          courseId: "python",
          moduleId: "py-mod-functions",
          moduleTitle: "Functions, Scoping & Modules",
          level: "Intermediate",
          order: 13,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Functions, *args, **kwargs & Scope"],
          objectives: [
            "Structure modular code across multiple `.py` files and organize directories into packages with `__init__.py`",
            "Understand Python's module resolution path (`sys.path`) and use `import` vs `from ... import`",
            "Master `if __name__ == '__main__':` boilerplate, pip dependency management, and virtual environments (`venv`)",
          ],
          keyTakeaways: [
            "Every `.py` file is a module; a directory containing `__init__.py` (or namespace package) is a package",
            "`if __name__ == '__main__':` ensures script code runs only when executed directly, not when imported",
            "Always isolate project dependencies using virtual environments (`python -m venv venv`)",
          ],
          explanation:
            "As applications grow, modularity is essential. In Python, every Python file is a module. When you `import math`, Python searches the directories in `sys.path`, executes the module once, and caches it in `sys.modules`. A package is a directory holding multiple modules. Crucially, every module has a special built-in variable `__name__`. When run directly from the terminal, `__name__` is set to `'__main__'`. When imported by another file, `__name__` equals the module's file name. Virtual environments (`venv`) isolate third-party packages installed via `pip`, preventing global version conflicts.",
          intuition:
            "Imagine a workshop with specialized toolboxes. Instead of dumping every hammer, screwdriver, and drill onto one workbench, you keep plumbing tools in one box and electrical in another. When working on pipes, you grab just the plumbing kit (`import plumbing`).",
          syntax: `# Module import syntax\nimport math\nfrom datetime import datetime, timezone\nimport numpy as np\n\n# Boilerplate for executable scripts\nif __name__ == "__main__":\n    print("Running as main script!")`,
          codeExample: {
            title: "Standard Library Utility Demonstration",
            code: `import os\nimport sys\nimport math\nfrom datetime import datetime, timezone\n\nprint("Current Working Dir :", os.getcwd())\nprint("Python Executable   :", sys.executable)\nprint("Square root of 144  :", math.isqrt(144))\n\n# Timezone-aware UTC timestamp\nnow_utc = datetime.now(timezone.utc)\nprint("UTC Timestamp ISO   :", now_utc.isoformat())\n\n# Execution context check\nif __name__ == "__main__":\n    print("[STATUS] Module executed directly as entrypoint")`,
            explanation: "Leverages standard library modules `os`, `sys`, `math`, and `datetime` with `__name__` inspection.",
          },
          output: `Current Working Dir : T:\\Projects\\careerforge-ai\nPython Executable   : C:\\Python312\\python.exe\nSquare root of 144  : 12\nUTC Timestamp ISO   : 2026-09-28T11:45:00.000000+00:00\n[STATUS] Module executed directly as entrypoint`,
          howItWorks: [
            "`import module` checks `sys.modules` cache first.",
            "If uncached, it searches `sys.path` (current directory, `PYTHONPATH`, standard library, site-packages).",
            "The file is compiled to bytecode and executed in its own module namespace.",
            "The resulting namespace object is bound to the import identifier and cached in `sys.modules`.",
          ],
          practicalUse:
            "Project architecture, microservice separation of concerns, managing third-party libraries (FastAPI, Pytest, Pydantic), and environment isolation.",
          commonMistakes: [
            "Naming your file the same as a standard library module (e.g. naming your test file `math.py` or `random.py`), which shadow standard modules and causes `AttributeError`.",
            "Using wildcard imports `from module import *`, which pollutes namespaces and creates name collisions.",
          ],
          interviewTips:
            "Explain why `if __name__ == '__main__':` is necessary: it allows a file to serve both as a reusable module providing functions and classes, and as a runnable command-line tool without executing unintended code upon import.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Modules",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the value of __name__ when a Python file is run directly from the command line?",
              options: ["'__main__'", "'__root__'", "The file's name", "None"],
              answer: "'__main__'",
              explanation: "When run directly, the Python interpreter assigns the string `'__main__'` to the special `__name__` variable.",
            },
          ],
          relatedTopics: ["Functions, *args, **kwargs & Scope", "Lists & Dynamic Arrays"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 5: BUILT-IN DATA STRUCTURES & COLLECTIONS
    // ------------------------------------------------------------------------
    {
      id: "py-mod-collections",
      number: 5,
      level: "Intermediate",
      title: "Built-in Data Structures & Collections",
      description: "Lists, tuples, dictionaries, sets, dynamic array mechanics, and comprehension pipelines.",
      lessons: [
        {
          id: "py-lists",
          title: "Lists & Dynamic Array Operations",
          slug: "python-lists",
          aliases: ["lists", "arrays", "append", "pop", "list-methods"],
          keywords: ["dynamic array", "append", "pop", "insert", "remove", "extend", "slicing"],
          courseId: "python",
          moduleId: "py-mod-collections",
          moduleTitle: "Built-in Data Structures & Collections",
          level: "Intermediate",
          order: 14,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Functions, Scoping & Modules"],
          objectives: [
            "Understand how Python lists are implemented under the hood as dynamic arrays of pointers",
            "Master list manipulation methods: `.append()`, `.extend()`, `.pop()`, `.insert()`, and `.sort()`",
            "Analyze Big-O time complexities of list operations (O(1) amortized append vs O(N) insert/pop at index 0)",
          ],
          keyTakeaways: [
            "Lists are mutable, ordered sequences implemented as dynamic contiguous arrays of object references",
            "Appending and popping from the end is O(1) amortized time; inserting or deleting at index 0 is O(N)",
            "Use slicing `list[:]` or `list.copy()` to create shallow copies instead of aliasing references",
          ],
          explanation:
            "A Python list is a mutable, ordered sequence of heterogeneous elements. Under the hood in CPython, a list is implemented as a dynamic array of pointers (`PyObject**`). When elements are appended and the array reaches capacity, Python over-allocates extra memory slots (using an over-allocation growth pattern) so that appending has an amortized time complexity of $O(1)$. Accessing by index (`lst[i]`) is $O(1)$. However, inserting or removing elements at the front (`lst.insert(0, val)` or `lst.pop(0)`) shifts every subsequent memory pointer, running in $O(N)$ linear time.",
          intuition:
            "Think of a row of lockers. Finding locker #5 is instantaneous ($O(1)$). Adding a locker at the very end is easy. But inserting a new locker at position #0 requires sliding every single existing locker one slot down the hallway ($O(N)$).",
          syntax: `items = ["React", "Python"]\n\n# Adding elements\nitems.append("SQL")         # O(1) amortized\nitems.extend(["Docker", "AWS"]) # O(K)\n\n# Removing elements\nlast = items.pop()          # O(1) from end\nfirst = items.pop(0)        # O(N) shifts all elements`,
          codeExample: {
            title: "List Operations and Reference Copying",
            code: `# Original candidate stack\nprimary_skills = ["Python", "SQL", "FastAPI"]\n\n# 1. Modifying elements\nprimary_skills.append("PostgreSQL")\nprimary_skills.extend(["Redis", "Docker"])\nprint("Skills count:", len(primary_skills))\n\n# 2. Shallow copy vs reference\naliased_skills = primary_skills      # Same memory reference\ncopied_skills = primary_skills.copy() # Independent copy\n\nprimary_skills.append("Kubernetes")\nprint(f"Aliased list length: {len(aliased_skills)} (ref mutated)")\nprint(f"Copied list length : {len(copied_skills)} (safe copy)")\n\n# 3. Sorting in-place vs sorted()\nprimary_skills.sort()  # In-place Timsort\nprint("Alphabetical Skills :", primary_skills)`,
            explanation: "Shows how `.copy()` prevents unintended mutations when altering shared lists.",
          },
          output: `Skills count: 6\nAliased list length: 7 (ref mutated)\nCopied list length : 6 (safe copy)\nAlphabetical Skills : ['Docker', 'FastAPI', 'Kubernetes', 'PostgreSQL', 'Python', 'Redis', 'SQL']`,
          howItWorks: [
            "CPython allocates a contiguous block of memory pointers.",
            "Appending appends the object reference to the next vacant slot.",
            "If capacity is exceeded, Python allocates a new larger block (~1.125x growth factor) and moves pointers.",
            "`pop()` from index -1 simply decrements the logical size pointer in O(1) time.",
          ],
          practicalUse:
            "Managing ordered items, queuing tasks, storing search results, and maintaining dynamic stacks.",
          commonMistakes: [
            "Using `lst.pop(0)` in a while loop to implement a FIFO queue. This turns your loop into an O(N^2) disaster! Use `collections.deque` with `popleft()` for O(1) FIFO queues.",
            "Confusing `lst.sort()` (mutates in-place, returns `None`) with `sorted(lst)` (returns a new list, leaves original untouched).",
          ],
          interviewTips:
            "Always be ready to state the time complexity of Python list operations: indexing is O(1), append is O(1) amortized, insert/delete at index 0 is O(N), search `val in lst` is O(N).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Lists",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the time complexity of inserting an item at the beginning of a Python list (lst.insert(0, item))?",
              options: ["O(N) linear time", "O(1) constant time", "O(log N)", "O(N^2)"],
              answer: "O(N) linear time",
              explanation: "Inserting at index 0 forces every subsequent pointer in the dynamic array to be shifted to the right by one position.",
            },
          ],
          relatedTopics: ["Tuples & Immutability", "Dictionaries & Hash Tables"],
        },
        {
          id: "py-tuples",
          title: "Tuples & Immutability",
          slug: "python-tuples",
          aliases: ["tuples", "immutable-sequences", "unpacking"],
          keywords: ["tuple", "immutable", "unpacking", "hashable", "namedtuple"],
          courseId: "python",
          moduleId: "py-mod-collections",
          moduleTitle: "Built-in Data Structures & Collections",
          level: "Intermediate",
          order: 15,
          duration: "15 min",
          difficulty: "Intermediate",
          prerequisites: ["Lists & Dynamic Array Operations"],
          objectives: [
            "Understand why tuples are immutable and when to choose tuples over lists",
            "Master tuple unpacking (`a, b = coords`) and extended unpacking (`first, *rest = items`)",
            "Leverage tuples as hashable keys in dictionaries and elements in sets",
          ],
          keyTakeaways: [
            "Tuples are immutable ordered sequences defined with parentheses `(1, 2)` or commas `1, 2`",
            "Because tuples are immutable, they are hashable (if their elements are hashable) and can be dictionary keys",
            "Tuples consume less memory and have faster creation time than lists due to CPython memory caching",
          ],
          explanation:
            "A tuple is an immutable sequence in Python. Once instantiated, its elements cannot be added, removed, or replaced. While lists are intended for homogeneous collections of dynamic size, tuples are traditionally used for heterogeneous records of fixed structure (e.g. database rows, coordinates, function return tuples). Because of immutability, tuples containing only immutable objects are hashable, making them valid dictionary keys or set members. Tuples also support elegant unpacking syntax.",
          intuition:
            "A list is a shopping cart where you can toss in or remove items as you walk the aisles. A tuple is a stamped passport entry: once stamped with date and country, it cannot be edited or altered without invalidating the record.",
          syntax: `# Tuple creation\npoint = (10, 20)\nsingle = (42,)  # Note the trailing comma!\n\n# Unpacking\nx, y = point\n\n# Extended unpacking\nhead, *tail = [1, 2, 3, 4, 5]  # head=1, tail=[2, 3, 4, 5]`,
          codeExample: {
            title: "Tuple Unpacking and Dictionary Keys",
            code: `# Function returning multiple values as a tuple\ndef get_geo_coordinates(city):\n    locations = {\n        "San Francisco": (37.7749, -122.4194),\n        "New York": (40.7128, -74.0060),\n        "London": (51.5074, -0.1278),\n    }\n    return locations.get(city, (0.0, 0.0))\n\n# Unpacking return tuple cleanly\nlat, lng = get_geo_coordinates("San Francisco")\nprint(f"SF Coordinates -> Latitude: {lat}, Longitude: {lng}")\n\n# Using tuples as dictionary keys (compound keys)\ngrid_data = {\n    (0, 0): "Origin Hub",\n    (1, 2): "Cluster Node A",\n    (3, 5): "Gateway B",\n}\nprint("Node at (1, 2):", grid_data[(1, 2)])`,
            explanation: "Tuples are hashable and can serve as compound coordinates in dictionary lookups.",
          },
          output: `SF Coordinates -> Latitude: 37.7749, Longitude: -122.4194\nNode at (1, 2): Cluster Node A`,
          howItWorks: [
            "CPython allocates a fixed-size memory block for tuples without extra growth overhead.",
            "Small tuples (size <= 20) are cached in a free list to avoid OS memory allocation overhead.",
            "Unpacking executes `UNPACK_SEQUENCE` bytecode, pushing elements to the evaluation stack.",
          ],
          practicalUse:
            "Returning multiple values from functions, database row representations, multi-dimensional grid coordinates, and preventing accidental data modifications.",
          commonMistakes: [
            "Attempting to create a single-element tuple without a comma: `(5)` is an integer in parentheses; `(5,)` is a single-element tuple!",
            "Assuming a tuple containing a list is completely immutable. While the tuple reference cannot change, the internal list can still be mutated (`t[0].append(1)` works and mutates the list!).",
          ],
          interviewTips:
            "When asked why tuples exist alongside lists, give three reasons: 1) Immutability guarantees data safety, 2) Tuples are hashable and can be dictionary keys, 3) Tuples have lower memory overhead and faster creation speed.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Tuples",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the type of x = (42)?",
              options: ["int", "tuple", "list", "error"],
              answer: "int",
              explanation: "Parentheses without a trailing comma evaluate as mathematical grouping. To create a 1-element tuple, you must write `(42,)`.",
            },
          ],
          relatedTopics: ["Lists & Dynamic Array Operations", "Dictionaries & Hash Tables"],
        },
        {
          id: "py-dictionaries",
          title: "Dictionaries & Hash Tables",
          slug: "python-dictionaries",
          aliases: ["dictionaries", "dicts", "hashmap", "key-value", "hash-table"],
          keywords: ["hash", "keys", "values", "items", "get", "setdefault", "O(1)"],
          courseId: "python",
          moduleId: "py-mod-collections",
          moduleTitle: "Built-in Data Structures & Collections",
          level: "Intermediate",
          order: 16,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Tuples & Immutability"],
          objectives: [
            "Understand how Python dictionaries use compact hash tables for average O(1) key lookups",
            "Master safe retrieval with `.get()` and `.setdefault()` to prevent `KeyError`",
            "Iterate over keys, values, and `(key, value)` tuples using `.items()`",
          ],
          keyTakeaways: [
            "Dictionaries (`dict`) store key-value mappings with average O(1) lookup, insertion, and deletion",
            "Keys must be hashable and immutable (strings, numbers, tuples without mutable contents)",
            "Since Python 3.7, dictionaries are officially guaranteed to preserve insertion order",
          ],
          explanation:
            "A dictionary (`dict`) is Python's built-in associative mapping type. Under the hood, Python dictionaries are implemented as highly optimized compact hash tables. When a key is looked up or inserted, Python computes its hash using `hash(key)`. The hash determines the bucket index. If two keys produce the same hash index (a collision), Python uses open addressing with perturbation to find an empty slot. Since Python 3.6+, dictionaries use a two-array compact representation that preserves insertion order while reducing memory usage by up to 25%.",
          intuition:
            "Think of a coat check room. Instead of checking 500 coats one-by-one to find yours, you are handed claim ticket #42. The attendant walks directly to hook #42 in one second ($O(1)$) and hands you your coat.",
          syntax: `profile = {"name": "Devina", "role": "Senior Engineer"}\n\n# Safe access\nscore = profile.get("score", 0)  # Default 0 if missing\n\n# Iterating entries\nfor key, value in profile.items():\n    print(f"{key}: {value}")\n\n# Dictionary merging (Python 3.9+)\nmerged = profile | {"status": "active"}`,
          codeExample: {
            title: "Frequency Counting and Safe Key Access",
            code: `skills = ["Python", "React", "Python", "SQL", "React", "Python", "Docker"]\n\n# 1. Building a frequency counter\nskill_counts = {}\nfor skill in skills:\n    skill_counts[skill] = skill_counts.get(skill, 0) + 1\n\nprint("Skill Demand Frequency:")\nfor skill, count in skill_counts.items():\n    print(f"  • {skill:<10}: {count} occurrences")\n\n# 2. Modern dict merge operator (| in Python 3.9+)\ndefaults = {"theme": "dark", "notifications": True, "page_size": 20}\nuser_pref = {"theme": "light", "page_size": 50}\nfinal_settings = defaults | user_pref\nprint("\\nActive Settings:", final_settings)`,
            explanation: "Demonstrates `.get(k, 0)` frequency counting and the Python 3.9+ dictionary union operator `|`.",
          },
          output: `Skill Demand Frequency:\n  • Python    : 3 occurrences\n  • React     : 2 occurrences\n  • SQL       : 1 occurrences\n  • Docker    : 1 occurrences\n\nActive Settings: {'theme': 'light', 'notifications': True, 'page_size': 50}`,
          howItWorks: [
            "CPython calls `hash(key)` to generate a 64-bit integer hash.",
            "It computes an index in an indices array pointing to an entries table containing `[hash, key, value]`.",
            "If the key matches (`==`), the value is retrieved in O(1) time.",
            "If a key is missing, `.get()` returns the fallback default instead of raising `KeyError`.",
          ],
          practicalUse:
            "JSON serialization/deserialization, database caching, routing tables, configurations, and index maps.",
          commonMistakes: [
            "Attempting to use a mutable object (like a list or dict) as a dictionary key: `d[[1, 2]] = 'val'` raises `TypeError: unhashable type: 'list'`.",
            "Directly accessing missing keys with `d['missing']` without checking `in` or using `.get()`, causing unexpected `KeyError` crashes in production.",
          ],
          interviewTips:
            "A standard question: 'What is the average and worst-case time complexity of dictionary lookups?' Answer: Average O(1), worst-case O(N) when severe hash collisions force quadratic probing across all slots.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Dictionaries",
          codingTopic: "python",
          quickCheck: [
            {
              question: "Which of the following can NOT be used as a dictionary key in Python?",
              options: [
                "A list: ['admin', 'user']",
                "A tuple: (1, 2)",
                "A string: 'auth_token'",
                "An integer: 404",
              ],
              answer: "A list: ['admin', 'user']",
              explanation: "Lists are mutable and therefore unhashable. Dictionary keys must be hashable and immutable.",
            },
          ],
          relatedTopics: ["Lists & Dynamic Array Operations", "Sets & Mathematical Set Operations"],
        },
        {
          id: "py-sets",
          title: "Sets & Mathematical Set Operations",
          slug: "python-sets",
          aliases: ["sets", "set-theory", "union", "intersection", "difference"],
          keywords: ["set", "frozenset", "union", "intersection", "difference", "symmetric_difference", "deduplication"],
          courseId: "python",
          moduleId: "py-mod-collections",
          moduleTitle: "Built-in Data Structures & Collections",
          level: "Intermediate",
          order: 17,
          duration: "15 min",
          difficulty: "Intermediate",
          prerequisites: ["Dictionaries & Hash Tables"],
          objectives: [
            "Understand sets as unordered collections of unique, hashable elements",
            "Perform mathematical set operations: Union (`|`), Intersection (`&`), Difference (`-`), and Symmetric Difference (`^`)",
            "Deduplicate collections in O(N) time and perform ultra-fast O(1) membership checks",
          ],
          keyTakeaways: [
            "Sets enforce uniqueness: duplicates are automatically discarded upon insertion",
            "Membership testing (`x in my_set`) runs in average O(1) time versus O(N) for lists",
            "Mathematical operators: `&` (intersection), `|` (union), `-` (difference), `^` (symmetric difference)",
          ],
          explanation:
            "A Python `set` is an unordered collection of unique, hashable elements. Internally, a set is implemented as a hash table with empty value slots (keys only). Because it relies on hash lookups, testing membership (`x in my_set`) executes in average $O(1)$ constant time, compared to $O(N)$ linear scans for lists. Sets provide built-in operators for standard mathematical set operations: Union (`a | b`), Intersection (`a & b`), Difference (`a - b`), and Symmetric Difference (`a ^ b`).",
          intuition:
            "Imagine an exclusive VIP party with a bouncer holding a guest list. You cannot enter twice (uniqueness). When you state your name, the bouncer checks off your name instantly on their digital pad ($O(1)$).",
          syntax: `s1 = {1, 2, 3}\ns2 = {3, 4, 5}\n\n# Set operations\nunion = s1 | s2         # {1, 2, 3, 4, 5}\ninter = s1 & s2         # {3}\ndiff  = s1 - s2         # {1, 2}\nsym   = s1 ^ s2         # {1, 2, 4, 5}`,
          codeExample: {
            title: "Candidate Skill Gap Analysis Using Set Mathematics",
            code: `required_skills = {"Python", "SQL", "Docker", "FastAPI", "PostgreSQL"}\ncandidate_skills = {"Python", "SQL", "JavaScript", "HTML"}\n\n# 1. Matching skills (Intersection: &)\nmatching = candidate_skills & required_skills\nprint("Matching Competencies :", matching)\n\n# 2. Skill gaps (Difference: -)\nmissing = required_skills - candidate_skills\nprint("Skill Gaps to Master  :", missing)\n\n# 3. Fast O(1) membership vs O(N) list\nforbidden_roles = {"blocked", "suspended", "spam"}\nstatus = "active"\nprint("Is user permitted?    :", status not in forbidden_roles)`,
            explanation: "Uses set difference (`-`) and intersection (`&`) to perform instant skill gap analysis.",
          },
          output: `Matching Competencies : {'SQL', 'Python'}\nSkill Gaps to Master  : {'PostgreSQL', 'Docker', 'FastAPI'}\nIs user permitted?    : True`,
          howItWorks: [
            "Elements are hashed via `hash(element)` and placed into hash table slots.",
            "Duplicate elements collide and overwrite the existing slot, guaranteeing uniqueness.",
            "Set operations execute in C using low-level bitmask and bucket comparisons.",
          ],
          practicalUse:
            "Deduplicating lists (`list(set(items))`), permissions checking, finding common friends/followers, and computing delta diffs between datasets.",
          commonMistakes: [
            "Attempting to create an empty set with `{}`. In Python, `{}` creates an empty dictionary! Use `set()` for an empty set.",
            "Placing mutable objects like lists inside a set, triggering `TypeError: unhashable type: 'list'`.",
          ],
          interviewTips:
            "Whenever you hear 'find common elements between two lists' or 'remove duplicates', immediately think of `set`. It turns an O(N^2) nested loop into an O(N) solution.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Sets",
          codingTopic: "python",
          quickCheck: [
            {
              question: "How do you create an empty set in Python?",
              options: ["set()", "{}", "set([]) only", "empty_set()"],
              answer: "set()",
              explanation: "`{}` creates an empty dictionary. `set()` creates an empty set.",
            },
          ],
          relatedTopics: ["Dictionaries & Hash Tables", "List, Dict & Set Comprehensions"],
        },
        {
          id: "py-comprehensions",
          title: "List, Dictionary & Set Comprehensions",
          slug: "python-comprehensions",
          aliases: ["comprehensions", "list-comprehension", "dict-comprehension", "set-comprehension"],
          keywords: ["comprehension", "mapping", "filtering", "nested", "idiomatic"],
          courseId: "python",
          moduleId: "py-mod-collections",
          moduleTitle: "Built-in Data Structures & Collections",
          level: "Intermediate",
          order: 18,
          duration: "15 min",
          difficulty: "Intermediate",
          prerequisites: ["Sets & Mathematical Set Operations"],
          objectives: [
            "Construct idiomatic list comprehensions combining mapping expressions and conditional filters",
            "Create dictionary comprehensions (`{k: v for ...}`) and set comprehensions (`{x for ...}`)",
            "Recognize when comprehensions improve readability versus when a traditional loop is preferable",
          ],
          keyTakeaways: [
            "Comprehensions provide concise syntax for creating collections from existing iterables: `[expr for item in seq if cond]`",
            "Comprehensions execute in C bytecode loops, running significantly faster than manual `.append()` loops",
            "Avoid overly complex nested comprehensions to maintain readability and adhere to PEP 8",
          ],
          explanation:
            "Comprehensions are one of Python's most beloved features, allowing you to construct new lists, sets, and dictionaries from existing iterables with expressive, declarative syntax. Instead of declaring an empty list, writing a `for` loop, indenting an `if` check, and calling `.append()`, a comprehension bundles mapping and filtering into a single line. Because comprehensions execute at C speed using optimized `LIST_APPEND` bytecode instructions, they run up to 30% faster than manual python loops.",
          intuition:
            "Think of an assembly line. Instead of a worker picking an item, inspecting it, walking to a side table, altering it, and walking back, a smart robotic arm filters and transforms items in one smooth fluid motion.",
          syntax: `# List comprehension\nsquares = [x**2 for x in range(10) if x % 2 == 0]\n\n# Dict comprehension\nscore_map = {c["name"]: c["score"] for c in candidates}\n\n# Set comprehension\nunique_lengths = {len(w) for w in ["apple", "pear", "banana"]}`,
          codeExample: {
            title: "Data Transformation Pipeline with Comprehensions",
            code: `raw_scores = [\n    {"id": "c1", "name": "Devina Nair", "score": 94},\n    {"id": "c2", "name": "Marcus Vance", "score": 68},\n    {"id": "c3", "name": "Elena Rostova", "score": 98},\n    {"id": "c4", "name": "Tariq Mansoor", "score": 88},\n]\n\n# 1. Filter and map with List Comprehension\nhonor_roll = [c["name"].upper() for c in raw_scores if c["score"] >= 90]\nprint("Honor Roll (>=90):", honor_roll)\n\n# 2. Key-Value mapping with Dict Comprehension\nid_to_score = {c["id"]: c["score"] for c in raw_scores}\nprint("Candidate Score Map:", id_to_score)\n\n# 3. Conditional expression inside comprehension\nstatus_labels = [\n    f"{c['name']}: {'PASS' if c['score'] >= 75 else 'FAIL'}"\n    for c in raw_scores\n]\nprint("Status Outcomes    :", status_labels)`,
            explanation: "Demonstrates filtering, uppercase mapping, dictionary comprehension, and ternary expressions inside comprehensions.",
          },
          output: `Honor Roll (>=90): ['DEVINA NAIR', 'ELENA ROSTOVA']\nCandidate Score Map: {'c1': 94, 'c2': 68, 'c3': 98, 'c4': 88}\nStatus Outcomes    : ['Devina Nair: PASS', 'Marcus Vance: FAIL', 'Elena Rostova: PASS', 'Tariq Mansoor: PASS']`,
          howItWorks: [
            "Python compiles the comprehension into a dedicated code object with a localized scope.",
            "The iterable is consumed sequentially without invoking the Python-level `append()` method.",
            "Items satisfying the `if` guard are emitted directly into the pre-sized internal buffer.",
          ],
          practicalUse:
            "Extracting specific fields from database models, data normalization, filtering configuration lists, and sanitizing input batches.",
          commonMistakes: [
            "Writing deeply nested comprehensions with 3+ loops; these become unreadable 'code golf'. If it requires more than 2 clauses, write a standard loop.",
            "Using a list comprehension when you only need to iterate once; use a generator expression `(x for x in ...)` instead to save memory.",
          ],
          interviewTips:
            "In interviews, comprehensions demonstrate fluency in idiomatic Python. Know the difference between a filter condition at the end (`[x for x in items if cond]`) versus an if-else mapping expression at the beginning (`[x if cond else y for x in items]`).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Comprehensions",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the output of [x * 2 for x in [1, 2, 3, 4] if x % 2 == 0]?",
              options: ["[4, 8]", "[2, 4, 6, 8]", "[2, 6]", "[4]"],
              answer: "[4, 8]",
              explanation: "Even numbers are 2 and 4. Multiplying each by 2 produces `[4, 8]`.",
            },
          ],
          relatedTopics: ["Sets & Mathematical Set Operations", "Exception Handling with Try-Except-Finally"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 6: ERROR HANDLING & FILE I/O
    // ------------------------------------------------------------------------
    {
      id: "py-mod-io",
      number: 6,
      level: "Intermediate",
      title: "Error Handling & File I/O",
      description: "Robust exception handling, custom exceptions, file persistence, JSON manipulation, and context managers.",
      lessons: [
        {
          id: "py-exceptions",
          title: "Exception Handling with Try-Except-Finally",
          slug: "python-exceptions",
          aliases: ["exceptions", "try-except", "error-handling", "raise", "custom-exceptions"],
          keywords: ["try", "except", "finally", "else", "raise", "traceback", "Exception"],
          courseId: "python",
          moduleId: "py-mod-io",
          moduleTitle: "Error Handling & File I/O",
          level: "Intermediate",
          order: 19,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["List, Dict & Set Comprehensions"],
          objectives: [
            "Handle runtime exceptions gracefully using `try`, `except`, `else`, and `finally` blocks",
            "Catch specific exceptions (`ValueError`, `KeyError`, `FileNotFoundError`) and inspect exception messages",
            "Raise exceptions explicitly with `raise` and construct custom domain exception hierarchies",
          ],
          keyTakeaways: [
            "Never use bare `except:` as it silences critical signals like `KeyboardInterrupt` and `SystemExit`",
            "The `else` block runs only if no exception occurred; `finally` runs unconditionally for cleanup",
            "Create domain exceptions by subclassing `Exception` (`class ValidationError(Exception): pass`)",
          ],
          explanation:
            "Errors in Python are represented as exception objects. When an error occurs, an exception is raised, unwinding the call stack until an enclosing `except` block catches it. Python follows the EAFP philosophy: 'Easier to Ask for Forgiveness than Permission'—meaning it is preferred to attempt an operation inside a `try` block and handle exceptions rather than writing dozens of preemptive `if` checks. The full exception handling construct consists of `try` (code to attempt), `except` (error handlers), `else` (runs if zero errors occurred), and `finally` (always runs for resource cleanup).",
          intuition:
            "Think of a trapeze circus act. The `try` block is the aerial flip. The `except` block is the safety net that catches the acrobat if they slip. The `finally` block is packing up the tent at midnight regardless of whether the stunt succeeded or failed.",
          syntax: `try:\n    result = 10 / divisor\nexcept ZeroDivisionError as err:\n    print(f"Cannot divide by zero: {err}")\nexcept (ValueError, TypeError) as err:\n    print(f"Invalid input: {err}")\nelse:\n    print("Calculation successful!")\nfinally:\n    print("Cleanup actions executed")`,
          codeExample: {
            title: "Production Custom Exception and Validation Handler",
            code: `# Custom domain exception hierarchy\nclass CareerForgeError(Exception):\n    """Base application exception."""\n    pass\n\nclass InvalidScoreError(CareerForgeError):\n    def __init__(self, score, message="Score must be between 0 and 100"):\n        self.score = score\n        super().__init__(f"{message} (received: {score})")\n\ndef record_assessment(candidate_id, score):\n    try:\n        if not isinstance(score, (int, float)):\n            raise TypeError("Score must be numeric")\n        if score < 0 or score > 100:\n            raise InvalidScoreError(score)\n        return {"candidate": candidate_id, "score": score, "status": "SAVED"}\n    except InvalidScoreError as err:\n        print(f"[DOMAIN ERROR] {err}")\n        return {"candidate": candidate_id, "status": "REJECTED"}\n    finally:\n        print(f"[AUDIT LOG] Assessment attempt logged for {candidate_id}")\n\nprint("Attempt 1:", record_assessment("cand_101", 95))\nprint("Attempt 2:", record_assessment("cand_102", 150))`,
            explanation: "Demonstrates raising custom domain exceptions and executing audit logs in the `finally` block.",
          },
          output: `[AUDIT LOG] Assessment attempt logged for cand_101\nAttempt 1: {'candidate': 'cand_101', 'score': 95, 'status': 'SAVED'}\n[DOMAIN ERROR] Score must be between 0 and 100 (received: 150)\n[AUDIT LOG] Assessment attempt logged for cand_102\nAttempt 2: {'candidate': 'cand_102', 'status': 'REJECTED'}`,
          howItWorks: [
            "An exception triggers stack unwinding, searching frame-by-frame for a matching `except` clause.",
            "If caught, control transfers to the handler block with the exception instance bound to `err`.",
            "If no error occurs, the optional `else` block executes.",
            "The `finally` block executes unconditionally, even if `return` was called inside `try` or `except`.",
          ],
          practicalUse:
            "API error responses (returning HTTP 400/404 instead of crashing with HTTP 500), file handle cleanup, and database transaction rollback.",
          commonMistakes: [
            "Writing bare `except: pass`, which silently hides bugs, syntax mistakes, and keyboard termination (`Ctrl+C`). Always catch specific exceptions!",
            "Modifying return values in `finally`: a `return` in a `finally` block overrides any return or exception from `try`!",
          ],
          interviewTips:
            "Explain Python's EAFP ('Easier to Ask for Forgiveness than Permission') vs LBYL ('Look Before You Leap'). In Python, `try/except` is fast and idiomatic because entering a `try` block has zero performance cost in modern Python (zero-cost exceptions).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Exceptions",
          codingTopic: "python",
          quickCheck: [
            {
              question: "When does the 'else' block of a try-except construct execute?",
              options: [
                "Only when no exception was raised in the try block",
                "When an exception occurs that wasn't caught",
                "On every execution",
                "Before the try block starts",
              ],
              answer: "Only when no exception was raised in the try block",
              explanation: "The `else` block executes only upon clean completion of the `try` block with zero exceptions.",
            },
          ],
          relatedTopics: ["List, Dict & Set Comprehensions", "File I/O & Context Managers"],
        },
        {
          id: "py-file-io",
          title: "File I/O & Context Managers (with open)",
          slug: "python-file-io",
          aliases: ["files", "file-io", "context-managers", "with-open", "json"],
          keywords: ["open", "read", "write", "with", "context-manager", "json", "pathlib"],
          courseId: "python",
          moduleId: "py-mod-io",
          moduleTitle: "Error Handling & File I/O",
          level: "Intermediate",
          order: 20,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Exception Handling with Try-Except-Finally"],
          objectives: [
            "Read, write, and append text and binary files using the `with open()` statement",
            "Understand the context manager protocol (`__enter__` and `__exit__`) and why it prevents file descriptor leaks",
            "Serialize and deserialize structured data with Python's built-in `json` module",
          ],
          keyTakeaways: [
            "Always use `with open(...) as f:` to guarantee files are closed immediately, even if exceptions occur",
            "Specify explicit encoding (`encoding='utf-8'`) to prevent cross-platform character corruption",
            "`json.dumps()` / `json.loads()` handle strings; `json.dump()` / `json.load()` handle file streams",
          ],
          explanation:
            "File handling allows applications to persist and retrieve state across sessions. In Python, files are opened with the `open()` function. Rather than manually calling `.close()` (which can be skipped if an error occurs), Python provides the `with` statement (Context Manager). Context managers adhere to PEP 343: entering the block calls `__enter__()`, and exiting the block unconditionally calls `__exit__()` to flush buffers and release the OS file descriptor. Python also provides the built-in `json` module to parse and write JSON data.",
          intuition:
            "Think of an automatic library book checkout scanner. When you step into the scanner booth (`with`), the gate unlocks. When you leave, the scanner logs the transaction and automatically locks the gate behind you (`__exit__`), guaranteeing no book is left unrecorded.",
          syntax: `# Context manager file reading\nwith open("data.txt", "r", encoding="utf-8") as f:\n    content = f.read()\n\n# JSON serialization\nimport json\nwith open("config.json", "w", encoding="utf-8") as f:\n    json.dump({"theme": "dark", "version": 2}, f, indent=2)`,
          codeExample: {
            title: "JSON State Persistence with Context Managers",
            code: `import json\nimport tempfile\nimport os\n\n# Sample learner data\nlearner_profile = {\n    "id": "cand_948",\n    "name": "Devina Nair",\n    "skills": ["Python", "FastAPI", "PostgreSQL"],\n    "score": 96.5,\n    "verified": True,\n}\n\n# Create a temporary file safely\nwith tempfile.NamedTemporaryFile(mode="w+", delete=False, encoding="utf-8", suffix=".json") as tmp:\n    temp_path = tmp.name\n    # 1. Write structured JSON\n    json.dump(learner_profile, tmp, indent=2)\n\ntry:\n    # 2. Read back from file\n    with open(temp_path, "r", encoding="utf-8") as f:\n        loaded_data = json.load(f)\n    \n    print("File read successfully!")\n    print(f"Learner Name : {loaded_data['name']}")\n    print(f"Top Skills   : {', '.join(loaded_data['skills'])}")\n    print(f"Verified     : {loaded_data['verified']}")\nfinally:\n    # Clean up temp file\n    if os.path.exists(temp_path):\n        os.remove(temp_path)`,
            explanation: "Demonstrates `with open()` writing JSON, reading it back, and safely cleaning up resources.",
          },
          output: `File read successfully!\nLearner Name : Devina Nair\nTop Skills   : Python, FastAPI, PostgreSQL\nVerified     : True`,
          howItWorks: [
            "`with open(...) as f` calls `open()`, returning a file stream object.",
            "The stream's `__enter__()` method returns the file handle bound to `f`.",
            "The block code executes line-by-line.",
            "Upon exit (normal or exception), `__exit__()` is called, closing the file and flushing OS buffers.",
          ],
          practicalUse:
            "Reading configuration files, logging application events, generating CSV reports, and storing local application state.",
          commonMistakes: [
            "Omitting `encoding='utf-8'`. On Windows, Python defaults to system codepages (like `cp1252`), causing unicode crashes on emojis or foreign characters.",
            "Opening files without `with`, causing file lock exhaustion in long-running web servers.",
          ],
          interviewTips:
            "Interviewers often ask how to create a custom context manager. Answer: implement `__enter__()` and `__exit__(exc_type, exc_val, exc_tb)`, or use the `@contextlib.contextmanager` decorator with `yield`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python File I/O",
          codingTopic: "python",
          quickCheck: [
            {
              question: "Why should you always use the 'with' statement when opening files in Python?",
              options: [
                "It automatically closes the file and releases system resources, even if an exception is raised",
                "It speeds up file reading by 10x using multi-threading",
                "It automatically encrypts the file on disk",
                "It prevents the file from ever being deleted",
              ],
              answer: "It automatically closes the file and releases system resources, even if an exception is raised",
              explanation: "The context manager protocol ensures `__exit__()` is invoked, guaranteeing file closure.",
            },
          ],
          relatedTopics: ["Exception Handling with Try-Except-Finally", "Classes, Objects & Dunder Methods"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 7: OBJECT-ORIENTED PROGRAMMING (OOP)
    // ------------------------------------------------------------------------
    {
      id: "py-mod-oop",
      number: 7,
      level: "Intermediate",
      title: "Object-Oriented Programming (OOP)",
      description: "Classes, instances, encapsulation, inheritance, polymorphism, and dunder magic methods.",
      lessons: [
        {
          id: "py-classes-oop",
          title: "Classes, Objects & Dunder Methods",
          slug: "oop",
          aliases: ["oop", "classes", "dunder", "__init__", "magic-methods"],
          keywords: ["class", "object", "__init__", "__str__", "__repr__", "self", "instance"],
          courseId: "python",
          moduleId: "py-mod-oop",
          moduleTitle: "Object-Oriented Programming (OOP)",
          level: "Intermediate",
          order: 21,
          duration: "25 min",
          difficulty: "Intermediate",
          prerequisites: ["File I/O & Context Managers"],
          objectives: [
            "Design cohesive classes with `__init__`, instance attributes, and methods",
            "Implement inheritance, method overriding, and `super()` cooperative calls",
            "Master essential dunder magic methods: `__str__`, `__repr__`, `__eq__`, and `__len__`",
          ],
          keyTakeaways: [
            "`self` explicitly references the active instance and must be the first parameter in instance methods",
            "`__init__` is the constructor initializer; `__str__` provides user-friendly text, and `__repr__` provides developer debug text",
            "Dunder methods enable custom objects to plug seamlessly into Python operators like `==`, `+`, and `len()`",
          ],
          explanation:
            "Python implements Object-Oriented Programming through classes that serve as blueprints for objects. The `__init__` constructor initializes instance attributes on `self` (the instance reference). Python supports single and multiple inheritance, using the C3 Linearization algorithm to determine Method Resolution Order (`cls.mro()`). Dunder (double-underscore) methods allow custom classes to integrate seamlessly with Python's built-in syntax: `__str__` for user-facing strings, `__repr__` for developer debugging, `__len__` for `len(obj)`, and `__eq__` for `==` comparisons.",
          intuition:
            "A class is like an architectural cookie cutter; instances are the actual cookies. Dunder methods are universal adapters that allow your custom cookie to plug directly into Python's built-in operators like `+`, `==`, and `print()`.",
          syntax: `class Candidate(User):\n    def __init__(self, name, role):\n        super().__init__(name)\n        self.role = role\n\n    def __repr__(self):\n        return f"Candidate(name={self.name!r}, role={self.role!r})"`,
          codeExample: {
            title: "Production Candidate Model with Dunder Methods",
            code: `class SkillBadge:\n    def __init__(self, name, level, score):\n        self.name = name\n        self.level = level\n        self.score = score  # 0 to 100\n    \n    def __repr__(self):\n        return f"SkillBadge('{self.name}', '{self.level}', {self.score})"\n    \n    def __str__(self):\n        return f"[{self.level.upper()}] {self.name} ({self.score}%)"\n    \n    def __eq__(self, other):\n        if not isinstance(other, SkillBadge):\n            return False\n        return self.name.lower() == other.name.lower() and self.score == other.score\n\nb1 = SkillBadge("Python", "Advanced", 95)\nb2 = SkillBadge("Python", "Advanced", 95)\n\nprint("String representation:", str(b1))\nprint("Developer repr:", repr(b1))\nprint("Value Equality (b1 == b2):", b1 == b2)`,
            explanation: "Overriding `__str__`, `__repr__`, and `__eq__` makes custom objects behave like native Python types.",
          },
          output: `String representation: [ADVANCED] Python (95%)\nDeveloper repr: SkillBadge('Python', 'Advanced', 95)\nValue Equality (b1 == b2): True`,
          howItWorks: [
            "Calling `SkillBadge(...)` invokes `__new__` to allocate memory, then `__init__` to initialize instance fields.",
            "`self` is passed implicitly as the first parameter pointing to the instance being acted upon.",
            "`super()` traverses the class hierarchy according to the MRO (Method Resolution Order).",
            "When `str(obj)` or `print(obj)` is called, Python dispatches to `obj.__str__()`.",
          ],
          practicalUse:
            "Domain modeling in Django ORM, SQLAlchemy models, service layers, and custom API error classes.",
          commonMistakes: [
            "Confusing class variables (shared across all instances) with instance variables defined on `self`.",
            "Forgetting `self` as the first parameter in instance method signatures.",
            "Implementing `__eq__` without checking `isinstance(other, CurrentClass)` first, leading to crashes when comparing against different types.",
          ],
          interviewTips:
            "Be ready to explain the difference between `__str__` and `__repr__`. `__str__` produces readable output intended for end users. `__repr__` produces an unambiguous string intended for debugging, ideally valid Python code that could recreate the object.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python OOP",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary difference between __str__ and __repr__ in Python?",
              options: [
                "__str__ is for informal, readable output for users; __repr__ is for unambiguous technical output for developers and debugging",
                "__str__ is private while __repr__ is public",
                "__repr__ can only be called inside unit tests",
                "__str__ returns bytes, whereas __repr__ returns a string",
              ],
              answer: "__str__ is for informal, readable output for users; __repr__ is for unambiguous technical output for developers and debugging",
              explanation: "`__str__` focuses on human readability; `__repr__` aims to be unambiguous and technical for debugging.",
            },
          ],
          relatedTopics: ["File I/O & Context Managers", "Inheritance, Polymorphism & super()"],
        },
        {
          id: "py-inheritance-oop",
          title: "Inheritance, Polymorphism & super()",
          slug: "python-inheritance-oop",
          aliases: ["inheritance", "polymorphism", "super", "mro", "abstract-classes"],
          keywords: ["inheritance", "subclass", "super", "polymorphism", "MRO", "abc", "abstract"],
          courseId: "python",
          moduleId: "py-mod-oop",
          moduleTitle: "Object-Oriented Programming (OOP)",
          level: "Intermediate",
          order: 22,
          duration: "20 min",
          difficulty: "Intermediate",
          prerequisites: ["Classes, Objects & Dunder Methods"],
          objectives: [
            "Implement single and multiple inheritance hierarchies cleanly",
            "Use `super()` to invoke parent constructors and methods cooperatively",
            "Understand Method Resolution Order (MRO) and apply abstract base classes with `abc.ABC`",
          ],
          keyTakeaways: [
            "`super().__init__()` calls the parent class constructor without hardcoding the parent's class name",
            "Polymorphism allows different subclasses to share an identical interface while implementing custom behavior",
            "Python resolves method calls using C3 Linearization MRO (inspected via `Class.mro()`)",
          ],
          explanation:
            "Inheritance allows a new class (subclass) to inherit attributes and methods from an existing class (parent class), promoting code reuse. Polymorphism allows subclasses to override inherited methods, presenting a unified interface while executing specialized logic. When calling parent methods, `super()` delegates to the next class in the Method Resolution Order (MRO). Python uses the C3 Linearization algorithm to calculate a deterministic resolution order even in complex multiple inheritance scenarios.",
          intuition:
            "Think of payment processing. A base class `PaymentProcessor` defines the action `process(amount)`. Subclasses `StripeProcessor`, `PayPalProcessor`, and `CryptoProcessor` all implement `process()`. Your checkout code calls `processor.process(total)` without caring which specific payment provider is active.",
          syntax: `class Employee(Person):\n    def __init__(self, name, emp_id):\n        super().__init__(name)\n        self.emp_id = emp_id\n\n    def get_role(self):\n        return "Employee"`,
          codeExample: {
            title: "Polymorphic Notification System with Abstract Base Class",
            code: `from abc import ABC, abstractmethod\n\nclass Notifier(ABC):\n    @abstractmethod\n    def send(self, recipient: str, message: str) -> bool:\n        """Abstract contract all notifiers must implement."""\n        pass\n\nclass EmailNotifier(Notifier):\n    def send(self, recipient: str, message: str) -> bool:\n        print(f"[EMAIL -> {recipient}]: {message}")\n        return True\n\nclass SlackNotifier(Notifier):\n    def send(self, recipient: str, message: str) -> bool:\n        print(f"[SLACK -> #{recipient}]: {message}")\n        return True\n\n# Polymorphic dispatch\nchannels = [EmailNotifier(), SlackNotifier()]\nfor ch in channels:\n    ch.send("eng-team", "Deployment pipeline succeeded!")`,
            explanation: "All notifiers adhere to the `Notifier` abstract contract, allowing caller code to treat them interchangeably.",
          },
          output: `[EMAIL -> eng-team]: Deployment pipeline succeeded!\n[SLACK -> #eng-team]: Deployment pipeline succeeded!`,
          howItWorks: [
            "`abc.ABC` registers the class as an abstract base class with metaclass `ABCMeta`.",
            "Subclasses must implement all `@abstractmethod` definitions or Python will reject instantiation with `TypeError`.",
            "Calls to `super()` inspect `self.__class__.__mro__` to identify the successor class.",
          ],
          practicalUse:
            "Building plugin systems, database abstraction layers, API client handlers, and notification dispatchers.",
          commonMistakes: [
            "Calling the parent class explicitly like `Parent.__init__(self)` instead of using `super().__init__()`. In multiple inheritance, explicit calls cause duplicate invocations!",
            "Creating deep inheritance hierarchies (4+ levels). Prefer composition ('has-a') over inheritance ('is-a') whenever possible.",
          ],
          interviewTips:
            "Know what MRO (Method Resolution Order) is. If asked how Python handles the 'Diamond Problem' in multiple inheritance, explain that Python uses C3 Linearization to guarantee that parent classes appear only after their children.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Inheritance",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What happens if a subclass does not implement an @abstractmethod defined in its abstract parent class?",
              options: [
                "Python raises a TypeError when attempting to instantiate the subclass",
                "The code compiles and runs, returning None",
                "Python silently deletes the method",
                "The parent method executes automatically",
              ],
              answer: "Python raises a TypeError when attempting to instantiate the subclass",
              explanation: "Abstract methods must be implemented by concrete subclasses before instantiation can occur.",
            },
          ],
          relatedTopics: ["Classes, Objects & Dunder Methods", "Decorators & Function Wrappers"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 8: ADVANCED PATTERNS & CONCURRENCY
    // ------------------------------------------------------------------------
    {
      id: "py-mod-advanced",
      number: 8,
      level: "Advanced",
      title: "Advanced Patterns: Decorators, Generators & Async",
      description: "Closures, function decorators, generator pipelines with yield, and asynchronous concurrency.",
      lessons: [
        {
          id: "py-decorators",
          title: "Decorators & Function Wrappers",
          slug: "decorators",
          aliases: ["decorators", "wraps", "metaprogramming", "wrapper"],
          keywords: ["decorator", "closure", "functools", "wraps", "syntactic sugar"],
          courseId: "python",
          moduleId: "py-mod-advanced",
          moduleTitle: "Advanced Patterns: Decorators, Generators & Async",
          level: "Advanced",
          order: 23,
          duration: "25 min",
          difficulty: "Advanced",
          prerequisites: ["Classes, Objects & Dunder Methods"],
          objectives: [
            "Understand closures and how functions can wrap other functions",
            "Write custom function decorators with `@functools.wraps`",
            "Create parameterized decorators taking custom arguments",
          ],
          keyTakeaways: [
            "A decorator wraps a function to modify its behavior without altering its source code",
            "`@decorator` is syntactic sugar for `func = decorator(func)`",
            "Always decorate wrapper functions with `@functools.wraps(func)` to preserve function metadata",
          ],
          explanation:
            "A decorator is a callable that takes another function as an argument, extends or alters its behavior without modifying the original source code, and returns a callable. Syntactically, `@decorator` placed above a function definition is syntactic sugar for `func = decorator(func)`. Decorators leverage closures to maintain state across invocations. Using `functools.wraps` is critical because it preserves the original function's `__name__`, docstrings, and parameter annotations.",
          intuition:
            "Imagine an envelope. The original letter is your function. The decorator wraps the letter inside an envelope with a stamp, inspection barcode, and tracking seal without touching or changing the words written inside the letter.",
          syntax: `import functools\n\ndef my_decorator(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        # Pre-execution logic\n        result = func(*args, **kwargs)\n        # Post-execution logic\n        return result\n    return wrapper\n\n@my_decorator\ndef target():\n    pass`,
          codeExample: {
            title: "Production Performance Timing Decorator",
            code: `import time\nimport functools\n\ndef measure_latency(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        start_time = time.perf_counter()\n        try:\n            result = func(*args, **kwargs)\n            return result\n        finally:\n            elapsed_ms = (time.perf_counter() - start_time) * 1000\n            print(f"[METRIC] {func.__name__}() executed in {elapsed_ms:.2f} ms")\n    return wrapper\n\n@measure_latency\ndef process_learning_records(count):\n    time.sleep(0.05)  # Simulate fast database retrieval\n    return f"Processed {count} records"\n\nres = process_learning_records(100)\nprint("Result:", res)`,
            explanation: "`@measure_latency` wraps `process_learning_records` seamlessly, recording execution time without altering the business logic.",
          },
          output: `[METRIC] process_learning_records() executed in 50.12 ms\nResult: Processed 100 records`,
          howItWorks: [
            "When the module is imported, `@measure_latency` executes immediately, replacing `process_learning_records` with the `wrapper` closure.",
            "Calls to the decorated function execute the `wrapper` code.",
            "`wrapper` records the initial timestamp, calls the original function via closure reference, and computes elapsed time in the `finally` block.",
            "`functools.wraps` copies `__name__`, `__doc__`, and metadata from the original function to `wrapper`.",
          ],
          practicalUse:
            "Authentication checks in FastAPI/Flask routes (`@requires_auth`), rate limiting, distributed tracing, caching (`@lru_cache`), and retry logic.",
          commonMistakes: [
            "Forgetting `@functools.wraps(func)`, which causes the decorated function to lose its identity and report its name as 'wrapper'.",
            "Forgetting to return the result of `func(*args, **kwargs)` inside the wrapper, causing the decorated function to unexpectedly return `None`.",
          ],
          interviewTips:
            "Decorators are a staple Python interview topic. Be ready to write a decorator on a whiteboard from scratch and explain why `functools.wraps` is necessary.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Decorators",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary role of @functools.wraps(func) when writing a custom decorator?",
              options: [
                "It preserves the original function's metadata, such as __name__, __doc__, and annotations",
                "It compiles the function into C bytecode for a 10x speed boost",
                "It enforces strict type safety on decorator arguments",
                "It automatically retries the function if an exception is thrown",
              ],
              answer: "It preserves the original function's metadata, such as __name__, __doc__, and annotations",
              explanation: "Without `@functools.wraps`, the decorated function assumes the name and docstring of the internal `wrapper` function.",
            },
          ],
          relatedTopics: ["Inheritance, Polymorphism & super()", "Generators, Iterators & yield"],
        },
        {
          id: "py-generators",
          title: "Generators, Iterators & yield",
          slug: "generators",
          aliases: ["generators", "yield", "iterators", "streaming"],
          keywords: ["generator", "iterator", "yield", "lazy evaluation", "StopIteration"],
          courseId: "python",
          moduleId: "py-mod-advanced",
          moduleTitle: "Advanced Patterns: Decorators, Generators & Async",
          level: "Advanced",
          order: 24,
          duration: "20 min",
          difficulty: "Advanced",
          prerequisites: ["Decorators & Function Wrappers"],
          objectives: [
            "Understand lazy evaluation vs eager in-memory allocation",
            "Create generator functions using `yield` and generator expressions",
            "Stream large datasets without exhausting server RAM",
          ],
          keyTakeaways: [
            "Generators evaluate lazily, consuming O(1) constant memory regardless of data size",
            "`yield` suspends function state and yields a value, resuming on the next `next()` call",
            "Once exhausted (`StopIteration`), a generator cannot be rewound or reused",
          ],
          explanation:
            "A generator is a special type of iterator that generates values on-the-fly using lazy evaluation. While standard functions run to completion and return a value, generator functions contain one or more `yield` statements. When called, a generator function does not execute immediately; it returns a generator object. Each call to `next(gen)` resumes execution until the next `yield`, yielding the value and pausing its execution frame. This allows processing massive datasets (gigabytes of log files or millions of database rows) in constant $O(1)$ memory.",
          intuition:
            "Think of a water dispenser. Instead of filling 10,000 plastic cups all at once and piling them up on your desk (eager list), the dispenser pours one cup when you push the lever (`yield`). You only hold one cup at a time.",
          syntax: `def count_up(limit):\n    num = 1\n    while num <= limit:\n        yield num\n        num += 1\n\n# Generator expression\nsquares = (x**2 for x in range(1_000_000))`,
          codeExample: {
            title: "Memory-Efficient Stream Processing with Generators",
            code: `import sys\n\n# Eager list: Allocates all integers in memory\neager_list = [x for x in range(100_000)]\n# Lazy generator: Allocates zero items ahead of time\nlazy_gen = (x for x in range(100_000))\n\nprint(f"Memory (List of 100k items): {sys.getsizeof(eager_list):,} bytes")\nprint(f"Memory (Generator object): {sys.getsizeof(lazy_gen):,} bytes")\n\n# Streaming generator consumption\ndef parse_large_log(lines):\n    for line in lines:\n        if "ERROR" in line:\n            yield line.strip()\n\nsample_logs = ["INFO: Boot", "ERROR: Connection timeout", "INFO: Retry", "ERROR: Out of bounds"]\nfor err in parse_large_log(sample_logs):\n    print(f"Alert -> {err}")`,
            explanation: "The generator requires only ~100 bytes of memory regardless of whether it processes 10 items or 10 billion items.",
          },
          output: `Memory (List of 100k items): 800,984 bytes\nMemory (Generator object): 104 bytes\nAlert -> ERROR: Connection timeout\nAlert -> ERROR: Out of bounds`,
          howItWorks: [
            "The compiler flags any function containing `yield` as a generator factory.",
            "Calling the function creates a generator iterator object holding the function's execution frame.",
            "`next()` resumes the frame until a `yield` statement is hit.",
            "The yielded expression is returned to the caller, and the frame is suspended with local variable state intact.",
            "When the function terminates, Python raises `StopIteration`.",
          ],
          practicalUse:
            "Streaming multi-gigabyte log files, reading large database cursor result sets, and streaming machine learning training batches.",
          commonMistakes: [
            "Attempting to reuse a generator after it has been exhausted. Once a generator raises `StopIteration`, it cannot be rewound; you must create a new generator instance.",
            "Calling `list(generator)` on an infinite generator, causing an immediate Out-Of-Memory freeze.",
          ],
          interviewTips:
            "Interviewers will ask how a generator differs from a standard function and how `yield` works. Key keywords: lazy evaluation, execution frame suspension, constant $O(1)$ memory consumption.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Generators",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary advantage of using a generator over a standard list comprehension for large datasets?",
              options: [
                "Generators evaluate lazily, consuming minimal O(1) memory by yielding items one at a time",
                "Generators execute 100x faster by utilizing GPU acceleration",
                "Generators automatically write results to disk",
                "Generators allow items to be accessed by negative indexes",
              ],
              answer: "Generators evaluate lazily, consuming minimal O(1) memory by yielding items one at a time",
              explanation: "Generators calculate each value on-demand, avoiding the need to store the entire collection in RAM.",
            },
          ],
          relatedTopics: ["Decorators & Function Wrappers", "Asynchronous Concurrency with Asyncio"],
        },
        {
          id: "py-asyncio",
          title: "Asynchronous Concurrency with Asyncio",
          slug: "python-asyncio",
          aliases: ["asyncio", "async", "await", "concurrency", "event-loop"],
          keywords: ["asyncio", "coroutine", "event loop", "tasks", "gather", "non-blocking"],
          courseId: "python",
          moduleId: "py-mod-advanced",
          moduleTitle: "Advanced Patterns: Decorators, Generators & Async",
          level: "Advanced",
          order: 25,
          duration: "25 min",
          difficulty: "Advanced",
          prerequisites: ["Generators, Iterators & yield"],
          objectives: [
            "Understand cooperative multitasking, the Event Loop, and non-blocking I/O",
            "Define coroutines with `async def` and pause execution with `await`",
            "Execute concurrent operations in parallel with `asyncio.gather()`",
          ],
          keyTakeaways: [
            "`asyncio` uses an event loop to run cooperative non-blocking I/O on a single thread",
            "`await` can only be called inside an `async def` coroutine function",
            "Use `asyncio.gather(*tasks)` to run hundreds of network requests concurrently",
          ],
          explanation:
            "Traditional synchronous Python executes I/O operations (network requests, database calls) blocking the thread while waiting for bytes. Asynchronous programming with `asyncio` introduces cooperative multitasking on a single thread via an Event Loop. When an `await` expression is encountered on an asynchronous I/O operation, the coroutine yields control back to the event loop. The loop continues running other pending tasks. When the I/O completes, the coroutine resumes where it left off, enabling high-throughput microservices capable of serving tens of thousands of concurrent connections.",
          intuition:
            "Imagine a chef making breakfast. In synchronous mode, the chef puts toast in the toaster and stares at it for 3 minutes without moving before cracking an egg. In async mode, the chef pushes down the toaster lever (`await toast`), turns around to scramble eggs, and grabs the toast when the timer dings.",
          syntax: `import asyncio\n\nasync def fetch_user(user_id):\n    await asyncio.sleep(0.1)  # Non-blocking simulated I/O\n    return {"id": user_id, "name": f"User_{user_id}"}\n\nasync def main():\n    # Run 3 coroutines concurrently\n    users = await asyncio.gather(\n        fetch_user(1), fetch_user(2), fetch_user(3)\n    )\n    return users\n\nasyncio.run(main())`,
          codeExample: {
            title: "High-Throughput Concurrent API Fetcher",
            code: `import asyncio\nimport time\n\nasync def verify_skill_badge(skill, latency):\n    await asyncio.sleep(latency)  # Non-blocking I/O simulation\n    return {"skill": skill, "verified": True, "score": 90 + len(skill)}\n\nasync def run_verification_suite():\n    start = time.perf_counter()\n    skills = [("Python", 0.05), ("React", 0.05), ("SQL", 0.05), ("Docker", 0.05)]\n    \n    # Concurrent execution\n    tasks = [verify_skill_badge(s, lat) for s, lat in skills]\n    results = await asyncio.gather(*tasks)\n    \n    elapsed = time.perf_counter() - start\n    print(f"Verified {len(results)} skills concurrently in {elapsed*1000:.1f} ms!")\n    for res in results:\n        print(f"  ✓ {res['skill']:<8} : Score {res['score']}%")\n\nasyncio.run(run_verification_suite())`,
            explanation: "All 4 skill verifications run concurrently in ~50ms total instead of sequentially taking 200ms.",
          },
          output: `Verified 4 skills concurrently in 51.2 ms!\n  ✓ Python   : Score 96%\n  ✓ React    : Score 95%\n  ✓ SQL      : Score 93%\n  ✓ Docker   : Score 96%`,
          howItWorks: [
            "`async def` creates a coroutine function.",
            "Calling a coroutine returns a coroutine object without executing it immediately.",
            "`asyncio.run()` instantiates the event loop and manages task scheduling.",
            "`await` yields execution frame control back to the event loop until the awaited future resolves.",
          ],
          practicalUse:
            "High-concurrency web frameworks (FastAPI, aiohttp), microservice API gateways, real-time WebSockets, and data scraping bots.",
          commonMistakes: [
            "Calling blocking synchronous code (like `time.sleep()` or `requests.get()`) inside an async function, which freezes the entire event loop for all users! Always use `asyncio.sleep()` or non-blocking clients like `httpx`.",
            "Forgetting to `await` a coroutine: `res = fetch_data()` simply creates an unexecuted coroutine object and issues a `RuntimeWarning`.",
          ],
          interviewTips:
            "Be ready to compare Asyncio vs Multi-threading vs Multi-processing: Asyncio is cooperative single-threaded I/O-bound concurrency; Multi-threading is preemptive OS threads for I/O; Multi-processing bypasses the GIL for CPU-bound tasks.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Asyncio",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What happens if you call time.sleep(5) inside an async def function in an asyncio event loop?",
              options: [
                "It blocks the entire thread and freezes the event loop, preventing all other concurrent tasks from running",
                "It pauses only the current task, allowing others to continue running",
                "Asyncio automatically converts it to non-blocking sleep",
                "Python throws an AsyncError",
              ],
              answer: "It blocks the entire thread and freezes the event loop, preventing all other concurrent tasks from running",
              explanation: "Synchronous blocking calls like `time.sleep()` halt the single operating system thread running the event loop.",
            },
          ],
          relatedTopics: ["Generators, Iterators & yield", "Python + SQL & Database Integration"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 9: PRACTICAL DEVELOPMENT & DATABASES
    // ------------------------------------------------------------------------
    {
      id: "py-mod-practical",
      number: 9,
      level: "Practical Development",
      title: "Databases, Web APIs & Testing",
      description: "Relational persistence with SQL, building REST endpoints with FastAPI, and automated unit testing with pytest.",
      lessons: [
        {
          id: "py-sql-db",
          title: "Python + SQL & Database Integration",
          slug: "databases",
          aliases: ["databases", "sqlite", "sql-integration", "db-api"],
          keywords: ["sqlite3", "parameterized", "cursor", "commit", "sql-injection"],
          courseId: "python",
          moduleId: "py-mod-practical",
          moduleTitle: "Databases, Web APIs & Testing",
          level: "Practical Development",
          order: 26,
          duration: "25 min",
          difficulty: "Intermediate",
          prerequisites: ["Asynchronous Concurrency with Asyncio"],
          objectives: [
            "Connect to relational databases using Python's DB-API 2.0 (`sqlite3`)",
            "Prevent SQL injection vulnerabilities through parameterized queries",
            "Manage database transactions and connection contexts cleanly",
          ],
          keyTakeaways: [
            "Never concatenate raw user strings into SQL queries: always use parameterized placeholders (`?`)",
            "`conn.commit()` flushes transactions to disk; context managers handle connection closing automatically",
            "Python's DB-API 2.0 provides a standardized interface across SQLite, PostgreSQL, and MySQL drivers",
          ],
          explanation:
            "Python provides standard database connectivity via PEP 249 (Python Database API Specification v2.0). Using the built-in `sqlite3` module (or drivers like `psycopg2` for PostgreSQL), developers establish connections, instantiate cursors, execute parameterized SQL queries, and manage transactions. Parameterized queries (`?` or `%s` placeholders) ensure that user inputs are treated strictly as data literals by the database query planner, completely neutralizing SQL injection attacks.",
          intuition:
            "Imagine a postal mail slot. Parameterized queries are like official envelopes: the database reads the letter text inside without mistaking written commands inside the letter for instructions to blow up the post office.",
          syntax: `import sqlite3\n\nwith sqlite3.connect("app.db") as conn:\n    cursor = conn.cursor()\n    # SAFE parameterized query\n    cursor.execute("SELECT * FROM users WHERE email = ?", (user_email,))\n    rows = cursor.fetchall()`,
          codeExample: {
            title: "Safe Relational CRUD Operations in SQLite",
            code: `import sqlite3\n\n# Connect to in-memory database for testing\nconn = sqlite3.connect(":memory:")\ncursor = conn.cursor()\n\n# 1. Create table schema\ncursor.execute("""\n    CREATE TABLE candidate_skills (\n        id INTEGER PRIMARY KEY AUTOINCREMENT,\n        name TEXT NOT NULL,\n        score INTEGER NOT NULL\n    )\n""")\n\n# 2. Insert records safely with parameterization\nskills_data = [("Python", 92), ("React", 88), ("SQL", 95)]\ncursor.executemany("INSERT INTO candidate_skills (name, score) VALUES (?, ?)", skills_data)\nconn.commit()\n\n# 3. Query filtered records\ncursor.execute("SELECT name, score FROM candidate_skills WHERE score >= ?", (90,))\nresults = cursor.fetchall()\n\nfor name, score in results:\n    print(f"Top Competency: {name} (Score: {score}%)")\n\nconn.close()`,
            explanation: "Using `?` placeholders prevents SQL injection and `executemany()` executes batch insertions efficiently.",
          },
          output: `Top Competency: Python (Score: 92%)\nTop Competency: SQL (Score: 95%)`,
          howItWorks: [
            "`sqlite3.connect()` creates a database connection handle.",
            "`cursor.execute(sql, params)` passes the query template and values separately to the database engine.",
            "The database engine compiles the SQL query plan before binding the parameter values.",
            "`conn.commit()` flushes the transaction write-ahead log to permanent storage.",
          ],
          practicalUse:
            "Backend web applications, microservices, background job workers, and ETL data ingestion scripts.",
          commonMistakes: [
            "Using f-strings or string concatenation for queries: `f'SELECT * FROM users WHERE email = \"{email}\"'`. This introduces catastrophic SQL injection vulnerabilities!",
            "Forgetting `conn.commit()` after `INSERT` or `UPDATE` statements, causing changes to be lost when the connection closes.",
          ],
          interviewTips:
            "Always emphasize parameterized queries when asked about database integration: never concatenate raw user inputs into SQL strings.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Database Integration",
          codingTopic: "python",
          quickCheck: [
            {
              question: "Why must database queries be parameterized with placeholders rather than formatted with f-strings?",
              options: [
                "To prevent SQL Injection attacks by ensuring the database treats input purely as literal data",
                "Because Python throws a syntax error if f-strings are passed to cursor.execute",
                "Because SQL databases cannot understand unicode strings",
                "To convert SQL queries into JSON format",
              ],
              answer: "To prevent SQL Injection attacks by ensuring the database treats input purely as literal data",
              explanation: "Parameterized queries separate SQL structure from data, preventing malicious code injection.",
            },
          ],
          relatedTopics: ["Asynchronous Concurrency with Asyncio", "Capstone Project: Production REST API Microservice"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 10: CAPSTONE PROJECTS & MASTER ASSESSMENT
    // ------------------------------------------------------------------------
    {
      id: "py-mod-projects",
      number: 10,
      level: "Projects",
      title: "Capstone Projects & Master Evaluation",
      description: "Hands-on microservice architecture and comprehensive technical interview evaluation.",
      lessons: [
        {
          id: "py-capstone-api",
          title: "Capstone Project: Production REST API Microservice",
          slug: "project-api",
          aliases: ["project-api", "microservice", "rest-api", "capstone"],
          keywords: ["microservice", "fastapi", "rest", "architecture", "endpoints", "service-layer"],
          courseId: "python",
          moduleId: "py-mod-projects",
          moduleTitle: "Capstone Projects & Master Evaluation",
          level: "Projects",
          order: 27,
          duration: "30 min",
          difficulty: "Intermediate",
          prerequisites: ["Python + SQL & Database Integration"],
          objectives: [
            "Build a modular Python backend service adhering to clean architecture principles",
            "Structure routing, request validation, business logic, and error handling",
            "Export OpenAPI contracts and test endpoints thoroughly",
          ],
          keyTakeaways: [
            "Clean architecture separates Transport (HTTP routes), Service (business logic), and Persistence (database)",
            "Validate inputs strictly at service boundaries to reject malformed requests early",
            "Write decoupled services so business logic can be tested in memory without running an HTTP server",
          ],
          explanation:
            "In modern cloud software engineering, Python is one of the premier languages for backend microservices. In this capstone project, you design an end-to-end Candidate Skill Verification Microservice. The architecture cleanly separates the Transport Layer (HTTP request routing and payload validation), the Service Layer (business logic and verification algorithms), and the Persistence Layer (database queries).",
          intuition:
            "Think of a restaurant. The waiter (Transport Layer) takes orders from guests. The kitchen chef (Service Layer) prepares the meal according to company recipes. The walk-in refrigerator (Persistence Layer) stores raw ingredients. No guest enters the kitchen, and the refrigerator doesn't speak to the dining room.",
          syntax: `# Modular Microservice Structure\n/app\n  ├── main.py       # Application factory\n  ├── models.py     # Pydantic schemas / dataclasses\n  ├── service.py    # Business logic layer\n  └── db.py         # Persistence adapter`,
          codeExample: {
            title: "Core Service Implementation Pattern",
            code: `class VerificationService:\n    def __init__(self, db_adapter):\n        self.db = db_adapter\n    \n    def verify_candidate_skill(self, candidate_id: str, skill: str, assessment_score: int) -> dict:\n        if assessment_score < 0 or assessment_score > 100:\n            raise ValueError("Score must be between 0 and 100")\n        \n        status = "VERIFIED" if assessment_score >= 80 else "NEEDS_IMPROVEMENT"\n        record = {\n            "candidate_id": candidate_id,\n            "skill": skill.strip().title(),\n            "score": assessment_score,\n            "status": status,\n        }\n        self.db.append(record)\n        return record\n\n# Verification test\nrepo = []\nsvc = VerificationService(repo)\nresult = svc.verify_candidate_skill("cand_101", "Python", 94)\nprint("Verification Record:", result)`,
            explanation: "Separating business logic from HTTP transport makes backend services unit-testable and resilient.",
          },
          output: `Verification Record: {'candidate_id': 'cand_101', 'skill': 'Python', 'score': 94, 'status': 'VERIFIED'}`,
          howItWorks: [
            "The client submits an assessment score payload.",
            "The service layer validates business invariants (scores must be within 0-100).",
            "A verified credential record is minted and persisted to the data store.",
            "Structured JSON is returned to the client with an HTTP 201 Created status.",
          ],
          practicalUse:
            "Serves as the foundation for job match scoring, skill verification platforms, and enterprise API gateways.",
          commonMistakes: [
            "Coupling database queries directly inside route handlers without a service layer abstraction.",
            "Failing to catch and handle domain validation errors cleanly, resulting in raw unhandled HTTP 500 crashes.",
          ],
          interviewTips:
            "When discussing Python projects in senior interview loops, focus on architectural separation of concerns, testability, input validation, and how you handle database connection pooling.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Architecture",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary benefit of separating the Service Layer from the Route Handler in a Python API?",
              options: [
                "It allows business logic to be tested independently of HTTP requests and reused across CLI or background workers",
                "It prevents Python from using more than 1 MB of memory",
                "It eliminates the need for database indexes",
                "It converts Python into a compiled binary",
              ],
              answer: "It allows business logic to be tested independently of HTTP requests and reused across CLI or background workers",
              explanation: "Decoupling business logic from HTTP transport layers enables isolated unit testing and clean code reuse.",
            },
          ],
          relatedTopics: ["Python + SQL & Database Integration", "Comprehensive Python Assessment & Interview Drill"],
        },
        {
          id: "py-final-eval",
          title: "Comprehensive Python Assessment & Interview Drill",
          slug: "assessment",
          aliases: ["assessment", "interview", "evaluation", "final-exam"],
          keywords: ["interview", "assessment", "evaluation", "ttl-cache", "lru", "certification"],
          courseId: "python",
          moduleId: "py-mod-projects",
          moduleTitle: "Capstone Projects & Master Evaluation",
          level: "Assessment",
          order: 28,
          duration: "30 min",
          difficulty: "Advanced",
          prerequisites: ["Capstone Project: Production REST API Microservice"],
          objectives: [
            "Validate end-to-end Python competency across memory, OOP, advanced patterns, and concurrency",
            "Master top technical interview questions asked by top tech employers",
            "Earn course completion certification and record verified mastery",
          ],
          keyTakeaways: [
            "Technical interviews evaluate deep conceptual understanding: memory models, closures, generators, and concurrency",
            "Demonstrate fluency in writing production-grade decorators, generators, and clean algorithmic patterns",
            "Master standard library utilities like `functools.lru_cache` and time complexity analysis",
          ],
          explanation:
            "This comprehensive assessment evaluates your grasp of Python from core syntax to production architecture. Top tech employers evaluate candidates not on trivia memorization, but on deep conceptual understanding: how Python handles memory references, why immutability matters for concurrency, the mechanics of generators and decorators, and how to structure maintainable, high-throughput systems.",
          intuition:
            "Think of this as your engineering driving test. Having read the manual is step one; now you demonstrate that you can navigate traffic, make correct turns under pressure, and park smoothly.",
          syntax: `# Core Competencies Verified\n• Memory & Object Identity\n• Pythonic Idioms & PEP 8\n• First-Class Functions & Decorators\n• Memory-Efficient Generators\n• Relational Persistence & Security`,
          codeExample: {
            title: "Senior Python Technical Interview Challenge",
            code: `# Problem: Write a decorator that caches function results for 60 seconds (TTL Cache)\nimport time\nimport functools\n\ndef timed_cache(ttl_seconds=60):\n    def decorator(func):\n        cache = {}\n        @functools.wraps(func)\n        def wrapper(*args):\n            now = time.time()\n            if args in cache:\n                val, timestamp = cache[args]\n                if now - timestamp < ttl_seconds:\n                    return val\n            result = func(*args)\n            cache[args] = (result, now)\n            return result\n        return wrapper\n    return decorator\n\n@timed_cache(ttl_seconds=2)\ndef fetch_rate(currency):\n    print(f"Executing expensive lookup for {currency}...")\n    return 83.25\n\n# First call: executes\nprint("Call 1:", fetch_rate("USD"))\n# Second call: cached\nprint("Call 2 (cached):", fetch_rate("USD"))`,
            explanation: "A classic interview problem combining closures, parameterized decorators, dictionary lookups, and timestamp caching.",
          },
          output: `Executing expensive lookup for USD...\nCall 1: 83.25\nCall 2 (cached): 83.25`,
          howItWorks: [
            "`timed_cache` returns the parameterized decorator.",
            "The closure stores a dictionary `cache` holding tuple keys `args` mapped to `(value, timestamp)`.",
            "Subsequent calls check if the elapsed time is within `ttl_seconds`.",
            "Expired or missing cache entries trigger the original function call and update the cache.",
          ],
          practicalUse:
            "In-memory caching for microservice endpoints, API rate limiting, and reducing database round-trips.",
          commonMistakes: [
            "Passing unhashable types (like lists or dicts) as arguments to cached functions, raising `TypeError: unhashable type: 'list'`.",
            "Failing to evict expired cache keys, leading to memory leaks over long running processes.",
          ],
          interviewTips:
            "When asked to implement caching in an interview, mention the edge case of unhashable arguments (`args`) and discuss LRU (Least Recently Used) cache eviction strategies like Python's built-in `functools.lru_cache`.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Python Interview Preparation",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What happens if you pass a list as an argument to a function decorated with a dictionary-based cache using `args` as the key?",
              options: [
                "Python raises a TypeError because lists are mutable and unhashable, so they cannot be used as dictionary keys",
                "The list is automatically converted to a string",
                "The cache works normally",
                "Python crashes with a SegFault",
              ],
              answer: "Python raises a TypeError because lists are mutable and unhashable, so they cannot be used as dictionary keys",
              explanation: "Dictionary keys in Python must be hashable and immutable. Lists are mutable and therefore unhashable.",
            },
            {
              question: "Which built-in Python module provides a production-grade Least Recently Used cache decorator?",
              options: ["functools", "itertools", "sys", "collections"],
              answer: "functools",
              explanation: "`functools.lru_cache` provides a thread-safe, production-ready LRU cache implementation.",
            },
          ],
          relatedTopics: ["Capstone Project: Production REST API Microservice"],
        },
      ],
    },
  ],
};
