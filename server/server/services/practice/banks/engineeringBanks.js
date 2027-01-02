"use strict";

/**
 * Curated Question Banks for Core Engineering Fundamentals:
 * - Java
 * - Operating Systems
 * - Computer Networks
 * - Object-Oriented Programming (OOP)
 * - Database Management Systems (DBMS)
 */

const ENGINEERING_BANKS = {
  // ==========================================
  // JAVA (15 questions)
  // ==========================================
  java: [
    {
      questionId: "prac_java_1",
      question: "What is the primary role of the Java Virtual Machine (JVM) in the Java runtime architecture?",
      options: [
        "Executes compiled Java bytecode and translates it into platform-specific machine code via Just-In-Time (JIT) compilation",
        "Compiles .java source code files directly into .class files",
        "Acts as a development SDK containing standard libraries and debugging tools",
        "Manages database connections across distributed enterprise servers"
      ],
      correctAnswer: "Executes compiled Java bytecode and translates it into platform-specific machine code via Just-In-Time (JIT) compilation",
      explanation: "The JVM is the abstract computing machine that enables Java's 'Write Once, Run Anywhere' capability by executing compiled bytecode and managing memory.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_java_2",
      question: "How does a HashMap in Java resolve hash collisions between different keys?",
      options: [
        "Uses separate chaining with linked lists that convert to balanced Red-Black trees when bucket length exceeds 8",
        "Overwrites the previous value with the new value automatically",
        "Throws an unchecked HashCollisionException",
        "Shifts elements into adjacent empty array slots via linear probing"
      ],
      correctAnswer: "Uses separate chaining with linked lists that convert to balanced Red-Black trees when bucket length exceeds 8",
      explanation: "Java 8+ HashMaps use separate chaining; when a bucket exceeds TREEIFY_THRESHOLD (8 items) and table capacity >= 64, the linked list transforms into a Red-Black tree for O(log n) worst-case lookup.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_java_3",
      question: "What is the difference between String, StringBuilder, and StringBuffer in Java?",
      options: [
        "String is immutable; StringBuilder is mutable and not thread-safe; StringBuffer is mutable and thread-safe (synchronized)",
        "StringBuilder is immutable; String and StringBuffer are mutable",
        "StringBuffer is deprecated in modern Java; StringBuilder is preferred for multi-threading",
        "String stores characters in UTF-32; StringBuilder stores in ASCII"
      ],
      correctAnswer: "String is immutable; StringBuilder is mutable and not thread-safe; StringBuffer is mutable and thread-safe (synchronized)",
      explanation: "Strings create new objects on modification due to immutability. StringBuilder provides fast single-threaded buffer mutation, while StringBuffer synchronizes methods for thread safety.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_4",
      question: "What is the purpose of the 'volatile' keyword when applied to a variable in Java?",
      options: [
        "Ensures that reads and writes to the variable are always visible immediately across all threads by bypassing thread CPU caches",
        "Marks the variable as immutable like the final keyword",
        "Prevents the variable from being serialized by ObjectOutputStream",
        "Forces the variable to be allocated in thread stack memory rather than the heap"
      ],
      correctAnswer: "Ensures that reads and writes to the variable are always visible immediately across all threads by bypassing thread CPU caches",
      explanation: "volatile guarantees memory visibility under the Java Memory Model, ensuring changes made by one thread are immediately reflected to other threads without instruction reordering.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_java_5",
      question: "What is the difference between Checked and Unchecked exceptions in Java?",
      options: [
        "Checked exceptions (subclasses of Exception excluding RuntimeException) must be caught or declared in throws; Unchecked exceptions (subclasses of RuntimeException/Error) do not",
        "Checked exceptions crash the JVM immediately; Unchecked exceptions are logged to console",
        "Unchecked exceptions are checked at compile time; Checked exceptions occur at runtime",
        "Checked exceptions can only be thrown by native C code"
      ],
      correctAnswer: "Checked exceptions (subclasses of Exception excluding RuntimeException) must be caught or declared in throws; Unchecked exceptions (subclasses of RuntimeException/Error) do not",
      explanation: "Checked exceptions represent recoverable environmental conditions enforced at compile-time, while unchecked exceptions represent programming errors (e.g. NullPointerException).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_6",
      question: "What happens when a class implements an Interface in Java 8 and beyond?",
      options: [
        "It must implement all abstract methods, and can optionally inherit or override 'default' and 'static' methods provided by the interface",
        "It can only implement one single interface per class",
        "It cannot declare private instance variables",
        "It must override all static interface methods"
      ],
      correctAnswer: "It must implement all abstract methods, and can optionally inherit or override 'default' and 'static' methods provided by the interface",
      explanation: "Java 8 introduced default and static interface methods, allowing interfaces to provide concrete implementations without breaking backward compatibility for implementing classes.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_7",
      question: "What does the 'transient' keyword indicate when applied to a class field in Java?",
      options: [
        "The field should be skipped and not serialized during Java object serialization",
        "The field is stored in CPU registers for rapid execution",
        "The field can be modified only inside constructor methods",
        "The field is deleted by garbage collection after one method call"
      ],
      correctAnswer: "The field should be skipped and not serialized during Java object serialization",
      explanation: "Marking a variable transient tells the Java serialization subsystem to ignore that field when converting the object graph into a byte stream.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_8",
      question: "In Java memory architecture, where are object instances allocated versus primitive local variables?",
      options: [
        "Objects are always allocated on the Heap; local primitive variables are allocated on the Thread Stack",
        "Both are allocated entirely in the Thread Stack",
        "Both are allocated exclusively in the Metaspace",
        "Primitives are allocated on the Heap; objects are allocated on the Stack"
      ],
      correctAnswer: "Objects are always allocated on the Heap; local primitive variables are allocated on the Thread Stack",
      explanation: "All object instances and their fields live on the shared garbage-collected Heap, while method stack frames and local primitive variables live on their individual thread stacks.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_java_9",
      question: "What is the contract between equals() and hashCode() in Java?",
      options: [
        "If two objects are equal according to equals(), they MUST produce the exact same hashCode() value",
        "If two objects have the same hashCode(), they must always be equal according to equals()",
        "Overriding equals() automatically regenerates hashCode() at runtime",
        "hashCode() must return distinct negative numbers for unequal objects"
      ],
      correctAnswer: "If two objects are equal according to equals(), they MUST produce the exact same hashCode() value",
      explanation: "The contract mandates that if a.equals(b) is true, then a.hashCode() === b.hashCode() must hold; otherwise, hash-based collections like HashSet and HashMap fail to locate items.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_10",
      question: "What is a Functional Interface in Java?",
      options: [
        "An interface with exactly one abstract method that can be instantiated using lambda expressions or method references",
        "An interface that contains only static mathematical methods",
        "An interface that cannot be implemented by classes",
        "An interface that inherits from java.lang.Runnable exclusively"
      ],
      correctAnswer: "An interface with exactly one abstract method that can be instantiated using lambda expressions or method references",
      explanation: "Functional interfaces (marked with @FunctionalInterface) declare a single abstract method (SAM), enabling concise lambda implementations like Predicate, Consumer, and Function.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_java_11",
      question: "What is the purpose of the Optional<T> class introduced in Java 8?",
      options: [
        "Provides a type-level container to represent the presence or absence of a value, reducing NullPointerExceptions",
        "Enables optional compilation of code blocks based on environment flags",
        "Creates optional parameters in method signatures",
        "Wraps database queries in asynchronous promises"
      ],
      correctAnswer: "Provides a type-level container to represent the presence or absence of a value, reducing NullPointerExceptions",
      explanation: "Optional<T> encourages expressive handling of potentially missing values (via .map(), .filter(), .orElse()) rather than returning raw null references.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_java_12",
      question: "How does the synchronized keyword ensure thread safety in Java?",
      options: [
        "Acquires an intrinsic monitor lock on the target object/class so only one thread can execute the protected block at a time",
        "Converts multi-threaded code into single-threaded C code",
        "Pauses all other CPU cores until the synchronized method finishes",
        "Copies the synchronized object into each thread's private memory space"
      ],
      correctAnswer: "Acquires an intrinsic monitor lock on the target object/class so only one thread can execute the protected block at a time",
      explanation: "Every Java object has an intrinsic monitor lock. Synchronized blocks acquire this monitor upon entry and release it upon exit, preventing concurrent race conditions.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_java_13",
      question: "What is the difference between fail-fast and fail-safe iterators in Java collections?",
      options: [
        "Fail-fast iterators throw ConcurrentModificationException immediately if the collection is structurally modified during iteration; fail-safe iterators operate on a clone",
        "Fail-fast iterators ignore errors; fail-safe iterators crash the JVM",
        "Fail-safe iterators only iterate over immutable lists",
        "Fail-fast iterators can only iterate backward"
      ],
      correctAnswer: "Fail-fast iterators throw ConcurrentModificationException immediately if the collection is structurally modified during iteration; fail-safe iterators operate on a clone",
      explanation: "Fail-fast iterators (like ArrayList) track modCount and throw ConcurrentModificationException on concurrent modification; fail-safe iterators (like CopyOnWriteArrayList) traverse a copy.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_java_14",
      question: "What is the Garbage-First (G1) Garbage Collector designed for in modern JVMs?",
      options: [
        "Partitioning heap memory into equal-sized regions and prioritizing collection of regions with the most reclaimable garbage within a latency target",
        "Collecting all garbage instantly on application startup",
        "Freeing only heap objects created in the first 5 seconds of execution",
        "Offloading garbage collection to external Redis instances"
      ],
      correctAnswer: "Partitioning heap memory into equal-sized regions and prioritizing collection of regions with the most reclaimable garbage within a latency target",
      explanation: "G1 GC divides the heap into regions, tracking which regions hold the most garbage ('garbage-first') and collecting them incrementally to achieve predictable low pause times.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_java_15",
      question: "What is Type Erasure in Java Generics?",
      options: [
        "The compiler removes all generic type parameter information during compilation, replacing them with bounds or Object in bytecode",
        "Deleting variable names from bytecode to save disk space",
        "Converting dynamic types to static C++ structs at runtime",
        "A runtime exception caused by assigning invalid types to lists"
      ],
      correctAnswer: "The compiler removes all generic type parameter information during compilation, replacing them with bounds or Object in bytecode",
      explanation: "To preserve backward compatibility with pre-generic Java versions, the compiler erases generic type parameters at compile-time and inserts necessary type casts into the bytecode.",
      difficulty: "hard",
      category: "technical",
    },
  ],

  // ==========================================
  // OPERATING SYSTEMS (15 questions)
  // ==========================================
  "operating systems": [
    {
      questionId: "prac_os_1",
      question: "What is the fundamental difference between a Process and a Thread in modern operating systems?",
      options: [
        "A process has its own independent address space and system resources; threads belong to a process and share its address space and memory",
        "A thread has an independent memory space; processes share memory",
        "Threads cannot run concurrently on multi-core processors",
        "Processes have lower context switching overhead than threads"
      ],
      correctAnswer: "A process has its own independent address space and system resources; threads belong to a process and share its address space and memory",
      explanation: "Processes are isolated execution environments with dedicated page tables and file descriptors; threads are lightweight execution units within a process sharing heap and code.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_os_2",
      question: "What are the four necessary conditions that must hold simultaneously for a Deadlock to occur (Coffman conditions)?",
      options: [
        "Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait",
        "Race Condition, Context Switching, Paging, Virtual Memory",
        "Starvation, Semaphore lock, Priority Inversion, Mutex",
        "Throughput, Latency, Fragmentation, Scheduling"
      ],
      correctAnswer: "Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait",
      explanation: "The four Coffman conditions for deadlock are: 1) Mutual Exclusion, 2) Hold and Wait, 3) No Preemption of allocated resources, and 4) Circular Wait chain.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_3",
      question: "What is Virtual Memory and what problem does it solve in modern computing?",
      options: [
        "A memory management technique that maps virtual addresses to physical RAM/disk pages, providing process memory isolation and extending perceived RAM",
        "An encrypted RAM cache on the graphics card for gaming",
        "A CPU cache that accelerates floating point arithmetic",
        "A backup copy of the operating system kernel stored in ROM"
      ],
      correctAnswer: "A memory management technique that maps virtual addresses to physical RAM/disk pages, providing process memory isolation and extending perceived RAM",
      explanation: "Virtual memory uses the MMU (Memory Management Unit) and page tables to map process virtual addresses to physical frames, enabling uniform addressing and memory protection.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_os_4",
      question: "What is 'Thrashing' in an operating system virtual memory subsystem?",
      options: [
        "A state where the system spends significantly more time swapping pages between RAM and disk than executing user instructions",
        "A security exploit that corrupts the kernel heap",
        "When the CPU fan runs at maximum speed due to thermal overheating",
        "When two threads delete the same file simultaneously"
      ],
      correctAnswer: "A state where the system spends significantly more time swapping pages between RAM and disk than executing user instructions",
      explanation: "Thrashing occurs when active processes lack sufficient page frames to hold their working sets, causing continuous page faults and near-total system freeze.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_5",
      question: "How does a Semaphore differ from a Mutex in concurrent process synchronization?",
      options: [
        "A Mutex is a locking mechanism with ownership restricted to 1 thread; a Semaphore is a signaling integer counter allowing N concurrent accesses",
        "A Mutex can be unlocked by any thread; a Semaphore can only be unlocked by the thread that locked it",
        "A Semaphore can only hold binary values (0 or 1); a Mutex holds integers",
        "Mutices run in hardware; Semaphores run strictly in user space"
      ],
      correctAnswer: "A Mutex is a locking mechanism with ownership restricted to 1 thread; a Semaphore is a signaling integer counter allowing N concurrent accesses",
      explanation: "A Mutex provides mutual exclusion with thread ownership (only the locking thread can unlock it), whereas a counting Semaphore controls access to a pool of N shared resources.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_6",
      question: "What is a Context Switch in operating systems?",
      options: [
        "The process of saving the execution state of the current running process (registers, PC) and restoring the state of another scheduled process",
        "Switching an Ethernet network cable between two switch ports",
        "Changing display resolution from 1080p to 4K",
        "Converting high-level C code into assembly instructions"
      ],
      correctAnswer: "The process of saving the execution state of the current running process (registers, PC) and restoring the state of another scheduled process",
      explanation: "Context switching stores the active process's CPU register state into its PCB (Process Control Block) and loads the new process's state so the CPU can resume it seamlessly.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_os_7",
      question: "What happens when a CPU transitions from User Mode to Kernel Mode?",
      options: [
        "The CPU privilege level is elevated via a system call or hardware interrupt, granting unrestricted access to hardware and kernel memory",
        "The operating system restarts automatically",
        "All user processes are terminated and flushed from memory",
        "The CPU slows down its clock frequency to conserve power"
      ],
      correctAnswer: "The CPU privilege level is elevated via a system call or hardware interrupt, granting unrestricted access to hardware and kernel memory",
      explanation: "Dual-mode operation protects the system: User Mode has restricted instructions, transitioning to Ring 0 Kernel Mode via traps/syscalls to perform privileged I/O operations.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_8",
      question: "What is the difference between Internal and External Fragmentation in memory allocation?",
      options: [
        "Internal fragmentation is allocated unused memory inside a block; External fragmentation is unallocated free memory scattered between blocks",
        "External fragmentation occurs inside cache lines; Internal occurs on hard disks",
        "Internal fragmentation can be solved by paging; External cannot",
        "Internal fragmentation occurs only in 64-bit systems"
      ],
      correctAnswer: "Internal fragmentation is allocated unused memory inside a block; External fragmentation is unallocated free memory scattered between blocks",
      explanation: "Internal fragmentation occurs when allocated partitions are larger than requested (wasting space inside the block). External fragmentation occurs when total free memory is fragmented into small unusable holes.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_9",
      question: "What is a Race Condition in concurrent programming?",
      options: [
        "A flaw where the output or state of a program depends on the uncontrollable timing or execution sequence of concurrent threads",
        "When two processors compete for electric current on the motherboard",
        "A benchmark test that measures which algorithm sorts an array fastest",
        "A network collision on a half-duplex CSMA/CD Ethernet cable"
      ],
      correctAnswer: "A flaw where the output or state of a program depends on the uncontrollable timing or execution sequence of concurrent threads",
      explanation: "A race condition occurs when multiple threads access shared mutable data concurrently without synchronization, producing non-deterministic outcomes depending on thread scheduling.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_os_10",
      question: "What is the purpose of the Translation Lookaside Buffer (TLB) in computer architecture?",
      options: [
        "A high-speed hardware memory cache that stores recent virtual-to-physical page table address translations to accelerate memory access",
        "Translates binary machine code into assembly language",
        "A buffer that queues outgoing print jobs for spooling",
        "Manages network packet translation in NAT routers"
      ],
      correctAnswer: "A high-speed hardware memory cache that stores recent virtual-to-physical page table address translations to accelerate memory access",
      explanation: "The TLB caches recent virtual-to-physical page translations in the MMU, avoiding expensive multi-level page table lookups in main RAM on memory reads/writes.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_os_11",
      question: "What is the Round Robin (RR) CPU scheduling algorithm?",
      options: [
        "A preemptive scheduling algorithm that assigns each ready process a fixed time quantum in cyclic order",
        "A non-preemptive algorithm that always runs the shortest job first",
        "An algorithm that schedules processes based on highest paid user subscription",
        "A scheduling method that runs batch jobs only at midnight"
      ],
      correctAnswer: "A preemptive scheduling algorithm that assigns each ready process a fixed time quantum in cyclic order",
      explanation: "Round Robin grants each ready process a fixed time slice (quantum). If the process doesn't finish, it is preempted and returned to the back of the queue, ensuring fair responsiveness.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_os_12",
      question: "What is a Zombie Process in Unix/Linux operating systems?",
      options: [
        "A process that has completed execution but still has an entry in the process table so its parent can read its exit status code",
        "A process infected by malicious rootkit software",
        "A process whose parent terminated, leaving it adopted by init",
        "A process frozen in an infinite while loop"
      ],
      correctAnswer: "A process that has completed execution but still has an entry in the process table so its parent can read its exit status code",
      explanation: "When a process finishes, its resources are freed, but its exit status remains in the process table (as a zombie) until its parent calls wait() or waitpid() to reap it.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_os_13",
      question: "What is Priority Inversion in real-time operating systems?",
      options: [
        "When a high-priority task is indirectly blocked by a low-priority task holding a shared resource that is preempted by a medium-priority task",
        "When low-priority background processes are terminated by the OOM killer",
        "When the operating system inverts CPU clock cycles",
        "When priority values are multiplied by -1 in scheduling queues"
      ],
      correctAnswer: "When a high-priority task is indirectly blocked by a low-priority task holding a shared resource that is preempted by a medium-priority task",
      explanation: "Priority inversion occurs when a low-priority thread holds a lock needed by a high-priority thread, but intermediate-priority threads preempt the low thread, delaying the high thread indefinitely.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_os_14",
      question: "What is the Banker's Algorithm used for in operating systems?",
      options: [
        "Deadlock avoidance by simulating resource allocation to verify the system remains in a safe state before granting requests",
        "Calculating interest on cloud computing utility bills",
        "Detecting hardware disk bad sectors on storage arrays",
        "Scheduling CPU threads based on financial priority"
      ],
      correctAnswer: "Deadlock avoidance by simulating resource allocation to verify the system remains in a safe state before granting requests",
      explanation: "Dijkstra's Banker's Algorithm prevents deadlock by checking if allocating requested resources leaves the system in a safe state where every process can still eventually finish.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_os_15",
      question: "Which Inter-Process Communication (IPC) mechanism provides the fastest data exchange between processes on the same machine?",
      options: ["Shared Memory", "Unix Domain Sockets", "Named Pipes (FIFOs)", "Message Queues"],
      correctAnswer: "Shared Memory",
      explanation: "Shared memory is the fastest IPC mechanism because processes map the same physical RAM into their address spaces, allowing direct pointer reads and writes without kernel copying.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // COMPUTER NETWORKS (15 questions)
  // ==========================================
  "computer networks": [
    {
      questionId: "prac_net_1",
      question: "What are the 7 layers of the OSI model in order from Layer 1 to Layer 7?",
      options: [
        "Physical, Data Link, Network, Transport, Session, Presentation, Application",
        "Application, Presentation, Session, Transport, Network, Data Link, Physical",
        "Physical, Network, Transport, Internet, Application, Session, Presentation",
        "Link, Internet, Transport, Application, Cloud, Web, Hardware"
      ],
      correctAnswer: "Physical, Data Link, Network, Transport, Session, Presentation, Application",
      explanation: "The OSI model layers are 1: Physical, 2: Data Link, 3: Network, 4: Transport, 5: Session, 6: Presentation, and 7: Application (mnemonic: Please Do Not Throw Sausage Pizza Away).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_2",
      question: "What is the sequence of packets exchanged during the TCP Three-Way Handshake connection establishment?",
      options: [
        "SYN -> SYN-ACK -> ACK",
        "ACK -> SYN -> SYN-ACK",
        "FIN -> ACK -> FIN-ACK",
        "HELLO -> READY -> CONNECT"
      ],
      correctAnswer: "SYN -> SYN-ACK -> ACK",
      explanation: "TCP connects reliably via a 3-way handshake: Client sends SYN, Server replies with SYN-ACK, and Client completes with ACK.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_3",
      question: "What is the primary operational difference between TCP and UDP at the Transport layer?",
      options: [
        "TCP is connection-oriented, guarantees packet ordering and delivery; UDP is connectionless, lightweight, and does not guarantee delivery",
        "UDP is encrypted; TCP is unencrypted plain text",
        "TCP operates at Layer 3; UDP operates at Layer 4",
        "UDP is for web browsing; TCP is for real-time video streaming"
      ],
      correctAnswer: "TCP is connection-oriented, guarantees packet ordering and delivery; UDP is connectionless, lightweight, and does not guarantee delivery",
      explanation: "TCP provides reliable, ordered byte streams via checksums, acknowledgements, and retransmissions. UDP provides low-latency best-effort datagram delivery without handshakes.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_4",
      question: "What does the Address Resolution Protocol (ARP) do in local area networks?",
      options: [
        "Resolves a known Layer 3 IP address to a physical Layer 2 MAC address",
        "Translates domain names like google.com to IP addresses",
        "Assigns dynamic IP addresses to new connecting devices",
        "Routes packets across different autonomous systems"
      ],
      correctAnswer: "Resolves a known Layer 3 IP address to a physical Layer 2 MAC address",
      explanation: "ARP broadcasts on the local network asking 'Who has IP X.X.X.X? Tell me your MAC address', allowing Layer 2 Ethernet frame encapsulation.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_net_5",
      question: "How does DNS resolution resolve a domain name like 'api.careerforge.com' from scratch?",
      options: [
        "Recursive resolver queries Root nameserver (.) -> TLD nameserver (.com) -> Authoritative nameserver (careerforge.com) -> returns IP",
        "Browser asks the website directly over UDP port 80",
        "The ISP scans all connected routers across the internet sequentially",
        "Resolves directly using the host machine's MAC address table"
      ],
      correctAnswer: "Recursive resolver queries Root nameserver (.) -> TLD nameserver (.com) -> Authoritative nameserver (careerforge.com) -> returns IP",
      explanation: "Hierarchical DNS resolution walks from root servers (.) to top-level domain servers (.com) to the domain's authoritative nameserver to resolve the final A/AAAA record.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_net_6",
      question: "What is the function of Network Address Translation (NAT) in home and office routers?",
      options: [
        "Maps multiple private IP addresses in a local subnet to a single public IP address using unique port numbers (PAT)",
        "Encrypts internal LAN packets with AES-256",
        "Blocks incoming email spam messages",
        "Speeds up optical fiber internet signal propagation"
      ],
      correctAnswer: "Maps multiple private IP addresses in a local subnet to a single public IP address using unique port numbers (PAT)",
      explanation: "NAT enables multiple private LAN hosts (192.168.x.x) to share a single public IPv4 address by modifying IP header source addresses and tracking port mappings.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_net_7",
      question: "What is the difference between Flow Control and Congestion Control in TCP?",
      options: [
        "Flow control prevents a fast sender from overwhelming a slow receiver (Receiver Window); Congestion control prevents senders from overwhelming the network (Congestion Window)",
        "Flow control handles routing; Congestion control handles encryption",
        "Flow control operates on UDP; Congestion control operates on TCP",
        "Congestion control is managed by the client; Flow control is managed by the router"
      ],
      correctAnswer: "Flow control prevents a fast sender from overwhelming a slow receiver (Receiver Window); Congestion control prevents senders from overwhelming the network (Congestion Window)",
      explanation: "Flow control uses rwnd advertised by the receiver to protect buffer overflow. Congestion control uses cwnd and algorithms like Reno/Cubic to protect intermediary network links from dropping packets.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_net_8",
      question: "What major performance improvement was introduced in HTTP/2 compared to HTTP/1.1?",
      options: [
        "Binary multiplexing of multiple concurrent request/response streams over a single persistent TCP connection",
        "Replaced TCP completely with UDP sockets",
        "Eliminated the need for TLS/SSL certificates",
        "Compressed HTML documents into WebP images"
      ],
      correctAnswer: "Binary multiplexing of multiple concurrent request/response streams over a single persistent TCP connection",
      explanation: "HTTP/2 introduces a binary framing layer that multiplexes multiple requests concurrently over one TCP socket, eliminating HTTP/1.1 head-of-line blocking.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_net_9",
      question: "What protocol underlies HTTP/3 instead of standard TCP?",
      options: ["QUIC (built on UDP)", "SCTP", "WebSockets", "IPsec"],
      correctAnswer: "QUIC (built on UDP)",
      explanation: "HTTP/3 runs over QUIC, a transport protocol built on top of UDP that provides built-in TLS 1.3 encryption, zero-RTT connection resumption, and stream-independent packet loss recovery.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_net_10",
      question: "In IPv4 subnetting, how many usable host IP addresses are available in a /24 subnet (255.255.255.0)?",
      options: ["254", "256", "255", "128"],
      correctAnswer: "254",
      explanation: "A /24 subnet provides 2^8 = 256 addresses, minus 2 reserved addresses (the network address .0 and the broadcast address .255), leaving 254 usable host addresses.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_11",
      question: "What is the primary role of the Dynamic Host Configuration Protocol (DHCP)?",
      options: [
        "Automatically assigns IP addresses, subnet masks, default gateways, and DNS servers to client devices on a network",
        "Translates private domain names into public IP addresses",
        "Detects physical cable breaks using echo requests",
        "Compresses TCP packet headers for mobile devices"
      ],
      correctAnswer: "Automatically assigns IP addresses, subnet masks, default gateways, and DNS servers to client devices on a network",
      explanation: "DHCP automates network configuration via DORA (Discover, Offer, Request, Acknowledge), dynamically leasing IP addresses to connecting devices.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_12",
      question: "What is the Time To Live (TTL) field in an IPv4 packet header designed to prevent?",
      options: [
        "Prevents packets from circulating indefinitely in routing loops by decrementing by 1 at each router hop until reaching 0",
        "Limits the duration of a video call to 60 minutes",
        "Ensures TLS session keys expire every 24 hours",
        "Measures client internet latency to the nearest CDN edge"
      ],
      correctAnswer: "Prevents packets from circulating indefinitely in routing loops by decrementing by 1 at each router hop until reaching 0",
      explanation: "Each router that forwards an IP packet decrements its TTL field by 1. If TTL hits 0, the router drops the packet and emits an ICMP 'Time Exceeded' message, preventing infinite loops.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_net_13",
      question: "How does the TLS (Transport Layer Security) 1.3 handshake establish an encrypted session?",
      options: [
        "Uses ephemeral Diffie-Hellman (ECDHE) key exchange in a 1-RTT handshake to establish symmetric session keys with forward secrecy",
        "Transfers the server's private RSA key directly to the client browser",
        "Generates unencrypted passwords stored in browser cookies",
        "Requires a 4-way TCP handshake followed by a 3-step UDP verification"
      ],
      correctAnswer: "Uses ephemeral Diffie-Hellman (ECDHE) key exchange in a 1-RTT handshake to establish symmetric session keys with forward secrecy",
      explanation: "TLS 1.3 establishes an encrypted connection in just 1 round trip (or 0-RTT for resumed sessions) using ECDHE key exchange, ensuring Perfect Forward Secrecy.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_net_14",
      question: "What is the difference between Symmetric and Asymmetric Encryption in network security?",
      options: [
        "Symmetric encryption uses the same shared secret key for encryption and decryption; Asymmetric encryption uses a public/private key pair",
        "Asymmetric encryption is 100x faster than symmetric encryption",
        "Symmetric encryption is only for email; Asymmetric is only for disk drives",
        "Asymmetric encryption does not require mathematical algorithms"
      ],
      correctAnswer: "Symmetric encryption uses the same shared secret key for encryption and decryption; Asymmetric encryption uses a public/private key pair",
      explanation: "Symmetric ciphers (AES) use one shared key for fast bulk data encryption; asymmetric ciphers (RSA, ECC) use public/private key pairs for authentication and key exchange.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_net_15",
      question: "What is the Maximum Transmission Unit (MTU) size of a standard Ethernet network frame?",
      options: ["1500 bytes", "64 bytes", "9000 bytes", "4096 bytes"],
      correctAnswer: "1500 bytes",
      explanation: "The standard MTU for Ethernet frames is 1500 bytes. Payloads exceeding this size must be fragmented by IP unless Path MTU Discovery or Jumbo Frames (9000 bytes) are used.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // OBJECT-ORIENTED PROGRAMMING (OOP) (15 questions)
  // ==========================================
  oop: [
    {
      questionId: "prac_oop_1",
      question: "What are the four foundational pillars of Object-Oriented Programming?",
      options: [
        "Encapsulation, Abstraction, Inheritance, Polymorphism",
        "Compilation, Interpretation, Linking, Loading",
        "Classes, Objects, Functions, Arrays",
        "Recursion, Iteration, Sequencing, Selection"
      ],
      correctAnswer: "Encapsulation, Abstraction, Inheritance, Polymorphism",
      explanation: "The core pillars of OOP are Encapsulation (data hiding), Abstraction (simplifying interface), Inheritance (code reuse), and Polymorphism (many forms/substitutability).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_2",
      question: "What does the Liskov Substitution Principle (LSP) in SOLID design dictate?",
      options: [
        "Objects of a superclass should be replaceable with objects of its subclasses without breaking application correctness",
        "Classes should have only one single reason to change",
        "Software entities should be open for modification but closed for extension",
        "Clients should never be forced to depend on interfaces they do not use"
      ],
      correctAnswer: "Objects of a superclass should be replaceable with objects of its subclasses without breaking application correctness",
      explanation: "LSP requires that subtypes must preserve the contracts and behaviors of their base types, so substituting a derived class never violates caller expectations.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_3",
      question: "What is the difference between Method Overloading and Method Overriding?",
      options: [
        "Overloading is compile-time polymorphism (same method name, different parameter signatures in same class); Overriding is runtime polymorphism (redefining a superclass method in a subclass)",
        "Overriding occurs in the same class; Overloading requires a subclass",
        "Overloading requires abstract classes; Overriding requires interfaces",
        "Overriding cannot change method implementation logic"
      ],
      correctAnswer: "Overloading is compile-time polymorphism (same method name, different parameter signatures in same class); Overriding is runtime polymorphism (redefining a superclass method in a subclass)",
      explanation: "Overloading provides multiple methods with the same name but different signatures resolved at compile time. Overriding allows a subclass to provide a specific implementation resolved at runtime.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_4",
      question: "Why is 'Composition over Inheritance' widely recommended in modern software engineering?",
      options: [
        "Composition enables looser coupling, runtime behavioral flexibility, and avoids fragile base class hierarchies",
        "Inheritance consumes more RAM than composition",
        "Composition eliminates the need for unit tests",
        "Inheritance is unsupported in compiled languages"
      ],
      correctAnswer: "Composition enables looser coupling, runtime behavioral flexibility, and avoids fragile base class hierarchies",
      explanation: "Inheritance creates tight compile-time coupling and exposes subclasses to base class changes ('is-a'). Composition ('has-a') allows dynamic swapping of components and cleaner encapsulation.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_5",
      question: "What does the Dependency Inversion Principle (DIP) in SOLID state?",
      options: [
        "High-level modules should not depend on low-level modules; both should depend on abstractions (interfaces)",
        "Subclasses should never inherit private methods",
        "Database drivers should run in separate operating system threads",
        "All classes must be declared as final singletons"
      ],
      correctAnswer: "High-level modules should not depend on low-level modules; both should depend on abstractions (interfaces)",
      explanation: "DIP decouples high-level policy logic from volatile low-level details (like specific databases or APIs) by introducing shared abstractions/interfaces.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_6",
      question: "What is the difference between High Cohesion and Loose Coupling?",
      options: [
        "Cohesion measures how closely related the responsibilities inside a single module are; Coupling measures the degree of direct dependency between distinct modules",
        "Coupling is internal to a class; Cohesion is external to a class",
        "High coupling and low cohesion is the recommended architectural target",
        "Cohesion relates to database queries; Coupling relates to UI rendering"
      ],
      correctAnswer: "Cohesion measures how closely related the responsibilities inside a single module are; Coupling measures the degree of direct dependency between distinct modules",
      explanation: "Best practice demands High Cohesion (a module focuses tightly on one focused domain) and Loose Coupling (modules interact through minimal, clean interfaces).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_7",
      question: "What Creational Design Pattern ensures that a class has only one instance and provides a global access point to it?",
      options: ["Singleton Pattern", "Factory Method Pattern", "Prototype Pattern", "Builder Pattern"],
      correctAnswer: "Singleton Pattern",
      explanation: "The Singleton pattern restricts class instantiation to a single shared object across the entire application, commonly used for database connection pools or configuration managers.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_8",
      question: "What Behavioral Design Pattern defines a one-to-many dependency so that when one object changes state, all its dependents are notified and updated automatically?",
      options: ["Observer Pattern", "Strategy Pattern", "Command Pattern", "Decorator Pattern"],
      correctAnswer: "Observer Pattern",
      explanation: "The Observer pattern (the foundation of event emitters and reactive streams) decouples subjects from subscribers, notifying registered listeners when state changes.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_9",
      question: "What Structural Design Pattern allows behavior to be added to individual objects dynamically without subclassing?",
      options: ["Decorator Pattern", "Adapter Pattern", "Composite Pattern", "Facade Pattern"],
      correctAnswer: "Decorator Pattern",
      explanation: "The Decorator pattern wraps target objects in wrapper classes that implement the same interface, extending behavior (e.g., buffered streams, authentication wrappers) transparently.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_10",
      question: "What does the Open/Closed Principle (OCP) state in software design?",
      options: [
        "Software entities should be open for extension, but closed for modification",
        "Database connections should remain open during server runtime",
        "All source code must be open source under MIT licenses",
        "Methods must close all file streams before returning"
      ],
      correctAnswer: "Software entities should be open for extension, but closed for modification",
      explanation: "OCP states that you should be able to introduce new functionality (via polymorphism, plugins, or inheritance) without editing and risking existing, tested code.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_11",
      question: "What is the Diamond Problem in object-oriented inheritance?",
      options: [
        "Ambiguity arising in multiple inheritance when a subclass inherits from two superclasses that both inherit from a common ancestor class",
        "Memory fragmentation caused by allocating square matrix arrays",
        "When an interface cannot be compiled due to cyclical dependency loops",
        "When four objects create a circular deadlock in garbage collection"
      ],
      correctAnswer: "Ambiguity arising in multiple inheritance when a subclass inherits from two superclasses that both inherit from a common ancestor class",
      explanation: "If class D inherits from B and C, which both override a method from A, D does not know whether to invoke B's or C's implementation unless resolved explicitly (as in C++ virtual inheritance or Python MRO).",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_oop_12",
      question: "What is an Abstract Class and how does it differ from a pure Interface?",
      options: [
        "An abstract class can hold state (instance variables) and constructors as well as concrete methods; pure interfaces traditionally define only method contracts",
        "An abstract class cannot declare abstract methods",
        "A class can inherit multiple abstract classes simultaneously",
        "Interfaces can be instantiated directly with new Interface()"
      ],
      correctAnswer: "An abstract class can hold state (instance variables) and constructors as well as concrete methods; pure interfaces traditionally define only method contracts",
      explanation: "Abstract classes represent core identity and can hold internal state, constructors, and partial implementations, whereas interfaces represent capability contracts.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_oop_13",
      question: "What is Encapsulation and why is it important?",
      options: [
        "Bundling data with the methods that operate on that data and restricting direct outside access to internal object representation",
        "Converting code into Docker container images",
        "Serializing Java objects into encrypted binary strings",
        "Compiling multiple source code files into a single zip archive"
      ],
      correctAnswer: "Bundling data with the methods that operate on that data and restricting direct outside access to internal object representation",
      explanation: "Encapsulation protects object integrity by hiding internal fields behind private modifiers and providing controlled access via methods, preventing invalid state mutations.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_14",
      question: "What Structural Design Pattern converts the interface of a class into another interface that clients expect?",
      options: ["Adapter Pattern", "Bridge Pattern", "Flyweight Pattern", "Proxy Pattern"],
      correctAnswer: "Adapter Pattern",
      explanation: "The Adapter pattern acts as a wrapper between two incompatible interfaces, translating client calls into calls the adaptee understands.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_oop_15",
      question: "What is the Strategy Design Pattern?",
      options: [
        "Enables selecting an algorithm or business logic behavior at runtime by defining a family of interchangeable algorithm classes",
        "A project management framework for agile sprint planning",
        "A caching strategy that discards least recently used objects",
        "A compiler optimization that inlines recursive functions"
      ],
      correctAnswer: "Enables selecting an algorithm or business logic behavior at runtime by defining a family of interchangeable algorithm classes",
      explanation: "The Strategy pattern encapsulates interchangeable algorithms (e.g., payment strategies, compression methods) behind a common interface, allowing dynamic switching at runtime.",
      difficulty: "medium",
      category: "technical",
    },
  ],

  // ==========================================
  // DATABASE MANAGEMENT SYSTEMS (DBMS) (15 questions)
  // ==========================================
  dbms: [
    {
      questionId: "prac_dbms_1",
      question: "What does the ACID acronym stand for in database transaction management?",
      options: [
        "Atomicity, Consistency, Isolation, Durability",
        "Availability, Consistency, Integrity, Durability",
        "Authentication, Concurrency, Indexing, Decoupling",
        "Atomicity, Clustering, Isolation, Distribution"
      ],
      correctAnswer: "Atomicity, Consistency, Isolation, Durability",
      explanation: "ACID guarantees reliability: Atomicity (all or nothing), Consistency (preserves schema constraints), Isolation (concurrent operations do not interfere), and Durability (committed changes persist).",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_dbms_2",
      question: "In database Normalization, what requirement must a table satisfy to be in Third Normal Form (3NF)?",
      options: [
        "Must be in 2NF and have no transitive functional dependencies (non-prime attributes must depend strictly on the candidate key)",
        "Must contain no duplicate rows",
        "Must eliminate all partial primary key dependencies only",
        "Must store all data as JSON documents"
      ],
      correctAnswer: "Must be in 2NF and have no transitive functional dependencies (non-prime attributes must depend strictly on the candidate key)",
      explanation: "3NF requires a table to be in 2NF and eliminate transitive dependencies (X -> Y and Y -> Z where Z is a non-key attribute), ensuring non-keys depend only on the primary key.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_3",
      question: "What is a 'Dirty Read' concurrency anomaly in relational databases?",
      options: [
        "When a transaction reads uncommitted data written by another concurrent transaction that subsequently rolls back",
        "When a transaction re-reads a row and finds data modified by a committed transaction",
        "When a query returns corrupted physical disk sectors",
        "When a transaction reads cached data older than 24 hours"
      ],
      correctAnswer: "When a transaction reads uncommitted data written by another concurrent transaction that subsequently rolls back",
      explanation: "A dirty read occurs under the 'Read Uncommitted' isolation level when transaction A reads modified rows from transaction B before B commits; if B rolls back, A acted on invalid data.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_4",
      question: "What are the four standard SQL transaction isolation levels from lowest to highest isolation?",
      options: [
        "Read Uncommitted < Read Committed < Repeatable Read < Serializable",
        "Read Committed < Read Uncommitted < Serializable < Repeatable Read",
        "Serializable < Repeatable Read < Read Committed < Read Uncommitted",
        "None < Basic < Intermediate < Strict"
      ],
      correctAnswer: "Read Uncommitted < Read Committed < Repeatable Read < Serializable",
      explanation: "SQL-92 defines 4 levels: Read Uncommitted (dirty reads possible), Read Committed (no dirty reads), Repeatable Read (no non-repeatable reads), and Serializable (full phantom read prevention).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_5",
      question: "Why are B+ Trees predominantly chosen over binary search trees for relational database indexes?",
      options: [
        "B+ Trees have high branching factor (fan-out) minimizing disk I/O seek operations, and leaf nodes are linked for fast sequential range scans",
        "B+ Trees take zero memory storage space in RAM",
        "B+ Trees allow duplicate primary keys without collisions",
        "B+ Trees eliminate the need for transaction logging"
      ],
      correctAnswer: "B+ Trees have high branching factor (fan-out) minimizing disk I/O seek operations, and leaf nodes are linked for fast sequential range scans",
      explanation: "Disk access is slow. B+ Trees have broad nodes matching disk block sizes to keep tree depth low (3-4 levels), and leaf node linked pointers make range queries extremely fast.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_dbms_6",
      question: "What is Write-Ahead Logging (WAL) in database engine architecture?",
      options: [
        "A technique where changes are recorded to non-volatile append-only log files on disk before they are applied to the database data pages",
        "Writing query performance logs to the terminal before returning results",
        "A system that records developer comments in SQL scripts",
        "A backup process that uploads snapshots to cloud storage"
      ],
      correctAnswer: "A technique where changes are recorded to non-volatile append-only log files on disk before they are applied to the database data pages",
      explanation: "WAL guarantees Atomicity and Durability: by ensuring the redo/undo log is flushed to disk before data pages, the database can safely recover from sudden power outages or crashes.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_dbms_7",
      question: "What is the primary difference between a Clustered Index and a Non-Clustered Index?",
      options: [
        "A clustered index determines the physical storage order of the actual table rows on disk (only 1 per table); non-clustered indexes store pointers to row data",
        "Non-clustered indexes store table rows; clustered indexes store pointers",
        "A table can have up to 10 clustered indexes",
        "Clustered indexes are slower than non-clustered indexes for range queries"
      ],
      correctAnswer: "A clustered index determines the physical storage order of the actual table rows on disk (only 1 per table); non-clustered indexes store pointers to row data",
      explanation: "Since table rows can only be physically sorted one way on disk, there can only be one clustered index (typically the primary key). Non-clustered indexes maintain auxiliary lookup B-trees.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_8",
      question: "What is a Foreign Key constraint in relational databases?",
      options: [
        "A field in one table that uniquely identifies a row in another table, enforcing referential integrity between the two tables",
        "A password key used to access remote databases over the internet",
        "An encrypted SSL certificate for database replication",
        "A temporary key assigned to unauthenticated users"
      ],
      correctAnswer: "A field in one table that uniquely identifies a row in another table, enforcing referential integrity between the two tables",
      explanation: "Foreign keys enforce referential integrity by ensuring that values in the child table must match an existing primary key or unique key in the referenced parent table.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_dbms_9",
      question: "What is the difference between a Database View and a Materialized View?",
      options: [
        "A standard view is a virtual saved query executed on the fly; a materialized view persists the query results physically on disk and must be refreshed",
        "A materialized view cannot be queried using SQL SELECT",
        "Standard views are stored permanently in RAM; materialized views are not",
        "Materialized views update instantly on every write without performance cost"
      ],
      correctAnswer: "A standard view is a virtual saved query executed on the fly; a materialized view persists the query results physically on disk and must be refreshed",
      explanation: "Standard views do not store data; they re-run the underlying SQL query when invoked. Materialized views cache computed results on disk, drastically speeding up complex aggregations.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_10",
      question: "What does the Two-Phase Locking (2PL) protocol guarantee in database concurrency control?",
      options: [
        "Guarantees serializability of concurrent transactions by enforcing a Growing phase (locks acquired) and a Shrinking phase (locks released)",
        "Guarantees that deadlocks will never occur",
        "Compresses tables in two separate passes",
        "Encrypts data using two distinct secret keys"
      ],
      correctAnswer: "Guarantees serializability of concurrent transactions by enforcing a Growing phase (locks acquired) and a Shrinking phase (locks released)",
      explanation: "2PL guarantees conflict serializability by requiring that once a transaction releases a lock (enters shrinking phase), it can never acquire any further locks.",
      difficulty: "hard",
      category: "technical",
    },
    {
      questionId: "prac_dbms_11",
      question: "What is a Database Trigger?",
      options: [
        "A procedural code block that automatically executes in response to specified database events (INSERT, UPDATE, DELETE) on a table",
        "A button in a database management GUI that initiates a backup",
        "A script that restarts the database server when RAM usage exceeds 90%",
        "An alert sent to Slack when database storage is full"
      ],
      correctAnswer: "A procedural code block that automatically executes in response to specified database events (INSERT, UPDATE, DELETE) on a table",
      explanation: "Triggers are event-driven database procedures executed automatically before or after DML operations, frequently used for audit logging or enforcing business rules.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_dbms_12",
      question: "What is the CAP Theorem in distributed database systems?",
      options: [
        "A distributed data store can simultaneously provide at most two of the following three guarantees: Consistency, Availability, and Partition Tolerance",
        "Databases can only hold Characters, Arrays, and Pointers",
        "A query can have at most three JOIN statements",
        "Cloud databases must comply with Privacy, Authentication, and Confidentiality"
      ],
      correctAnswer: "A distributed data store can simultaneously provide at most two of the following three guarantees: Consistency, Availability, and Partition Tolerance",
      explanation: "Under network partitions (P), distributed databases must choose between returning consistent latest data (CP) or remaining available to accept reads/writes with stale data (AP).",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_13",
      question: "What is an index scan versus an index seek in query execution plans?",
      options: [
        "Index seek navigates the B-tree directly to target matching rows via key values; Index scan scans across the entire index tree sequentially",
        "Index seek reads table rows without using an index; Index scan uses an index",
        "Index seek is slower than index scan",
        "Index scan is only used for primary keys"
      ],
      correctAnswer: "Index seek navigates the B-tree directly to target matching rows via key values; Index scan scans across the entire index tree sequentially",
      explanation: "Index seek is an efficient O(log n) tree traversal locating specific keys. Index scan traverses the entire index leaf chain O(n), occurring when filters lack leading indexed keys.",
      difficulty: "medium",
      category: "technical",
    },
    {
      questionId: "prac_dbms_14",
      question: "What is the difference between TRUNCATE and DELETE in SQL?",
      options: [
        "TRUNCATE is a DDL operation that deallocates data pages instantly without row-by-row logging; DELETE is DML that removes rows individually with full transaction logging",
        "DELETE drops the entire table definition from the schema; TRUNCATE does not",
        "TRUNCATE can filter rows using a WHERE clause; DELETE cannot",
        "TRUNCATE activates table row-level DELETE triggers"
      ],
      correctAnswer: "TRUNCATE is a DDL operation that deallocates data pages instantly without row-by-row logging; DELETE is DML that removes rows individually with full transaction logging",
      explanation: "TRUNCATE rapidly deallocates all data pages in the table, bypassing row-level triggers and minimal logging. DELETE evaluates WHERE predicates and logs each deleted row.",
      difficulty: "easy",
      category: "technical",
    },
    {
      questionId: "prac_dbms_15",
      question: "What is a Stored Procedure and what advantage does it offer?",
      options: [
        "Precompiled collection of SQL statements stored in the database catalog that reduces network latency and provides centralized access control",
        "A physical backup tape stored in a secure data center",
        "A client-side JavaScript script that queries database tables",
        "A scheduled cron job that cleans up temp files on the server"
      ],
      correctAnswer: "Precompiled collection of SQL statements stored in the database catalog that reduces network latency and provides centralized access control",
      explanation: "Stored procedures run directly on the database engine, reducing network traffic (one procedure call vs multiple queries), reusing compiled execution plans, and enforcing security permissions.",
      difficulty: "easy",
      category: "technical",
    },
  ],
};

module.exports = {
  ENGINEERING_BANKS,
};
