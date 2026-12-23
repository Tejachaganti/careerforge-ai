/**
 * Verified Question Bank Data: Technical Roles
 * Deep coverage for Software Engineer, Full Stack, Java, Python, QA Engineer, etc.
 */

export const technicalRoles = [
  {
    id: "software-engineer",
    title: "Software Engineer",
    category: "Technical Roles",
    icon: "FiCode",
    description: "System design, core data structures, algorithms, concurrency, and architecture trade-offs.",
    topics: [
      {
        id: "dsa",
        title: "Data Structures & Algorithms",
        description: "Arrays, trees, graphs, dynamic programming, and complexity analysis.",
        questions: [
          {
            id: "se-dsa-1",
            type: "mcq",
            question: "What is the worst-case time complexity of searching in a balanced Binary Search Tree (such as an AVL or Red-Black Tree)?",
            options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
            correctAnswer: 1,
            explanation: "In a balanced binary search tree, the height is guaranteed to be O(log n). Therefore, lookups, insertions, and deletions take at most O(log n) comparisons in the worst case.",
            difficulty: "Easy",
            topic: "Data Structures & Algorithms",
            category: "Technical Roles",
            roleId: "software-engineer",
          },
          {
            id: "se-dsa-2",
            type: "descriptive",
            question: "How do you detect a cycle in a singly linked list with O(1) auxiliary space?",
            modelAnswer: "Use Floyd's Cycle-Finding Algorithm (Slow and Fast Pointer approach). Initialize two pointers at the head. Advance the slow pointer by 1 node and the fast pointer by 2 nodes per step. If the fast pointer encounters null, the list is acyclic. If the slow and fast pointers meet at the same node, a cycle exists.",
            detailedExplanation: "Floyd's algorithm runs in O(N) time and requires only O(1) space because no hash set or node modification is needed. Once a collision occurs, the start of the loop can also be found by resetting one pointer to head and moving both at 1 step per iteration until they meet.",
            codeExample: {
              language: "javascript",
              code: `function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}`
            },
            keyPoints: [
              "Two pointers moving at speeds of 1 and 2 nodes per step",
              "O(N) time complexity, O(1) auxiliary space",
              "Works without modifying original node data or pointer references"
            ],
            interviewTip: "Always mention edge cases first: empty list (head === null) or single-node list without loop.",
            difficulty: "Medium",
            topic: "Data Structures & Algorithms",
            category: "Technical Roles",
            roleId: "software-engineer",
          },
          {
            id: "se-dsa-3",
            type: "mcq",
            question: "Which hash table collision resolution technique stores all colliding keys in a linked list at the same bucket index?",
            options: ["Linear Probing", "Quadratic Probing", "Separate Chaining", "Double Hashing"],
            correctAnswer: 2,
            explanation: "Separate Chaining maintains an independent linked list (or small balanced tree in modern implementations like Java 8 HashMap) at each bucket to hold all key-value entries that hash to the same bucket index.",
            difficulty: "Easy",
            topic: "Data Structures & Algorithms",
            category: "Technical Roles",
            roleId: "software-engineer",
          },
          {
            id: "se-dsa-4",
            type: "descriptive",
            question: "Explain the difference between Dynamic Programming with Memoization (Top-Down) versus Tabulation (Bottom-Up).",
            modelAnswer: "Top-Down with Memoization starts with the original problem and solves it recursively, caching the results of overlapping subproblems in a table or hash map. Bottom-Up with Tabulation starts by iteratively solving the smallest base cases first and builds up to the solution in an array or table, completely avoiding call stack recursion overhead.",
            detailedExplanation: "Top-down only computes subproblems that are strictly necessary for the final answer, which is helpful when the state space is sparse. However, it incurs function call overhead and recursion limit risks. Bottom-up evaluates all states in topological order, has zero recursion overhead, and often allows space optimization (e.g. keeping only the last 2 states).",
            keyPoints: [
              "Top-down: recursive, evaluates needed states on demand, call stack overhead",
              "Bottom-up: iterative, fills DP table systematically, allows memory compression",
              "Both guarantee polynomial time by eliminating redundant subproblem calculations"
            ],
            interviewTip: "When asked this in interviews, mention space optimization. For example, Fibonacci tabulation can be compressed from O(N) space to O(1) space.",
            difficulty: "Medium",
            topic: "Data Structures & Algorithms",
            category: "Technical Roles",
            roleId: "software-engineer",
          }
        ]
      },
      {
        id: "system-design",
        title: "System Design & Architecture",
        description: "Scalability, caching, database sharding, microservices, and CAP theorem.",
        questions: [
          {
            id: "se-sd-1",
            type: "mcq",
            question: "According to the CAP Theorem, in the presence of a network partition (P), what trade-off must a distributed data store choose between?",
            options: [
              "Performance vs Scalability",
              "Consistency vs Availability",
              "Durability vs Latency",
              "Security vs Speed"
            ],
            correctAnswer: 1,
            explanation: "The CAP Theorem states that when a network partition (P) occurs, a distributed system must choose between returning consistent, up-to-date data (Consistency) or remaining responsive even if data may be stale (Availability).",
            difficulty: "Medium",
            topic: "System Design & Architecture",
            category: "Technical Roles",
            roleId: "software-engineer",
          },
          {
            id: "se-sd-2",
            type: "descriptive",
            question: "How does a Write-Through cache differ from a Write-Back (Write-Behind) cache in system design?",
            modelAnswer: "In a Write-Through cache, data is written to the cache and the backing database simultaneously before confirming success to the client, ensuring strong consistency at the expense of higher write latency. In a Write-Back cache, data is written only to the cache immediately, and asynchronously flushed to the database in batches, providing high write throughput but carrying a small risk of data loss if the cache server crashes before flushing.",
            detailedExplanation: "Write-Through is preferred for financial ledgers or payment records where data loss is intolerable. Write-Back is ideal for high-write velocity applications like real-time telemetry, live analytics, or gaming leaderboards where sub-millisecond response time is paramount.",
            keyPoints: [
              "Write-Through: synchronous write to both cache and DB; zero stale read window; higher latency",
              "Write-Back: asynchronous flush to DB; sub-millisecond write response; risk of data loss if cache fails",
              "Both patterns help keep cached data synchronized with the persistent store"
            ],
            interviewTip: "Highlight cache invalidation strategies (e.g. TTL, event-driven invalidation via CDC/Kafka) when discussing caching architectures.",
            difficulty: "Hard",
            topic: "System Design & Architecture",
            category: "Technical Roles",
            roleId: "software-engineer",
          }
        ]
      }
    ]
  },

  {
    id: "full-stack-developer",
    title: "Full Stack Developer",
    category: "Technical Roles",
    icon: "FiLayers",
    description: "Frontend UI state, backend REST/GraphQL APIs, relational and NoSQL databases, and authentication.",
    topics: [
      {
        id: "web-fundamentals",
        title: "Frontend & Web Architecture",
        description: "DOM manipulation, React reconciliation, CSS layout, and client performance.",
        questions: [
          {
            id: "fs-web-1",
            type: "mcq",
            question: "Why should you avoid using array index as a key in React lists when items can be reordered, inserted, or deleted?",
            options: [
              "Keys must strictly be UUID strings according to the HTML specification",
              "React will throw an unhandled syntax error at build time",
              "Index keys cause component state mismatches and unnecessary re-renders during list mutation",
              "Indexes permanently disable React Fiber concurrency"
            ],
            correctAnswer: 2,
            explanation: "When list items are reordered or filtered, index keys stay 0, 1, 2... so React associates local uncontrolled state (like input values or animations) with the wrong DOM nodes, causing visible bugs and broken reconciliation.",
            difficulty: "Medium",
            topic: "Frontend & Web Architecture",
            category: "Technical Roles",
            roleId: "full-stack-developer",
          },
          {
            id: "fs-web-2",
            type: "descriptive",
            question: "Explain the CORS (Cross-Origin Resource Sharing) mechanism and what triggers a preflight OPTIONS request.",
            modelAnswer: "CORS is a browser security mechanism that restricts web pages from making AJAX requests to a different domain, port, or protocol than the one serving the web page. A preflight OPTIONS request is automatically sent by the browser before the actual request if the request is not 'simple'—meaning it uses HTTP methods other than GET, POST, or HEAD, includes custom headers (like Authorization), or uses a Content-Type other than application/x-www-form-urlencoded, multipart/form-data, or text/plain.",
            detailedExplanation: "The server inspects the OPTIONS preflight request and responds with headers like Access-Control-Allow-Origin, Access-Control-Allow-Methods, and Access-Control-Allow-Headers. If the server approves, the browser dispatches the actual request. CORS is enforced exclusively by the browser, not by server-to-server calls.",
            keyPoints: [
              "CORS is a browser security policy preventing unauthorized cross-origin requests",
              "Preflight (OPTIONS) occurs for non-simple methods or custom headers like Authorization",
              "Servers must explicitly return Access-Control-Allow-Origin and appropriate method headers"
            ],
            interviewTip: "Clarify that CORS does not protect the server from automated curl or Postman requests; it protects users from malicious cross-origin browser requests leveraging saved cookies.",
            difficulty: "Medium",
            topic: "Frontend & Web Architecture",
            category: "Technical Roles",
            roleId: "full-stack-developer",
          }
        ]
      },
      {
        id: "backend-db",
        title: "Backend, APIs & Databases",
        description: "Node.js event loop, REST best practices, SQL vs NoSQL, and JWT session handling.",
        questions: [
          {
            id: "fs-be-1",
            type: "mcq",
            question: "In Node.js, what executes operations like file system I/O, DNS lookup, and cryptographic calculations?",
            options: [
              "The single main V8 JavaScript execution thread",
              "The libuv thread pool (default 4 worker threads)",
              "The browser Web Worker API",
              "The operating system bash process"
            ],
            correctAnswer: 1,
            explanation: "While JavaScript runs on a single main thread, Node.js delegates blocking I/O and CPU-heavy tasks (crypto, fs, zlib) to the libuv C++ background thread pool (controlled via UV_THREADPOOL_SIZE).",
            difficulty: "Medium",
            topic: "Backend, APIs & Databases",
            category: "Technical Roles",
            roleId: "full-stack-developer",
          },
          {
            id: "fs-be-2",
            type: "descriptive",
            question: "Compare optimistic locking versus pessimistic locking for concurrent database updates.",
            modelAnswer: "Pessimistic locking prevents concurrent modification by placing an exclusive database lock (e.g., SELECT ... FOR UPDATE) on the target row at read time, blocking other transactions until commit. Optimistic locking does not lock the row; instead, it checks a record version or timestamp upon update (e.g., UPDATE ... WHERE id = 1 AND version = 5). If another transaction updated the version in the meantime, the update affects 0 rows and the transaction rolls back or retries.",
            detailedExplanation: "Pessimistic locking is preferred in high-contention environments where conflicts are frequent and transaction rollbacks are costly (e.g. inventory deduction or banking transfers). Optimistic locking is superior in low-to-medium contention systems where reads vastly outnumber writes, as it eliminates lock contention and deadlocks.",
            keyPoints: [
              "Pessimistic: Locks records on read, prevents concurrent writes, potential deadlock risk",
              "Optimistic: Checks version/timestamp on write, no database locks held, requires retry logic",
              "Choose based on conflict frequency and latency tolerance"
            ],
            interviewTip: "Mention that optimistic locking is typically implemented at the application or ORM level, whereas pessimistic locking relies directly on database engine locks.",
            difficulty: "Hard",
            topic: "Backend, APIs & Databases",
            category: "Technical Roles",
            roleId: "full-stack-developer",
          }
        ]
      }
    ]
  },

  {
    id: "java-developer",
    title: "Java Developer",
    category: "Technical Roles",
    icon: "FiCpu",
    description: "Core Java, JVM internals, Collections Framework, Spring Boot, multithreading, and microservices.",
    topics: [
      {
        id: "core-java",
        title: "Core Java & Memory Model",
        description: "JVM Heap vs Stack, Garbage Collection, immutability, and Exception handling.",
        questions: [
          {
            id: "java-core-1",
            type: "mcq",
            question: "Why is the String class immutable in Java?",
            options: [
              "To prevent inheritance by other classes",
              "For String Pool caching, thread safety, and security in class loaders/network connections",
              "Because primitive types in Java cannot be modified",
              "Because JVM bytecode does not support pointer arithmetic"
            ],
            correctAnswer: 1,
            explanation: "String immutability enables the JVM to use a shared String Constant Pool saving heap memory, makes Strings inherently thread-safe without synchronization, and protects sensitive operations like database URLs and file paths from unauthorized alteration.",
            difficulty: "Easy",
            topic: "Core Java & Memory Model",
            category: "Technical Roles",
            roleId: "java-developer",
          },
          {
            id: "java-core-2",
            type: "descriptive",
            question: "Explain the internal working of Java HashMap in Java 8 and how it handles collisions.",
            modelAnswer: "In Java 8, a HashMap uses an array of Node buckets (Node<K,V>[]). When a key is inserted, its hashCode() is computed and spread via an internal hash function to determine the bucket index. If multiple keys hash to the same bucket (collision), they are chained in a singly linked list. When the number of elements in a single bucket reaches the TREEIFY_THRESHOLD (8) and the table capacity is at least 64, the linked list is converted into a Red-Black Tree (TreeNode), reducing worst-case lookup from O(N) to O(log N).",
            detailedExplanation: "When the table shrinks below UNTREEIFY_THRESHOLD (6), the tree is converted back into a linked list. The table resizes when size > capacity * loadFactor (default 0.75), doubling the array capacity and rehashing elements.",
            keyPoints: [
              "Array of buckets indexed by (n - 1) & hash",
              "Chaining with linked list for collisions",
              "Treeification into Red-Black Tree when bucket size >= 8 to prevent Denial of Service hash attacks",
              "Load factor of 0.75 balances time and memory"
            ],
            interviewTip: "Always mention that both equals() and hashCode() contracts must be respected: if two keys are equal by equals(), their hashCode() must return identical values.",
            difficulty: "Hard",
            topic: "Core Java & Memory Model",
            category: "Technical Roles",
            roleId: "java-developer",
          },
          {
            id: "java-core-3",
            type: "mcq",
            question: "Which keyword in Java guarantees visibility of variable updates across different threads without providing mutual exclusion?",
            options: ["synchronized", "volatile", "transient", "final"],
            correctAnswer: 1,
            explanation: "The volatile keyword ensures that reads and writes to a variable are written directly to and read from main memory (RAM), preventing thread-local CPU cache stale reads. It does not provide atomicity for compound operations (e.g. count++).",
            difficulty: "Medium",
            topic: "Core Java & Memory Model",
            category: "Technical Roles",
            roleId: "java-developer",
          }
        ]
      },
      {
        id: "spring-boot",
        title: "Spring Boot & Microservices",
        description: "Dependency Injection, Spring Bean lifecycle, JPA/Hibernate, and REST controllers.",
        questions: [
          {
            id: "java-sb-1",
            type: "descriptive",
            question: "What is Dependency Injection in Spring, and what are the advantages of constructor injection over field injection?",
            modelAnswer: "Dependency Injection (DI) is an implementation of Inversion of Control (IoC) where the Spring IoC Container creates and injects dependent objects into a class rather than the class instantiating them directly. Constructor injection is preferred over @Autowired field injection because: 1) it guarantees required dependencies cannot be null, 2) makes beans immutable with final fields, 3) enables effortless unit testing without needing reflection or Spring runner, and 4) prevents circular dependency traps at startup.",
            detailedExplanation: "Field injection conceals dependencies, allows partially initialized objects, and requires an active Spring test context to set private variables. Constructor injection makes class dependencies explicit and self-documenting.",
            keyPoints: [
              "IoC container manages object lifecycles and wire dependencies",
              "Constructor injection allows final fields and guarantees non-null dependencies",
              "Greatly simplifies mock injection in pure JUnit tests"
            ],
            interviewTip: "If using Lombok, mention @RequiredArgsConstructor alongside private final fields as the modern Spring standard.",
            difficulty: "Medium",
            topic: "Spring Boot & Microservices",
            category: "Technical Roles",
            roleId: "java-developer",
          }
        ]
      }
    ]
  },

  {
    id: "python-developer",
    title: "Python Developer",
    category: "Technical Roles",
    icon: "FiTerminal",
    description: "Pythonic idioms, GIL, generators, decorators, memory management, and asynchronous I/O.",
    topics: [
      {
        id: "python-core",
        title: "Python Language & Concurrency",
        description: "GIL, generators vs iterators, decorators, dunder methods, and asyncio.",
        questions: [
          {
            id: "py-core-1",
            type: "mcq",
            question: "What is the Global Interpreter Lock (GIL) in CPython?",
            options: [
              "A security sandbox that disables unauthorized file writing",
              "A mutex that prevents multiple native threads from executing Python bytecodes simultaneously",
              "A memory compression protocol for PyPy",
              "A lock that restricts async coroutines to a single CPU core"
            ],
            correctAnswer: 1,
            explanation: "The GIL is a mutex in CPython that ensures only one thread executes Python bytecode at any given moment, simplifying memory management with reference counting. Because of the GIL, CPU-bound tasks in Python do not scale with standard threading and require multiprocessing instead.",
            difficulty: "Medium",
            topic: "Python Language & Concurrency",
            category: "Technical Roles",
            roleId: "python-developer",
          },
          {
            id: "py-core-2",
            type: "descriptive",
            question: "How do Python generators work, and what advantages does the 'yield' statement provide over returning a list?",
            modelAnswer: "Generators are functions that produce a sequence of values lazily on demand using the 'yield' keyword instead of 'return'. When yield is reached, the function's execution state, local variables, and instruction pointer are paused and preserved. Subsequent calls to next() resume execution from that point. Unlike returning a list, generators do not allocate memory for the entire collection upfront, allowing processing of infinite streams or gigabyte-sized files in O(1) memory.",
            detailedExplanation: "A generator object implements Python's iterator protocol (__iter__ and __next__). When values are exhausted, StopIteration is automatically raised. Generator expressions (x for x in data) provide a concise syntax similar to list comprehensions without the memory overhead.",
            codeExample: {
              language: "python",
              code: `def stream_large_log(file_path):
    with open(file_path, "r", encoding="utf-8") as f:
        for line in f:
            if "ERROR" in line:
                yield line.strip()

# Memory stays constant regardless of whether log is 100MB or 50GB
for error in stream_large_log("server.log"):
    process(error)`
            },
            keyPoints: [
              "yield preserves local state and pauses execution",
              "O(1) memory overhead; lazy evaluation of stream items",
              "Implements Python iterator protocol (__iter__, __next__)"
            ],
            interviewTip: "Distinguish an iterable (has __iter__), an iterator (has __next__), and a generator (a function that yields).",
            difficulty: "Medium",
            topic: "Python Language & Concurrency",
            category: "Technical Roles",
            roleId: "python-developer",
          },
          {
            id: "py-core-3",
            type: "descriptive",
            question: "Explain Python Decorators and write a practical execution-time benchmarking decorator.",
            modelAnswer: "A decorator in Python is a design pattern and callable that accepts another function as an argument, extends or modifies its behavior without directly changing its source code, and returns the modified function. Decorators leverage first-class functions and closures.",
            detailedExplanation: "Using functools.wraps is critical in decorators to preserve the original function's name, docstring, and signature for debugging and introspection.",
            codeExample: {
              language: "python",
              code: `import time
from functools import wraps

def time_it(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        duration = time.perf_counter() - start
        print(f"[Execution] {func.__name__} took {duration:.4f}s")
        return result
    return wrapper

@time_it
def compute_heavy_task():
    return sum(i * i for i in range(1_000_000))`
            },
            keyPoints: [
              "Functions are first-class citizens in Python",
              "Uses closures to wrap original function execution",
              "@functools.wraps preserves function metadata (__name__, __doc__)"
            ],
            interviewTip: "Always mention @functools.wraps; omitting it is the most common mistake candidates make when writing custom decorators.",
            difficulty: "Medium",
            topic: "Python Language & Concurrency",
            category: "Technical Roles",
            roleId: "python-developer",
          }
        ]
      }
    ]
  },

  {
    id: "qa-engineer",
    title: "QA / Software Testing Engineer",
    category: "Technical Roles",
    icon: "FiCheckSquare",
    description: "Manual testing methodologies, automated regression (Selenium/Cypress/Playwright), API testing, and bug life cycles.",
    topics: [
      {
        id: "testing-methodology",
        title: "Testing Fundamentals & Test Automation",
        description: "Test pyramid, black-box vs white-box, boundary value analysis, and Page Object Model.",
        questions: [
          {
            id: "qa-test-1",
            type: "mcq",
            question: "In black-box test design, what technique identifies test cases by testing values on and immediately around the boundaries of input partitions?",
            options: [
              "Equivalence Partitioning only",
              "Boundary Value Analysis (BVA)",
              "Mutation Testing",
              "Code Coverage Analysis"
            ],
            correctAnswer: 1,
            explanation: "Boundary Value Analysis (BVA) focuses on the boundaries of equivalence partitions (min, min+1, nominal, max-1, max) because defects cluster disproportionately at boundary edge cases (off-by-one errors).",
            difficulty: "Easy",
            topic: "Testing Fundamentals & Test Automation",
            category: "Technical Roles",
            roleId: "qa-engineer",
          },
          {
            id: "qa-test-2",
            type: "descriptive",
            question: "Explain the Page Object Model (POM) in test automation and why it is considered an industry standard.",
            modelAnswer: "The Page Object Model (POM) is a design pattern in test automation where each web page or UI component is represented as an independent class. The class contains the web element locators and the actions that can be performed on those elements. The test scripts interact with the page through methods on the Page Object rather than querying DOM selectors directly.",
            detailedExplanation: "POM dramatically improves test maintenance. If an ID, CSS selector, or XPath changes in the application UI, updates are confined to a single Page Object class rather than breaking dozens of test files across the suite. It also enforces clean separation between test assertions and browser interaction mechanics.",
            codeExample: {
              language: "javascript",
              code: `// Page Object Class
class LoginPage {
  constructor(page) {
    this.page = page;
    this.emailInput = page.locator('#login-email');
    this.passwordInput = page.locator('#login-password');
    this.submitBtn = page.locator('button[type="submit"]');
  }

  async login(email, password) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitBtn.click();
  }
}`
            },
            keyPoints: [
              "Separates page UI selectors from test assertions",
              "Single source of truth for element locators",
              "Reduces duplicate code and enhances test suite maintainability"
            ],
            interviewTip: "Mention how POM integrates with modern automation frameworks like Playwright or Cypress fixtures.",
            difficulty: "Medium",
            topic: "Testing Fundamentals & Test Automation",
            category: "Technical Roles",
            roleId: "qa-engineer",
          },
          {
            id: "qa-test-3",
            type: "mcq",
            question: "What is the primary difference between Smoke Testing and Sanity Testing?",
            options: [
              "Smoke testing is automated while sanity testing must always be manual",
              "Smoke testing verifies critical path build stability; sanity testing verifies specific bug fixes or minor builds",
              "Smoke testing is performed only after production deployment",
              "Sanity testing requires 100% code coverage report verification"
            ],
            correctAnswer: 1,
            explanation: "Smoke testing ('build acceptance testing') broadly verifies that the core features of a new build work before deeper testing. Sanity testing is a focused subset that verifies whether specific bug fixes or minor code changes work without unintended side effects.",
            difficulty: "Easy",
            topic: "Testing Fundamentals & Test Automation",
            category: "Technical Roles",
            roleId: "qa-engineer",
          }
        ]
      }
    ]
  },

  {
    id: "devops-engineer",
    title: "DevOps Engineer",
    category: "Technical Roles",
    icon: "FiSliders",
    description: "CI/CD pipelines, containerization (Docker), orchestration (Kubernetes), Linux, and cloud infrastructure.",
    topics: [
      {
        id: "containers-orchestration",
        title: "Docker & Kubernetes",
        description: "Container images, multi-stage builds, pods, deployments, and services.",
        questions: [
          {
            id: "devops-1",
            type: "mcq",
            question: "In Docker, what is the primary benefit of a Multi-Stage Build?",
            options: [
              "It runs container commands on multiple CPU cores in parallel",
              "It dramatically reduces final image size by discarding build tools and intermediate artifacts",
              "It automatically encrypts the container root filesystem",
              "It eliminates the need for Docker daemon"
            ],
            correctAnswer: 1,
            explanation: "Multi-stage builds allow using one heavy stage with SDKs and compilers to build application binaries, then copying only the compiled artifacts into a lightweight runtime image (e.g. alpine), minimizing image attack surface and size.",
            difficulty: "Medium",
            topic: "Docker & Kubernetes",
            category: "Technical Roles",
            roleId: "devops-engineer",
          },
          {
            id: "devops-2",
            type: "descriptive",
            question: "How does a Kubernetes ClusterIP Service differ from a NodePort and LoadBalancer Service?",
            modelAnswer: "ClusterIP is the default Kubernetes service type that exposes the service on an internal cluster-only virtual IP. NodePort exposes the service on each node's IP at a static port (typically 30000-32767), allowing external traffic directly to any node IP. LoadBalancer integrates with cloud providers (AWS, GCP, Azure) to provision an external cloud load balancer routing traffic to NodePorts and ClusterIP.",
            detailedExplanation: "For internal microservice-to-microservice communication, ClusterIP is the standard. For production external traffic, LoadBalancer or an Ingress Controller backed by ClusterIP services is best practice.",
            keyPoints: [
              "ClusterIP: internal only, default, no external port allocated",
              "NodePort: exposes port on every cluster node (30000-32767)",
              "LoadBalancer: provisions cloud provider load balancer routing to service"
            ],
            interviewTip: "In modern cloud-native architectures, mention Ingress Controllers (NGINX, Traefik) as the preferred way to route multiple HTTP services behind a single LoadBalancer.",
            difficulty: "Medium",
            topic: "Docker & Kubernetes",
            category: "Technical Roles",
            roleId: "devops-engineer",
          }
        ]
      }
    ]
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    category: "Technical Roles",
    icon: "FiLayout",
    description: "Modern JavaScript, HTML5/CSS3, responsive UI, web vitals, and browser rendering pipelines.",
    topics: [
      {
        id: "browser-dom-perf",
        title: "Browser Internals & Web Performance",
        description: "Critical rendering path, reflow vs repaint, Core Web Vitals, and resource hints.",
        questions: [
          {
            id: "fe-perf-1",
            type: "mcq",
            question: "Which of the following operations triggers both browser Reflow (Layout) and Repaint?",
            options: [
              "Changing the opacity property",
              "Changing the transform: translate() property",
              "Modifying the width or margin of a DOM element",
              "Modifying the background-color property"
            ],
            correctAnswer: 2,
            explanation: "Altering layout properties such as width, height, or margin forces the browser to recalculate element geometry (reflow/layout) and subsequently re-rasterize affected layers (repaint). Opacity and transform only trigger composite layer operations on GPU.",
            difficulty: "Medium",
            topic: "Browser Internals & Web Performance",
            category: "Technical Roles",
            roleId: "frontend-developer"
          },
          {
            id: "fe-perf-2",
            type: "descriptive",
            question: "What are Core Web Vitals, and how do you optimize Largest Contentful Paint (LCP)?",
            modelAnswer: "Core Web Vitals are three key Google user-experience metrics: LCP (Largest Contentful Paint - loading speed, target < 2.5s), INP (Interaction to Next Paint - responsiveness, target < 200ms), and CLS (Cumulative Layout Shift - visual stability, target < 0.1). LCP measures when the largest viewport element finishes rendering. To optimize LCP: (1) Preload priority hero images with <link rel='preload'>, (2) Serve modern responsive image formats (AVIF/WebP), (3) Enable server-side caching and CDN edge routing, and (4) Minimize render-blocking CSS and JS.",
            detailedExplanation: "LCP covers 4 main element types: <img> elements, image inside <svg>, <video> poster images, and block-level text containers. Removing server response latency (TTFB) and deferring non-critical scripts directly boosts LCP scores.",
            keyPoints: [
              "LCP target is under 2.5 seconds",
              "Preload hero images and critical web fonts",
              "Compress assets and serve via CDN edge servers",
              "Eliminate render-blocking JavaScript and CSS"
            ],
            interviewTip: "Interviewers look for practical profiling experience. Mention Chrome DevTools Performance panel, Lighthouse, and Web Vitals JavaScript library.",
            difficulty: "Medium",
            topic: "Browser Internals & Web Performance",
            category: "Technical Roles",
            roleId: "frontend-developer"
          }
        ]
      }
    ]
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    category: "Technical Roles",
    icon: "FiServer",
    description: "API design, database modeling, authentication, security, message queues, and caching.",
    topics: [
      {
        id: "api-caching-security",
        title: "API Design, Caching & Idempotency",
        description: "RESTful principles, idempotent operations, rate limiting, and distributed caching strategies.",
        questions: [
          {
            id: "be-api-1",
            type: "mcq",
            question: "Which HTTP method is defined by RFC 7231 as idempotent but NOT safe?",
            options: ["GET", "POST", "PUT", "DELETE"],
            correctAnswer: 2,
            explanation: "PUT is idempotent (calling it multiple times with the same payload results in the exact same server resource state) but it is NOT safe because it modifies server state. GET is safe and idempotent; POST is neither safe nor idempotent.",
            difficulty: "Medium",
            topic: "API Design, Caching & Idempotency",
            category: "Technical Roles",
            roleId: "backend-developer"
          },
          {
            id: "be-api-2",
            type: "descriptive",
            question: "Explain the Cache-Aside (Lazy Loading) pattern and how to prevent cache stampedes (thundering herd).",
            modelAnswer: "In the Cache-Aside pattern, the application first queries the cache. If data is found (cache hit), it returns it. If not found (cache miss), the application reads from the primary database, populates the cache with an expiration (TTL), and returns the data. To prevent cache stampedes when a popular key expires: (1) Use distributed mutex locking so only one request queries the database while others wait or return slightly stale data, (2) Apply probabilistic early expiration (XFetch algorithm), or (3) Use background asynchronous cache warming.",
            detailedExplanation: "Cache stampede occurs when high concurrency causes hundreds of concurrent threads to experience a cache miss simultaneously, overloading the primary database. Distributed locks (Redis Redlock or SETNX) serialize DB queries for the missing key.",
            keyPoints: [
              "Cache-Aside: App reads cache, misses query DB, app writes back to cache",
              "Stampede occurs on expiry of high-traffic hot keys",
              "Solutions: Mutex lock (SETNX), background revalidation, or jittered TTL"
            ],
            interviewTip: "Highlight that adding random jitter (e.g. TTL + random(0, 60s)) prevents bulk keys inserted simultaneously from expiring at the exact same moment.",
            difficulty: "Hard",
            topic: "API Design, Caching & Idempotency",
            category: "Technical Roles",
            roleId: "backend-developer"
          }
        ]
      }
    ]
  },
  {
    id: "react-developer",
    title: "React Developer",
    category: "Technical Roles",
    icon: "FiLayers",
    description: "Hooks, reconciliation, fiber architecture, custom hooks, and state management patterns.",
    topics: [
      {
        id: "react-hooks-perf",
        title: "React Hooks, Virtual DOM & Performance",
        description: "useMemo, useCallback, useEffect cleanup, React Fiber, and synthetic events.",
        questions: [
          {
            id: "react-1",
            type: "mcq",
            question: "Why should you pass a function to setState when updating state based on previous state (e.g., setCount(prev => prev + 1))?",
            options: [
              "It runs asynchronously on a web worker thread",
              "It guarantees access to the latest state value even during batched updates",
              "It prevents re-renders of the child components",
              "It is required by TypeScript to infer the type"
            ],
            correctAnswer: 1,
            explanation: "React batches state updates for performance. Calling setCount(count + 1) multiple times in the same tick reads the stale closure count, whereas functional updater setCount(prev => prev + 1) receives the guaranteed queue-latest state value.",
            difficulty: "Easy",
            topic: "React Hooks, Virtual DOM & Performance",
            category: "Technical Roles",
            roleId: "react-developer"
          },
          {
            id: "react-2",
            type: "descriptive",
            question: "How does the React Fiber reconciliation algorithm differ from the legacy stack reconciler?",
            modelAnswer: "The legacy Stack Reconciler operated synchronously and recursively; once started, reconciliation could not be paused or aborted, causing dropped frames on complex trees. React Fiber is a complete rewrite representing components as fiber node units of work with pointer links (child, sibling, return). Fiber breaks rendering into incremental, interruptible chunks scheduled across frames using cooperative concurrency (requestIdleCallback / MessageChannel), prioritizing user input over background data fetching.",
            detailedExplanation: "Fiber enables two distinct phases: (1) Render/Reconciliation phase (pure, can be paused, restarted, or aborted), and (2) Commit phase (synchronous DOM mutations that cannot be interrupted).",
            keyPoints: [
              "Stack reconciler was synchronous and blocking",
              "Fiber splits work into interruptible linked-list units of work",
              "Enables Concurrent React, Suspense, and selective hydration"
            ],
            interviewTip: "Clarify that useMemo and useCallback do NOT speed up execution themselves; they trade memory to preserve reference equality across renders to optimize memoized children.",
            difficulty: "Hard",
            topic: "React Hooks, Virtual DOM & Performance",
            category: "Technical Roles",
            roleId: "react-developer"
          }
        ]
      }
    ]
  },
  {
    id: "nodejs-developer",
    title: "Node.js Developer",
    category: "Technical Roles",
    icon: "FiCpu",
    description: "Event loop phases, libuv, Streams, Cluster mode, worker threads, and memory profiling.",
    topics: [
      {
        id: "node-internals",
        title: "Event Loop & Streams Architecture",
        description: "Timers, pending callbacks, poll phase, check (setImmediate), process.nextTick, and backpressure.",
        questions: [
          {
            id: "node-1",
            type: "mcq",
            question: "In what order are process.nextTick() callbacks processed relative to Promise.then() microtasks?",
            options: [
              "Promise microtasks run before process.nextTick() callbacks",
              "process.nextTick() queue is processed before Promise microtasks",
              "They run in parallel on separate libuv threads",
              "They run in the Timers phase only"
            ],
            correctAnswer: 1,
            explanation: "In Node.js, process.nextTick() callbacks belong to the nextTickQueue, which is prioritized and drained immediately after the current operation finishes, before the Promise microtask queue is processed.",
            difficulty: "Medium",
            topic: "Event Loop & Streams Architecture",
            category: "Technical Roles",
            roleId: "nodejs-developer"
          },
          {
            id: "node-2",
            type: "descriptive",
            question: "What is Backpressure in Node.js Streams and how do pipe() and pipeline() handle it?",
            modelAnswer: "Backpressure occurs when data is read from a Readable stream faster than the Writable stream can consume and write it. Without backpressure handling, unconsumed chunks accumulate in system memory, leading to high memory spikes and Node.js process crashes. When a Writable stream's internal buffer (highWaterMark) is full, stream.write(chunk) returns false. The readable stream must then pause reading until the writable stream emits the 'drain' event. stream.pipeline() automatically handles backpressure and cleans up all stream resources on error.",
            detailedExplanation: "Using pipe() without proper error handling can lead to dangling file descriptors or memory leaks if an intermediate stream errors. stream.pipeline() (from 'node:stream') provides full lifecycle cleanup and callback/promise support.",
            keyPoints: [
              "Backpressure protects memory when reader outpaces writer",
              "stream.write() returns false when buffer exceeds highWaterMark",
              "Always prefer stream.pipeline() over stream.pipe() for production error handling"
            ],
            interviewTip: "Always mention stream.pipeline() over raw .pipe() because pipeline properly destroys all streams if any stream encounters an error.",
            difficulty: "Hard",
            topic: "Event Loop & Streams Architecture",
            category: "Technical Roles",
            roleId: "nodejs-developer"
          }
        ]
      }
    ]
  },
  {
    id: "data-engineer",
    title: "Data Engineer",
    category: "Technical Roles",
    icon: "FiDatabase",
    description: "Distributed pipelines, Apache Spark, Kafka, data lakes, star schema, and orchestration.",
    topics: [
      {
        id: "distributed-pipelines",
        title: "ETL, Streaming & Data Warehousing",
        description: "Partitioning, skew, shuffling, Delta Lake / Iceberg, and dimensional modeling.",
        questions: [
          {
            id: "de-1",
            type: "mcq",
            question: "In distributed computing with Apache Spark, what is the primary cause of data shuffle across worker nodes?",
            options: [
              "Using map() transformations",
              "Wide dependency transformations such as groupByKey() or join()",
              "Narrow transformations like filter()",
              "Reading data directly from HDFS or S3"
            ],
            correctAnswer: 1,
            explanation: "Wide dependencies (groupByKey, reduceByKey, join) require partitions across different worker nodes to redistribute data based on keys, causing expensive network I/O and disk serialization known as data shuffling.",
            difficulty: "Medium",
            topic: "ETL, Streaming & Data Warehousing",
            category: "Technical Roles",
            roleId: "data-engineer"
          },
          {
            id: "de-2",
            type: "descriptive",
            question: "What is the difference between a Star Schema and a Snowflake Schema in data warehousing?",
            modelAnswer: "In a Star Schema, a centralized Fact table is directly surrounded by denormalized Dimension tables in a star shape. Queries require fewer joins, leading to faster analytical read performance at the cost of data redundancy. In a Snowflake Schema, Dimension tables are normalized into multiple related lookup tables (e.g. Product -> Category -> Department), reducing redundancy and storage footprint at the cost of more complex, slower multi-table joins.",
            detailedExplanation: "Modern cloud data warehouses (Snowflake, BigQuery, Redshift) handle storage compression efficiently, so Star Schema is almost universally preferred for business intelligence queries due to simpler query construction and optimized join algorithms.",
            keyPoints: [
              "Star Schema: Denormalized dimensions, single-hop joins to facts, fast queries",
              "Snowflake Schema: Normalized dimensions, multi-hop joins, normalized storage",
              "Star schema is standard for modern OLAP analytics"
            ],
            interviewTip: "Mention that column-oriented storage engines in modern data warehouses favor simpler join trees, making Star Schema the industry standard for analytical BI.",
            difficulty: "Medium",
            topic: "ETL, Streaming & Data Warehousing",
            category: "Technical Roles",
            roleId: "data-engineer"
          }
        ]
      }
    ]
  },
  {
    id: "ml-engineer",
    title: "Machine Learning Engineer",
    category: "Technical Roles",
    icon: "FiActivity",
    description: "Model training, feature engineering, loss functions, regularization, and model serving.",
    topics: [
      {
        id: "ml-foundations",
        title: "Model Optimization & Evaluation",
        description: "Bias-variance tradeoff, ROC-AUC, precision-recall, embeddings, and drift.",
        questions: [
          {
            id: "ml-1",
            type: "mcq",
            question: "When evaluating a binary classifier on an extremely imbalanced dataset (e.g., fraud detection with 99.8% negative class), which metric is LEAST informative?",
            options: [
              "PR-AUC (Precision-Recall AUC)",
              "F1-Score",
              "Raw Accuracy",
              "Confusion Matrix"
            ],
            correctAnswer: 2,
            explanation: "Raw Accuracy is misleading in imbalanced datasets because a trivial model predicting only the majority class achieves 99.8% accuracy while failing to detect any fraudulent transactions.",
            difficulty: "Easy",
            topic: "Model Optimization & Evaluation",
            category: "Technical Roles",
            roleId: "ml-engineer"
          },
          {
            id: "ml-2",
            type: "descriptive",
            question: "How do L1 (Lasso) and L2 (Ridge) regularization differ mathematically and in feature selection?",
            modelAnswer: "L1 regularization adds the sum of absolute values of weights (lambda * sum(|w|)) to the loss function, while L2 regularization adds the sum of squared weights (lambda * sum(w^2)). Geometrically, the L1 diamond constraint has sharp vertices on the coordinate axes, causing gradient descent to drive less important feature weights exactly to zero, resulting in sparse models and automatic feature selection. L2 circular constraint shrinks weights smoothly towards zero without setting them exactly to zero, effectively handling multicollinearity.",
            detailedExplanation: "Elastic Net combines both L1 and L2 penalties, which is useful when there are multiple correlated features and you want both feature selection and grouped feature shrinkage.",
            keyPoints: [
              "L1 (Lasso): Adds sum(|w|), produces sparse solutions, acts as feature selector",
              "L2 (Ridge): Adds sum(w^2), shrinks weights proportionally, handles collinearity",
              "ElasticNet blends both penalties"
            ],
            interviewTip: "Relate this to geometric optimization: contours of MSE tangent to the L1 diamond vs L2 hypersphere.",
            difficulty: "Medium",
            topic: "Model Optimization & Evaluation",
            category: "Technical Roles",
            roleId: "ml-engineer"
          }
        ]
      }
    ]
  }
];

