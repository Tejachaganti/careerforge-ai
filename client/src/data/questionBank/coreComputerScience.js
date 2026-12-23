/**
 * Verified Question Bank Data: Core Computer Science
 * Foundational CS topics: DSA, OOP, DBMS & SQL, Operating Systems, Computer Networks.
 */

export const coreComputerScience = [
  {
    id: "programming-fundamentals",
    title: "Programming Fundamentals",
    category: "Core Computer Science",
    icon: "FiTerminal",
    description: "Variables, pointers/references, memory allocation, recursion, bitwise operations, and call stack mechanics.",
    topics: [
      {
        id: "memory-stack-heap",
        title: "Memory, Scope & Pointers",
        description: "Stack vs heap memory allocation, variable scope, pointer arithmetic, and reference semantics.",
        questions: [
          {
            id: "prog-fund-1",
            type: "mcq",
            question: "Where are local primitive variables typically allocated in compiled programming languages?",
            options: [
              "On the call Stack",
              "In the Heap memory",
              "In the Read-Only Data Segment",
              "In the CPU BIOS cache"
            ],
            correctAnswer: 0,
            explanation: "Local variables declared inside functions are stored on the call stack frame. When the function returns, its stack frame is popped and memory is deallocated automatically with zero garbage collection overhead.",
            difficulty: "Easy",
            topic: "Memory, Scope & Pointers",
            category: "Core Computer Science",
            roleId: "programming-fundamentals",
          },
          {
            id: "prog-fund-2",
            type: "descriptive",
            question: "Explain what a Stack Overflow error is and how improper recursion causes it.",
            modelAnswer: "A Stack Overflow occurs when a program attempts to use more stack memory than is allocated to its thread. Every function invocation creates a stack frame containing local variables, parameters, and the return address. When a recursive function lacks a valid base case or fails to converge toward it, infinite recursive calls are made until the thread's stack limit (typically 1MB-8MB) is exceeded, terminating the process.",
            detailedExplanation: "To prevent stack overflow in deep recursion, developers can: 1) ensure a mathematically sound base case, 2) rewrite the algorithm iteratively using an explicit loop, 3) use tail call optimization if supported by the compiler, or 4) increase thread stack size where configurable.",
            keyPoints: [
              "Each function call consumes call stack frame memory",
              "Infinite or deep recursion exhausts available thread stack space",
              "Prevention: rigorous base case, iterative transformation, tail-recursion"
            ],
            interviewTip: "Always walk through the base case first when explaining any recursive function in a technical interview.",
            difficulty: "Easy",
            topic: "Memory, Scope & Pointers",
            category: "Core Computer Science",
            roleId: "programming-fundamentals",
          }
        ]
      }
    ]
  },

  {
    id: "dsa",
    title: "Data Structures & Algorithms",
    category: "Core Computer Science",
    icon: "FiCode",
    description: "Arrays, lists, stacks, queues, trees, graphs, sorting, searching, and algorithm design paradigms.",
    topics: [
      {
        id: "arrays-strings-linkedlists",
        title: "Linear Structures (Arrays, Lists, Stacks)",
        description: "Contiguous arrays, two-pointer techniques, linked nodes, and LIFO/FIFO patterns.",
        questions: [
          {
            id: "cs-dsa-1",
            type: "mcq",
            question: "Which data structure is most appropriate to evaluate arithmetic expressions in Reverse Polish Notation (Postfix)?",
            options: ["Queue", "Stack", "Binary Heap", "Hash Table"],
            correctAnswer: 1,
            explanation: "A Stack is the standard data structure for postfix evaluation. Operands are pushed onto the stack, and when an operator is encountered, the top two operands are popped, evaluated with the operator, and the result is pushed back onto the stack.",
            difficulty: "Easy",
            topic: "Linear Structures (Arrays, Lists, Stacks)",
            category: "Core Computer Science",
            roleId: "dsa",
          },
          {
            id: "cs-dsa-2",
            type: "descriptive",
            question: "Explain the Two-Pointer technique and when it is optimal to use over nested loops.",
            modelAnswer: "The Two-Pointer technique uses two reference pointers that iterate through one or two linear collections simultaneously—often starting from opposite ends (left=0, right=n-1) or in the same direction at varying speeds (fast/slow). It reduces O(N^2) brute-force nested loops down to linear O(N) time by taking advantage of sorted properties or monotonicity.",
            detailedExplanation: "Classic use cases include: finding pairs that sum to a target in a sorted array, reversing an array in place, detecting palindromes, container with most water, and sliding window maximum/minimum calculations.",
            codeExample: {
              language: "javascript",
              code: `// Finding two numbers in sorted array that sum to target: O(N) time, O(1) space
function twoSumSorted(arr, target) {
  let left = 0;
  let right = arr.length - 1;
  while (left < right) {
    const sum = arr[left] + arr[right];
    if (sum === target) return [left, right];
    if (sum < target) left++;
    else right--;
  }
  return null;
}`
            },
            keyPoints: [
              "Replaces O(N^2) brute-force nested loops with O(N) traversal",
              "Relies on sorted order or directional monotonic properties",
              "Operates with O(1) auxiliary memory overhead"
            ],
            interviewTip: "If an array is unsorted, sorting it takes O(N log N) which is still substantially faster than O(N^2) brute force.",
            difficulty: "Medium",
            topic: "Linear Structures (Arrays, Lists, Stacks)",
            category: "Core Computer Science",
            roleId: "dsa",
          }
        ]
      },
      {
        id: "trees-graphs",
        title: "Non-Linear Structures (Trees & Graphs)",
        description: "Binary Search Trees, Traversals (BFS/DFS), Dijkstra, and Topological Sort.",
        questions: [
          {
            id: "cs-dsa-3",
            type: "mcq",
            question: "In a Graph, which algorithm finds the shortest path in an unweighted graph with optimal O(V + E) time?",
            options: [
              "Depth First Search (DFS)",
              "Breadth First Search (BFS)",
              "Dijkstra's Algorithm",
              "Bellman-Ford Algorithm"
            ],
            correctAnswer: 1,
            explanation: "BFS explores vertices level by level using a queue, guaranteeing that the first time a target node is visited in an unweighted graph, it has been reached via the minimum number of edges (shortest path) in O(V + E) time.",
            difficulty: "Easy",
            topic: "Non-Linear Structures (Trees & Graphs)",
            category: "Core Computer Science",
            roleId: "dsa",
          }
        ]
      }
    ]
  },

  {
    id: "oop",
    title: "Object-Oriented Programming",
    category: "Core Computer Science",
    icon: "FiLayers",
    description: "Encapsulation, Inheritance, Polymorphism, Abstraction, and SOLID design principles.",
    topics: [
      {
        id: "solid-principles",
        title: "OOP Pillars & SOLID Principles",
        description: "Core pillars, interfaces vs abstract classes, and single responsibility through dependency inversion.",
        questions: [
          {
            id: "cs-oop-1",
            type: "mcq",
            question: "Which SOLID principle states that high-level modules should not depend on low-level modules, but rather both should depend on abstractions?",
            options: [
              "Single Responsibility Principle",
              "Open/Closed Principle",
              "Liskov Substitution Principle",
              "Dependency Inversion Principle"
            ],
            correctAnswer: 3,
            explanation: "The Dependency Inversion Principle (the 'D' in SOLID) dictates that software should decouple high-level business policy from low-level implementation details by introducing interfaces or abstract boundaries.",
            difficulty: "Medium",
            topic: "OOP Pillars & SOLID Principles",
            category: "Core Computer Science",
            roleId: "oop",
          },
          {
            id: "cs-oop-2",
            type: "descriptive",
            question: "What is the Liskov Substitution Principle (LSP) and how does violating it break polymorphism?",
            modelAnswer: "The Liskov Substitution Principle (LSP) states that objects of a superclass should be replaceable with objects of a subclass without altering the correctness or desirable properties of the program. A subclass must fulfill all behavioral contracts of the parent class, including preconditions, postconditions, and invariant rules.",
            detailedExplanation: "A classic violation is the Square extending Rectangle problem. If Rectangle has setWidth() and setHeight() that operate independently, a Square that forces both dimensions to be equal violates the caller's reasonable postcondition that setting width does not alter height, causing unexpected bugs in calling client code.",
            keyPoints: [
              "Subtypes must be substitutable for their base types without behavioral surprises",
              "Subclasses cannot strengthen preconditions or weaken postconditions",
              "Prefer composition over inheritance when behavior diverges"
            ],
            interviewTip: "Mention the 'Square vs Rectangle' or 'Bird vs Penguin (cannot fly)' example to demonstrate instant real-world understanding.",
            difficulty: "Medium",
            topic: "OOP Pillars & SOLID Principles",
            category: "Core Computer Science",
            roleId: "oop",
          }
        ]
      }
    ]
  },

  {
    id: "dbms-sql",
    title: "DBMS & SQL",
    category: "Core Computer Science",
    icon: "FiDatabase",
    description: "Relational modeling, normalization (1NF-BCNF), ACID properties, indexing, and complex SQL joins.",
    topics: [
      {
        id: "acid-indexing",
        title: "ACID Transactions & Database Indexing",
        description: "Atomicity, Consistency, Isolation, Durability, B-Trees, and query optimization.",
        questions: [
          {
            id: "cs-db-1",
            type: "mcq",
            question: "What data structure do most modern relational database engines (PostgreSQL, MySQL InnoDB) use as the default storage structure for table indexes?",
            options: ["Hash Map", "B+ Tree", "Binary Search Tree", "Linked List"],
            correctAnswer: 1,
            explanation: "B+ Trees keep data sorted with all leaf nodes linked sequentially. This provides guaranteed O(log n) lookups and highly efficient range scans (e.g. WHERE age BETWEEN 20 AND 30) while maximizing disk page block read efficiency.",
            difficulty: "Easy",
            topic: "ACID Transactions & Database Indexing",
            category: "Core Computer Science",
            roleId: "dbms-sql",
          },
          {
            id: "cs-db-2",
            type: "descriptive",
            question: "Explain the four ACID properties in Database Management Systems with a real banking transfer example.",
            modelAnswer: "ACID guarantees database transaction reliability:\n• Atomicity: All or nothing. If $100 is debited from Account A and credited to Account B, both must succeed. If a crash occurs after debit, the entire transaction rolls back.\n• Consistency: The database transitions from one valid state to another, respecting all constraints (e.g., balance >= 0).\n• Isolation: Concurrent transactions execute without interfering. Another user reading Account A cannot see intermediate debited balances before the transaction commits.\n• Durability: Once committed, updates are permanently written to non-volatile storage (WAL/disk) and survive sudden server crashes or power failures.",
            detailedExplanation: "Isolation is controlled via levels: Read Uncommitted, Read Committed, Repeatable Read, and Serializable, balancing throughput against anomalies like dirty reads, non-repeatable reads, and phantom reads.",
            keyPoints: [
              "Atomicity: 'all or nothing' via transaction rollback logs",
              "Consistency: preserves schema rules and foreign key integrity",
              "Isolation: prevents dirty and phantom reads between concurrent transactions",
              "Durability: committed data persists across crashes via Write-Ahead Logs"
            ],
            interviewTip: "Always mention Write-Ahead Logging (WAL) when explaining Durability.",
            difficulty: "Medium",
            topic: "ACID Transactions & Database Indexing",
            category: "Core Computer Science",
            roleId: "dbms-sql",
          }
        ]
      }
    ]
  },

  {
    id: "operating-systems",
    title: "Operating Systems",
    category: "Core Computer Science",
    icon: "FiCpu",
    description: "Processes vs threads, CPU scheduling, synchronization, deadlocks, and virtual memory.",
    topics: [
      {
        id: "concurrency-memory",
        title: "Processes, Threads & Memory Management",
        description: "Context switching, race conditions, semaphores, mutexes, and paging.",
        questions: [
          {
            id: "cs-os-1",
            type: "mcq",
            question: "What are the four Coffman conditions necessary for a Deadlock to occur?",
            options: [
              "Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait",
              "Preemption, Thread Priority, Memory Leaks, Race Conditions",
              "Paging, Segmentation, Thrashing, TLB Miss",
              "Context Switch, Interrupt, Syscall, Kernel Panic"
            ],
            correctAnswer: 0,
            explanation: "All four Coffman conditions must hold simultaneously for a deadlock to exist: 1) Mutual Exclusion (non-shareable resources), 2) Hold and Wait (processes holding resources while requesting more), 3) No Preemption (resources cannot be forcibly confiscated), and 4) Circular Wait (a closed chain of processes waiting on each other).",
            difficulty: "Medium",
            topic: "Processes, Threads & Memory Management",
            category: "Core Computer Science",
            roleId: "operating-systems",
          },
          {
            id: "cs-os-2",
            type: "descriptive",
            question: "How does Virtual Memory work, and what is Thrashing?",
            modelAnswer: "Virtual memory creates an abstraction where each process believes it possesses contiguous physical memory, mapped by hardware (MMU) and the OS page table into physical RAM frames. Non-resident pages reside on disk swap space. Thrashing occurs when the system spends more time swapping pages in and out of disk storage than executing actual instructions, caused when active processes' working sets exceed physical RAM.",
            detailedExplanation: "When a process references a page not present in RAM, a Page Fault hardware interrupt is triggered. The OS fetches the page from disk and updates page table entries. If physical memory is saturated, the OS must evict pages (using algorithms like LRU). If every process is page faulting, the CPU utilization plummets while disk I/O queues spike—this is Thrashing.",
            keyPoints: [
              "Virtual address space mapped to physical RAM via MMU and Page Tables",
              "Page Fault occurs when referenced virtual page is not loaded in RAM",
              "Thrashing is severe performance collapse caused by continuous page swapping"
            ],
            interviewTip: "To recover from thrashing, the OS or sysadmin must terminate/suspend processes to reduce total active working set size below physical RAM capacity.",
            difficulty: "Medium",
            topic: "Processes, Threads & Memory Management",
            category: "Core Computer Science",
            roleId: "operating-systems",
          }
        ]
      }
    ]
  },

  {
    id: "computer-networks",
    title: "Computer Networks",
    category: "Core Computer Science",
    icon: "FiGlobe",
    description: "OSI 7-layer model, TCP/IP, 3-way handshake, HTTP/HTTPS, DNS resolution, and WebSockets.",
    topics: [
      {
        id: "protocols-handshakes",
        title: "TCP/IP, HTTP & Transport Protocols",
        description: "SYN/ACK 3-way handshake, UDP vs TCP, TLS/SSL encryption, and DNS flow.",
        questions: [
          {
            id: "cs-cn-1",
            type: "mcq",
            question: "What packets are exchanged during the TCP 3-Way Handshake to establish a reliable connection?",
            options: [
              "SYN -> SYN-ACK -> ACK",
              "ACK -> SYN -> ACK",
              "PING -> PONG -> ACK",
              "CONNECT -> ACCEPT -> READY"
            ],
            correctAnswer: 0,
            explanation: "The client sends a SYN packet with an initial sequence number (ISN). The server responds with SYN-ACK containing its own ISN and confirming client's ISN+1. The client replies with an ACK confirming server's ISN+1, establishing the full-duplex TCP socket.",
            difficulty: "Easy",
            topic: "TCP/IP, HTTP & Transport Protocols",
            category: "Core Computer Science",
            roleId: "computer-networks",
          },
          {
            id: "cs-cn-2",
            type: "descriptive",
            question: "What happens from a networking perspective when you type 'https://google.com' in your browser and press Enter?",
            modelAnswer: "1) URL Parsing: Browser extracts protocol (HTTPS) and domain (google.com).\n2) DNS Resolution: Browser checks local cache, OS cache, router cache, and resolves IP via recursive DNS resolver.\n3) TCP Handshake: Browser initiates 3-way handshake (SYN, SYN-ACK, ACK) on port 443.\n4) TLS Handshake: Client and server negotiate cipher suite, authenticate server's SSL/TLS certificate, and exchange symmetric session keys via asymmetric encryption.\n5) HTTP Request: Browser transmits HTTP GET request over encrypted TLS channel.\n6) Server Response & Render: Server returns status 200 with HTML; browser parses DOM, fetches assets, and renders the page.",
            detailedExplanation: "Modern browsers also utilize HTTP/2 or HTTP/3 (QUIC over UDP), connection multiplexing, and pre-fetching to minimize Round Trip Time (RTT).",
            keyPoints: [
              "DNS lookup: browser cache -> OS hosts -> recursive resolver -> root -> TLD -> authoritative DNS",
              "TCP 3-way handshake followed by TLS 1.3 cryptographic key exchange",
              "Encrypted HTTP GET payload sent and HTTP 200 response returned"
            ],
            interviewTip: "This is one of the most famous software engineering interview questions. Be structured: DNS -> TCP -> TLS -> HTTP -> Rendering.",
            difficulty: "Hard",
            topic: "TCP/IP, HTTP & Transport Protocols",
            category: "Core Computer Science",
            roleId: "computer-networks",
          }
        ]
      }
    ]
  },
  {
    id: "system-design",
    title: "System Design",
    category: "Core Computer Science",
    icon: "FiGrid",
    description: "High-level architecture, scalability, load balancing, microservices, CAP theorem, and distributed storage.",
    topics: [
      {
        id: "distributed-architecture",
        title: "Scalability, Caching & Data Partitioning",
        description: "Horizontal scaling, CDN caching, database sharding, and consensus algorithms.",
        questions: [
          {
            id: "sd-1",
            type: "mcq",
            question: "According to the CAP Theorem, which two properties can a distributed data store choose when network partitioning occurs?",
            options: [
              "Only Consistency and Availability (CA)",
              "Consistency or Availability (CP or AP)",
              "Partition Tolerance is optional and can be disabled",
              "All three (CAP) can be simultaneously guaranteed with SSDs"
            ],
            correctAnswer: 1,
            explanation: "In real distributed systems, network partitions (P) are unavoidable due to hardware/network failures. Therefore, when a partition occurs, a distributed system must trade off between Consistency (CP - refusing writes/reads to prevent stale data) or Availability (AP - continuing to accept reads/writes despite temporary divergence).",
            difficulty: "Medium",
            topic: "Scalability, Caching & Data Partitioning",
            category: "Core Computer Science",
            roleId: "system-design"
          },
          {
            id: "sd-2",
            type: "descriptive",
            question: "How does Consistent Hashing minimize data movement when scaling a distributed cache or database cluster?",
            modelAnswer: "In standard hash modulo (hash(key) % N), adding or removing a single node changes the denominator for nearly every key, resulting in approximately N/(N+1) (up to 99%) of keys needing to be remapped and migrated. Consistent Hashing maps both node identifiers and object keys onto an abstract circular ring (e.g. 0 to 2^32 - 1). A key is assigned to the first node encountered moving clockwise. When a node is added or removed, only keys lying between the affected node and its predecessor need to be moved (average K/N keys moved). Virtual nodes (vnodes) are used to distribute keys uniformly and prevent hotspots.",
            detailedExplanation: "Used in Amazon DynamoDB, Apache Cassandra, and Memcached clusters. Virtual nodes ensure that heterogeneous physical machines receive proportional hash token assignments.",
            keyPoints: [
              "Maps keys and servers onto a circular token space",
              "Adding/removing a server only reassigns K/N keys rather than all keys",
              "Virtual nodes mitigate hotspots and ensure balanced distribution"
            ],
            interviewTip: "Always bring up virtual nodes (tokens) when discussing consistent hashing to show practical engineering depth.",
            difficulty: "Hard",
            topic: "Scalability, Caching & Data Partitioning",
            category: "Core Computer Science",
            roleId: "system-design"
          }
        ]
      }
    ]
  }
];

