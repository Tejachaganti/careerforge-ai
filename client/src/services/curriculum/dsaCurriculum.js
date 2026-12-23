/**
 * CareerForge AI — Data Structures & Algorithms Complete Course Curriculum
 *
 * Comprehensive DSA curriculum from Beginner to Advanced.
 * 100% original content.
 */

export const DSA_COURSE = {
  "id": "dsa",
  "slug": "dsa",
  "aliases": [
    "dsa",
    "course-dsa",
    "algorithms"
  ],
  "title": "Data Structures & Algorithms Complete Course",
  "tagline": "Master computational thinking, asymptotic analysis (Big-O), core data structures, and algorithmic patterns.",
  "skill": "Data Structures & Algorithms",
  "category": "PROGRAMMING",
  "level": "Beginner \u2192 Advanced",
  "estimatedHours": 50,
  "description": "A complete computer science curriculum covering asymptotic time and space complexity, arrays, strings, two-pointer techniques, linked lists, stacks, queues, binary trees, graphs, sorting, searching, and dynamic programming.",
  "overview": {
    "whatYouWillLearn": [
      "Asymptotic analysis: Big-O, Big-Omega, Big-Theta, and memory space complexity",
      "Linear structures: dynamic arrays, strings, contiguous RAM, and two-pointer patterns",
      "Sliding window optimizations and O(1) hash map hashing algorithms",
      "Linked lists: pointer manipulation, cycle detection (Floyd's algorithm), and in-place reversal",
      "Stacks & Queues: LIFO, FIFO, monotonic stacks, and breadth-first queue traversal",
      "Binary Search variants: O(log N) divide-and-conquer on arrays and answer spaces",
      "Trees & Graphs: Binary Search Trees, traversals (DFS/BFS), and shortest path algorithms",
      "Dynamic Programming: memoization vs tabulation and classic LeetCode patterns",
      "Technical interview preparation and master pattern recognition matrix"
    ],
    "prerequisites": "Familiarity with at least one programming language (Python, JavaScript, Java, or C++).",
    "difficulty": "Beginner to Advanced",
    "estimatedWeeks": 8,
    "totalTopics": 12,
    "totalProjects": 2,
    "hasAssessment": true
  },
  "modules": [
    {
      "id": "dsa-mod-foundations",
      "number": 1,
      "level": "Beginner",
      "title": "Foundations & Linear Data Structures",
      "description": "Big-O asymptotic analysis, array memory layouts, two-pointer techniques, and hash map hashing algorithms.",
      "lessons": [
        {
          "id": "dsa-big-o",
          "title": "Asymptotic Complexity & Big-O Notation",
          "slug": "big-o-analysis",
          "aliases": [
            "dsa-big-o",
            "big-o",
            "time-complexity",
            "space-complexity"
          ],
          "keywords": [
            "Big-O",
            "asymptotic",
            "complexity",
            "time complexity",
            "space complexity",
            "constant",
            "linear",
            "logarithmic",
            "quadratic"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-foundations",
          "moduleTitle": "Foundations & Linear Data Structures",
          "level": "Beginner",
          "order": 1,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "Basic arithmetic & programming fundamentals"
          ],
          "objectives": [
            "Understand why Big-O characterizes scaling behavior relative to input size N rather than clock time",
            "Identify common time complexities: O(1), O(log N), O(N), O(N log N), O(N^2), and O(2^N)",
            "Differentiate auxiliary space complexity from total space complexity",
            "Drop constant factors and non-dominant terms during asymptotic reduction"
          ],
          "explanation": "Asymptotic analysis evaluates the efficiency of an algorithm by measuring how its execution time and memory consumption scale as the input size (N) grows towards infinity. Wall-clock runtimes in milliseconds vary wildly depending on CPU architecture, background OS tasks, and hardware cache. Big-O notation (O) describes the upper mathematical bound (worst-case scenario). The primary complexity tiers from most efficient to least efficient are: Constant O(1), Logarithmic O(log N), Linear O(N), Linearithmic O(N log N), Quadratic O(N^2), and Exponential O(2^N).",
          "intuition": "Think of traveling across town: walking takes time proportional to distance (Linear O(N)). Calling a friend on a mobile phone takes 2 seconds regardless of whether they are 1 block away or 5,000 miles away (Constant O(1)). Shaking hands with every person in a room requires N * (N - 1) / 2 handshakes (Quadratic O(N^2)).",
          "syntax": "// Big-O classification:\n// O(1)       - Direct array index lookup: arr[0]\n// O(log N)   - Halving the problem: Binary Search\n// O(N)       - Single pass loop: for item in list\n// O(N log N) - Efficient divide-and-conquer: MergeSort / QuickSort\n// O(N^2)     - Nested loops comparing all pairs",
          "codeExample": {
            "title": "Comparing O(1), O(N), and O(N^2) Operations in Code",
            "code": "function analyzeComplexities(numbers) {\n  // 1. Constant Time O(1) - Instant array index lookup\n  const firstElement = numbers[0];\n  console.log('O(1) Access:', firstElement);\n\n  // 2. Linear Time O(N) - Single loop visiting each item once\n  let sum = 0;\n  for (let i = 0; i < numbers.length; i++) {\n    sum += numbers[i];\n  }\n  console.log('O(N) Sum:', sum);\n\n  // 3. Quadratic Time O(N^2) - Nested loop checking all pairs\n  let duplicateFound = false;\n  for (let i = 0; i < numbers.length; i++) {\n    for (let j = i + 1; j < numbers.length; j++) {\n      if (numbers[i] === numbers[j]) {\n        duplicateFound = true;\n        break;\n      }\n    }\n  }\n  console.log('O(N^2) Duplicate Check:', duplicateFound);\n}",
            "explanation": "Demonstrates direct memory access O(1), single traversal O(N), and exhaustive pairwise comparisons O(N^2)."
          },
          "output": "For input [10, 20, 30, 40, 20]:\nO(1) Access: 10\nO(N) Sum: 120\nO(N^2) Duplicate Check: true",
          "howItWorks": [
            "Count basic CPU instruction steps as a function of input size N: f(N).",
            "Discard constant multipliers (e.g., 3N becomes N; 5 * 10^6 steps becomes O(1)).",
            "Discard non-dominant terms (e.g., N^2 + 500N + 1000 simplifies strictly to O(N^2)).",
            "Analyze memory allocations to deduce auxiliary space (memory used beyond input itself)."
          ],
          "practicalUse": "Choosing the optimal algorithm for large datasets, preventing backend server CPU spikes, and passing technical coding interviews.",
          "commonMistakes": [
            "Confusing Time Complexity with Space Complexity (e.g., recursive calls consume O(N) call stack memory even if time is linear).",
            "Failing to drop constants: describing an algorithm as O(2N) instead of O(N)."
          ],
          "bestPractices": [
            "Always aim for O(N log N) or better for sorting and searching workflows in production.",
            "Be mindful of implicit memory allocations (e.g., string concatenation inside loops can create O(N^2) memory copies)."
          ],
          "interviewTips": "Interviewers always ask: 'What is the time and space complexity of your solution?' Always state both clearly: e.g., 'This approach operates in O(N) time using O(1) auxiliary space.'",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Big-O Analysis",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "If an algorithm's execution time function is f(N) = 4N^2 + 150N + 3000, what is its formal Big-O time complexity?",
              "options": [
                "O(N^2)",
                "O(4N^2)",
                "O(N^3)",
                "O(150N)"
              ],
              "answer": "O(N^2)",
              "explanation": "In Big-O analysis, we discard constant coefficients and lower-order terms, leaving the dominant term O(N^2)."
            }
          ],
          "relatedTopics": [
            "Arrays, Dynamic Sizing & String Manipulation",
            "Two Pointers & Sliding Window Techniques"
          ]
        },
        {
          "id": "dsa-arrays-strings",
          "title": "Arrays, Dynamic Sizing & String Manipulation",
          "slug": "arrays-strings",
          "aliases": [
            "dsa-arrays-strings",
            "arrays",
            "strings",
            "dynamic-array"
          ],
          "keywords": [
            "arrays",
            "dynamic array",
            "strings",
            "contiguous memory",
            "amortized",
            "indexing"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-foundations",
          "moduleTitle": "Foundations & Linear Data Structures",
          "level": "Beginner",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Beginner",
          "prerequisites": [
            "Asymptotic Complexity & Big-O Notation"
          ],
          "objectives": [
            "Understand how arrays are stored contiguously in physical RAM",
            "Calculate direct memory addressing: address = base + (index * element_size)",
            "Understand dynamic array resizing and amortized O(1) append complexity",
            "Master string immutability and efficient string construction"
          ],
          "explanation": "An array is a linear data structure that stores elements of identical types in contiguous (unbroken) memory locations. Because elements sit sequentially in RAM, any element can be accessed in O(1) constant time using the formula: `Address(i) = BaseAddress + i * SizeOfElement`. Static arrays have a fixed size allocated at creation. Dynamic arrays (like Python lists, JavaScript arrays, and Java ArrayList) automatically resize: when full, they allocate a new memory buffer twice the size, copy existing elements over, and free the old buffer. While an individual resize takes O(N) time, doubling capacity amortizes the cost such that appending remains O(1) on average.",
          "intuition": "Think of an array like a row of reserved parking spaces with consecutive numbers (Space 101, 102, 103). To find car #3, you walk directly to Space 103 without checking spaces 101 or 102. If you need space for 10 more cars, you must rent a brand new, larger contiguous parking lot and drive all the cars over.",
          "syntax": "// Array operations & complexities:\n// Access by index: O(1)\n// Push to end (amortized): O(1)\n// Insert at beginning / unshift: O(N) (all elements must shift)\n// Delete from middle: O(N)",
          "codeExample": {
            "title": "In-Place Array Reversal & String Palindrome Check",
            "code": "function isPalindrome(str) {\n  // Clean string: alphanumeric lowercase only\n  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');\n  let left = 0;\n  let right = clean.length - 1;\n\n  // Check boundary characters inward\n  while (left < right) {\n    if (clean[left] !== clean[right]) {\n      return false;\n    }\n    left++;\n    right--;\n  }\n  return true;\n}\n\n// In-place array mutation without extra memory allocation\nfunction reverseArrayInPlace(arr) {\n  let start = 0;\n  let end = arr.length - 1;\n  while (start < end) {\n    const temp = arr[start];\n    arr[start] = arr[end];\n    arr[end] = temp;\n    start++;\n    end--;\n  }\n  return arr;\n}",
            "explanation": "Demonstrates O(N) time, O(1) space two-pointer array reversal and string palindrome validation."
          },
          "output": "isPalindrome(\"A man, a plan, a canal: Panama\") -> true\nreverseArrayInPlace([1, 2, 3, 4, 5]) -> [5, 4, 3, 2, 1]",
          "howItWorks": [
            "Array memory is contiguous: pointer arithmetic computes offset directly in hardware.",
            "Inserting or deleting at index 0 requires shifting N - 1 elements one position to the right or left, an O(N) cost.",
            "Dynamic arrays allocate doubling capacity (geometric expansion) to ensure amortized O(1) appends.",
            "Strings are immutable in JavaScript, Python, and Java; modifying strings creates new string objects in memory."
          ],
          "practicalUse": "Lookup tables, audio/video buffers, image pixel grids, matrix calculations, and sequence processing.",
          "commonMistakes": [
            "Using `arr.unshift()` or `arr.splice(0, 1)` inside loops, creating an unintentional O(N^2) algorithm due to repeated element shifting.",
            "Repeatedly concatenating strings inside a loop in Java or C++, causing massive memory allocations. Use `StringBuilder` instead."
          ],
          "bestPractices": [
            "Pre-allocate array capacity whenever the final size is known in advance to avoid repeated memory reallocation.",
            "Use two-pointer techniques to modify arrays in-place to achieve O(1) auxiliary space."
          ],
          "interviewTips": "Interviewers frequently ask: 'What is amortized time complexity in dynamic arrays?' Explain that while the Nth append that triggers doubling takes O(N) time, the previous N operations took O(1). Spreading the copying cost across all N elements yields an amortized cost of O(1) per append.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Arrays & Strings",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the time complexity of inserting an element at index 0 of an array of length N?",
              "options": [
                "O(N), because every existing element must shift one position to the right in memory",
                "O(1), because the array pointer immediately jumps to index 0",
                "O(log N), using binary displacement",
                "O(N^2), due to memory fragmentation"
              ],
              "answer": "O(N), because every existing element must shift one position to the right in memory",
              "explanation": "Because arrays are contiguous, adding an item at the beginning requires moving all N elements to make room."
            }
          ],
          "relatedTopics": [
            "Asymptotic Complexity & Big-O Notation",
            "Two Pointers & Sliding Window Techniques"
          ]
        },
        {
          "id": "dsa-two-pointers",
          "title": "Two Pointers & Sliding Window Techniques",
          "slug": "two-pointers-sliding-window",
          "aliases": [
            "dsa-two-pointers",
            "two-pointers",
            "sliding-window",
            "algorithmic-patterns"
          ],
          "keywords": [
            "two pointers",
            "sliding window",
            "subarray",
            "substring",
            "optimization",
            "O(N)"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-foundations",
          "moduleTitle": "Foundations & Linear Data Structures",
          "level": "Intermediate",
          "order": 3,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Arrays, Dynamic Sizing & String Manipulation"
          ],
          "objectives": [
            "Recognize problems solvable in O(N) time using Two Pointers instead of O(N^2) brute force",
            "Implement converging pointers (left & right moving toward center on sorted arrays)",
            "Implement fast & slow pointers (Floyd's cycle detection and midpoint finding)",
            "Master fixed-size and dynamic-size Sliding Window patterns for contiguous subarrays/substrings"
          ],
          "explanation": "The Two Pointers and Sliding Window techniques are powerful algorithmic patterns used to optimize brute-force O(N^2) array/string algorithms down to linear O(N) time. The converging two-pointer approach starts pointers at opposite ends of a sorted array, moving inward based on comparison logic (e.g. Two Sum on sorted input, Container With Most Water). The sliding window pattern maintains a subarray window bounded by left and right pointers. In a fixed window, both pointers advance together; in a dynamic window, the right pointer expands the window to satisfy a condition, and the left pointer contracts it when constraints are violated.",
          "intuition": "Imagine searching for two books on a sorted shelf whose prices add up to $50. Brute force tests every book against every other book (O(N^2)). Two pointers puts your left finger on the cheapest book ($5) and right finger on the most expensive book ($60). Sum is $65 (too high) -> slide your right finger left. Sum is $45 (too low) -> slide your left finger right. You find the answer in a single sweep!",
          "syntax": "// Converging Two Pointers:\nlet left = 0, right = arr.length - 1;\nwhile (left < right) {\n  if (arr[left] + arr[right] === target) return [left, right];\n  else if (arr[left] + arr[right] < target) left++;\n  else right--;\n}\n\n// Sliding Window:\nlet windowSum = 0, maxVal = 0, left = 0;\nfor (let right = 0; right < arr.length; right++) {\n  windowSum += arr[right];\n  while (windowSum > target) { windowSum -= arr[left++]; }\n  maxVal = Math.max(maxVal, right - left + 1);\n}",
          "codeExample": {
            "title": "Max Sum Subarray of Size K (Fixed Sliding Window)",
            "code": "function maxSubarraySum(nums, k) {\n  if (nums.length < k) return null;\n  \n  let maxSum = 0;\n  let currentWindowSum = 0;\n\n  // Step 1: Calculate sum of the initial window of size k\n  for (let i = 0; i < k; i++) {\n    currentWindowSum += nums[i];\n  }\n  maxSum = currentWindowSum;\n\n  // Step 2: Slide window across remaining array in O(N) total time\n  for (let i = k; i < nums.length; i++) {\n    // Add incoming element, subtract outgoing element\n    currentWindowSum += nums[i] - nums[i - k];\n    maxSum = Math.max(maxSum, currentWindowSum);\n  }\n\n  return maxSum;\n}",
            "explanation": "Optimizes calculating the maximum sum of k consecutive elements from O(N * K) brute force down to O(N) by sliding the window."
          },
          "output": "maxSubarraySum([2, 1, 5, 1, 3, 2], 3) -> 9 (Subarray [5, 1, 3])\nExecution Time: O(N) in a single linear pass.",
          "howItWorks": [
            "A naive approach re-sums all K elements from scratch at every step: K operations * N positions = O(N * K).",
            "The sliding window recognizes that adjacent windows share K - 1 identical elements.",
            "By adding the new element entering on the right and subtracting the element leaving on the left, each step takes O(1) time.",
            "Total operations: exactly N steps -> O(N) overall time complexity using O(1) auxiliary memory."
          ],
          "practicalUse": "Network packet rate limiting, rolling financial moving averages, stock trade streak analysis, and genomic sequence matching.",
          "commonMistakes": [
            "Using Two Pointers on an unsorted array without sorting first when the problem requires monotonic value ordering.",
            "Off-by-one errors on window size bounds: forgetting whether window length is `right - left` or `right - left + 1`."
          ],
          "bestPractices": [
            "Always consider Two Pointers or Sliding Window when a problem asks for maximum, minimum, or target properties of 'contiguous subarrays or substrings'.",
            "Clearly verify whether the window size is fixed (size K) or dynamic (based on a condition like sum <= target)."
          ],
          "interviewTips": "Whenever you encounter an array problem with O(N^2) brute force, ask yourself: 'Can I sort the array in O(N log N) and use Two Pointers in O(N)?' or 'Can a Sliding Window evaluate contiguous elements in O(N)?'",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Sliding Window",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the time complexity of finding the maximum sum subarray of fixed size K using the Sliding Window pattern?",
              "options": [
                "O(N)",
                "O(N * K)",
                "O(N^2)",
                "O(log N)"
              ],
              "answer": "O(N)",
              "explanation": "Sliding window adds the incoming element and subtracts the outgoing element in O(1) time per step, giving O(N) total time."
            }
          ],
          "relatedTopics": [
            "Arrays, Dynamic Sizing & String Manipulation",
            "Hash Tables, Hash Maps & Set Lookups"
          ]
        },
        {
          "id": "dsa-hash-maps",
          "title": "Hash Tables, Hash Maps & Set Lookups",
          "slug": "hash-tables-sets",
          "aliases": [
            "dsa-hash-maps",
            "hash-table",
            "hash-map",
            "hashing",
            "sets"
          ],
          "keywords": [
            "hash map",
            "hash table",
            "hash set",
            "hashing",
            "collision",
            "separate chaining",
            "open addressing",
            "O(1)"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-foundations",
          "moduleTitle": "Foundations & Linear Data Structures",
          "level": "Intermediate",
          "order": 4,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Two Pointers & Sliding Window Techniques"
          ],
          "objectives": [
            "Understand how hash functions map arbitrary keys to integer array buckets",
            "Understand collision resolution strategies: Separate Chaining vs Open Addressing",
            "Analyze average case O(1) lookups vs worst case O(N) bucket degradation",
            "Apply Hash Maps to solve classic interview problems (Two Sum, Anagrams, Frequency Counting)"
          ],
          "explanation": "A Hash Table (or Hash Map) is an associative data structure that stores key-value pairs, offering average-case O(1) time complexity for insertion, deletion, and lookup. It works by running a key through a deterministic hash function that outputs an integer index into an underlying bucket array. Because multiple distinct keys can produce the same hash index (a collision), hash tables employ collision resolution algorithms: Separate Chaining (each bucket holds a linked list or red-black tree of colliding entries) or Open Addressing (probing linearly or quadratically for the next open slot). A Hash Set is simply a hash map that stores keys with dummy values, providing O(1) membership testing.",
          "intuition": "Think of a hash table like a coat check room with 1,000 numbered hooks. When you hand in your coat with name 'Smith', a mathematical formula instantly computes hook #412. When you return, the attendant computes hook #412 again and fetches your coat instantly, without searching through all 1,000 coats.",
          "syntax": "// JavaScript Map & Set usage:\nconst map = new Map();\nmap.set('user_101', { name: 'Alice', role: 'Engineer' });\nconst user = map.get('user_101'); // O(1) lookup\n\nconst set = new Set([1, 2, 3, 2, 1]); // Deduplicates to {1, 2, 3}\nset.has(2); // O(1) check",
          "codeExample": {
            "title": "Solving Two Sum in O(N) Time Using a Hash Map",
            "code": "function twoSum(nums, target) {\n  // Key: number needed, Value: index where complement occurred\n  const seen = new Map();\n\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    \n    // O(1) average lookup\n    if (seen.has(complement)) {\n      return [seen.get(complement), i];\n    }\n    \n    seen.set(nums[i], i);\n  }\n\n  return [];\n}",
            "explanation": "Eliminates O(N^2) nested loops by checking if the required complement exists in a hash map in O(1) time, yielding O(N) overall time."
          },
          "output": "twoSum([2, 7, 11, 15], 9) -> [0, 1] (nums[0] + nums[1] = 2 + 7 = 9)\ntwoSum([3, 2, 4], 6) -> [1, 2] (nums[1] + nums[2] = 2 + 4 = 6)",
          "howItWorks": [
            "A hash function computes a numerical hash code from the key: `hash = hashFunction(key)`.",
            "The bucket index is calculated via modulo: `index = hash % bucketArrayLength`.",
            "The key-value pair is stored in the bucket.",
            "If a collision occurs (two keys map to same index), Separate Chaining links entries in that bucket.",
            "If the Load Factor (items / buckets) exceeds a threshold (typically 0.75), the table doubles its capacity and rehashes all keys."
          ],
          "practicalUse": "Database indexing, caching layers (Redis, in-memory caches), deduplicating datasets, counting word/token frequencies, and routing tables.",
          "commonMistakes": [
            "Assuming Hash Map lookups are always guaranteed O(1). If a malicious adversary supplies keys with identical hashes (hash collision attack), performance degrades to O(N). Modern languages mitigate this using balanced trees in buckets.",
            "Using mutable objects as keys in languages like Java or Python: if the object mutates after insertion, its hash code changes and it becomes unfindable."
          ],
          "bestPractices": [
            "Trade space for time: allocating an O(N) hash map to transform an O(N^2) brute-force algorithm to O(N) is usually the winning trade-off.",
            "Use specialized primitive maps when performance is critical to avoid object boxing overhead."
          ],
          "interviewTips": "Interviewers frequently ask: 'What happens when two keys hash to the same bucket in a Hash Map?' Be ready to explain Separate Chaining (linked lists or balanced trees) and Open Addressing (linear probing).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Hash Maps",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the average-case time complexity of inserting and looking up a key in a well-balanced Hash Map?",
              "options": [
                "O(1)",
                "O(log N)",
                "O(N)",
                "O(N log N)"
              ],
              "answer": "O(1)",
              "explanation": "A hash function maps keys directly to bucket indices in constant time, achieving O(1) average lookup and insertion."
            }
          ],
          "relatedTopics": [
            "Two Pointers & Sliding Window Techniques",
            "Singly & Doubly Linked Lists: Pointers & In-Place Reversal"
          ]
        }
      ]
    },
    {
      "id": "dsa-mod-structures",
      "number": 2,
      "level": "Intermediate",
      "title": "Linked & Abstract Data Structures",
      "description": "Linked list pointer mechanics, cycle detection, LIFO stacks, FIFO queues, monotonic structures, and divide-and-conquer binary search.",
      "lessons": [
        {
          "id": "dsa-linked-lists",
          "title": "Singly & Doubly Linked Lists: Pointers & In-Place Reversal",
          "slug": "linked-lists",
          "aliases": [
            "dsa-linked-lists",
            "linked-list",
            "singly-linked-list",
            "doubly-linked-list"
          ],
          "keywords": [
            "linked list",
            "nodes",
            "pointers",
            "singly linked",
            "doubly linked",
            "Floyd cycle",
            "reverse"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-structures",
          "moduleTitle": "Linked & Abstract Data Structures",
          "level": "Intermediate",
          "order": 1,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Hash Tables, Hash Maps & Set Lookups"
          ],
          "objectives": [
            "Contrast linked node pointer structures with contiguous array memory allocations",
            "Implement node insertion and deletion at head, tail, and arbitrary positions in O(1) vs O(N) time",
            "Reverse a singly linked list iteratively in-place using three pointers (`prev`, `curr`, `next`)",
            "Detect cycles and loops using Floyd's Tortoise and Hare algorithm"
          ],
          "explanation": "A Linked List is a linear collection of data elements called nodes, where each node contains a data value and a pointer (reference) to the next node in memory. Unlike arrays, linked list nodes are NOT stored in contiguous memory; they are scattered across the heap, connected via memory addresses. A Singly Linked List has one pointer per node (`next`); a Doubly Linked List has two pointers (`prev` and `next`), allowing bidirectional traversal. Inserting or deleting at the head of a linked list is O(1) constant time, but accessing an element by index requires traversing pointers from the head, taking O(N) linear time.",
          "intuition": "Think of a scavenger hunt: each clue is a note in a bottle hidden in a different room of a mansion (scattered nodes). Clue #1 gives the location of Clue #2, Clue #2 points to Clue #3. You cannot jump directly to Clue #5 without following the chain room by room.",
          "syntax": "// Node definition and in-place reversal pattern:\nclass ListNode {\n  constructor(val, next = null) {\n    this.val = val;\n    this.next = next;\n  }\n}\n\nlet prev = null, curr = head;\nwhile (curr) {\n  let nextNode = curr.next;\n  curr.next = prev;\n  prev = curr;\n  curr = nextNode;\n}",
          "codeExample": {
            "title": "In-Place Singly Linked List Reversal & Cycle Detection",
            "code": "class ListNode {\n  constructor(val, next = null) {\n    this.val = val;\n    this.next = next;\n  }\n}\n\n// 1. In-place linked list reversal O(N) time, O(1) space\nfunction reverseLinkedList(head) {\n  let prev = null;\n  let current = head;\n  \n  while (current !== null) {\n    const nextTemp = current.next; // Store next reference\n    current.next = prev;           // Reverse pointer backwards\n    prev = current;                // Advance prev forward\n    current = nextTemp;            // Advance current forward\n  }\n  \n  return prev; // New head of the reversed list\n}\n\n// 2. Floyd's Tortoise and Hare cycle detection\nfunction hasCycle(head) {\n  let slow = head;\n  let fast = head;\n  \n  while (fast !== null && fast.next !== null) {\n    slow = slow.next;       // 1 step\n    fast = fast.next.next;  // 2 steps\n    if (slow === fast) {\n      return true; // Pointers met: cycle confirmed\n    }\n  }\n  \n  return false; // Fast reached end of list\n}",
            "explanation": "Demonstrates three-pointer iterative in-place list reversal and Floyd's cycle detection algorithm."
          },
          "output": "Reversing list: 1 -> 2 -> 3 -> 4 -> null\nYields: 4 -> 3 -> 2 -> 1 -> null\nCycle check on circular list returns: true",
          "howItWorks": [
            "Each `ListNode` object allocates independent heap memory containing `val` and `next`.",
            "Inserting at the head: `newNode.next = head; head = newNode;` executes in O(1) time without moving other elements.",
            "In reversal, the three pointers (`prev`, `current`, `nextTemp`) step through the list, flipping pointers backward without allocating new nodes.",
            "In Floyd's algorithm, the fast pointer travels at 2x speed relative to slow; if a loop exists, the mathematical relative speed of 1 node/step guarantees they will intersect."
          ],
          "practicalUse": "LRU Caches (combined with hash maps), music playlists, undo/redo buffers, file system FAT tables, and memory heap allocation free lists.",
          "commonMistakes": [
            "Losing reference to the rest of the list: reassigning `current.next` before caching `current.next` in a temporary variable orphans all remaining nodes, causing memory leaks.",
            "Null pointer exceptions: checking `fast.next.next` without first verifying that `fast` and `fast.next` are both non-null."
          ],
          "bestPractices": [
            "Use a Dummy / Sentinel Head node (`const dummy = new ListNode(0); dummy.next = head;`) to simplify edge cases when modifying the head node.",
            "Always diagram pointer reassignments on paper or whiteboard before writing code."
          ],
          "interviewTips": "Interviewers love testing linked lists because they require precise pointer manipulation without crashes. Practice in-place reversal, merging two sorted lists, finding the middle node in one pass, and Floyd's cycle start detection.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Linked Lists",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the time and auxiliary space complexity of reversing a singly linked list iteratively in-place?",
              "options": [
                "Time: O(N), Auxiliary Space: O(1)",
                "Time: O(N^2), Auxiliary Space: O(N)",
                "Time: O(1), Auxiliary Space: O(1)",
                "Time: O(N), Auxiliary Space: O(N)"
              ],
              "answer": "Time: O(N), Auxiliary Space: O(1)",
              "explanation": "Iterative reversal visits every node once in O(N) time and only uses three pointer variables, consuming O(1) auxiliary space."
            }
          ],
          "relatedTopics": [
            "Hash Tables, Hash Maps & Set Lookups",
            "Stacks, Queues & Monotonic Patterns"
          ]
        },
        {
          "id": "dsa-stacks-queues",
          "title": "Stacks, Queues & Monotonic Patterns",
          "slug": "stacks-queues",
          "aliases": [
            "dsa-stacks-queues",
            "stacks",
            "queues",
            "monotonic-stack",
            "fifo",
            "lifo"
          ],
          "keywords": [
            "stack",
            "queue",
            "LIFO",
            "FIFO",
            "monotonic stack",
            "valid parentheses",
            "BFS"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-structures",
          "moduleTitle": "Linked & Abstract Data Structures",
          "level": "Intermediate",
          "order": 2,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Singly & Doubly Linked Lists: Pointers & In-Place Reversal"
          ],
          "objectives": [
            "Understand Stack Last-In-First-Out (LIFO) and Queue First-In-First-Out (FIFO) semantics",
            "Implement Stacks and Queues using dynamic arrays and doubly linked lists",
            "Solve parsing and matching problems (e.g., Valid Parentheses) using Stacks",
            "Apply Monotonic Stacks to solve 'Next Greater Element' in O(N) time"
          ],
          "explanation": "Stacks and Queues are fundamental abstract data types with restricted access patterns. A Stack follows Last-In, First-Out (LIFO): elements are added (pushed) and removed (popped) exclusively from the top, operating in O(1) time. Stacks govern function call stacks, undo history, and syntax parsing. A Queue follows First-In, First-Out (FIFO): elements enter at the rear (enqueue) and exit from the front (dequeue), operating in O(1) time. Queues power printer spoolers, task scheduling, and Breadth-First Search (BFS). A Monotonic Stack maintains elements in strictly increasing or decreasing order, solving range-boundary problems in linear time.",
          "intuition": "A Stack is a stack of dinner plates at a buffet: the last plate placed on top is the first plate taken. A Queue is a line of people waiting for coffee: the first person to arrive is the first person served.",
          "syntax": "// Stack: push() and pop() - LIFO\nconst stack = [];\nstack.push('A');\nconst top = stack.pop(); // Returns 'A'\n\n// Queue: enqueue and dequeue - FIFO\nconst queue = [];\nqueue.push('Job 1');\nconst nextJob = queue.shift(); // Dequeues 'Job 1'",
          "codeExample": {
            "title": "Valid Parentheses Checker & Monotonic Next Greater Element",
            "code": "// 1. Valid Parentheses using a LIFO Stack\nfunction isValidParentheses(s) {\n  const stack = [];\n  const pairs = { ')': '(', '}': '{', ']': '[' };\n\n  for (const char of s) {\n    if (char === '(' || char === '{' || char === '[') {\n      stack.push(char);\n    } else if (pairs[char]) {\n      if (stack.pop() !== pairs[char]) return false;\n    }\n  }\n  return stack.length === 0;\n}\n\n// 2. Monotonic Decreasing Stack: Next Greater Element in O(N)\nfunction nextGreaterElement(nums) {\n  const result = new Array(nums.length).fill(-1);\n  const stack = []; // Stores indices\n\n  for (let i = 0; i < nums.length; i++) {\n    while (stack.length > 0 && nums[i] > nums[stack[stack.length - 1]]) {\n      const prevIndex = stack.pop();\n      result[prevIndex] = nums[i];\n    }\n    stack.push(i);\n  }\n  return result;\n}",
            "explanation": "Illustrates parsing nested brackets with a stack, and finding the next greater element for every item in O(N) time with a monotonic stack."
          },
          "output": "isValidParentheses(\"({[]})\") -> true\nisValidParentheses(\"([)]\") -> false\nnextGreaterElement([2, 1, 2, 4, 3]) -> [4, 2, 4, -1, -1]",
          "howItWorks": [
            "Stack operations (`push`, `pop`, `peek`) access only the topmost memory slot in O(1) time.",
            "In `isValidParentheses`, opening brackets wait on the stack until matched by their corresponding closing bracket.",
            "In `nextGreaterElement`, the monotonic stack ensures that every element is pushed and popped at most once.",
            "Total operations across all elements: 2N -> strictly O(N) linear time complexity.",
            "Queue operations (`enqueue`, `dequeue`) maintain head and tail pointers to achieve O(1) insertion and removal."
          ],
          "practicalUse": "Browser back/forward history, compiler syntax trees, depth-first and breadth-first traversals, rate limiting queues, and printer job schedulers.",
          "commonMistakes": [
            "Using JavaScript's `arr.shift()` for queues on large datasets: `shift()` is O(N) because it moves all elements. For production queues, use a Doubly Linked List or ring buffer for O(1) dequeuing.",
            "Popping from an empty stack without checking `stack.length > 0`, causing undefined or underflow errors."
          ],
          "bestPractices": [
            "Use Stacks whenever you need to backtrack, inspect the most recently encountered item, or match nested structures.",
            "Use Queues whenever processing items in strict chronological order of arrival."
          ],
          "interviewTips": "Interviewers frequently ask you to implement a Queue using two Stacks (`QueueWithStacks`), or test your understanding of Monotonic Stacks (Daily Temperatures, Largest Rectangle in Histogram).",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Stacks & Queues",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "Which data structure follows the First-In, First-Out (FIFO) principle?",
              "options": [
                "Queue",
                "Stack",
                "Binary Search Tree",
                "Hash Map"
              ],
              "answer": "Queue",
              "explanation": "A Queue enforces First-In, First-Out (FIFO) order: the first element added to the queue is the first to be removed."
            }
          ],
          "relatedTopics": [
            "Singly & Doubly Linked Lists: Pointers & In-Place Reversal",
            "Binary Search & Divide-and-Conquer Algorithms"
          ]
        },
        {
          "id": "dsa-binary-search",
          "title": "Binary Search & Divide-and-Conquer Algorithms",
          "slug": "binary-search",
          "aliases": [
            "dsa-binary-search",
            "binary-search",
            "divide-and-conquer",
            "bsearch"
          ],
          "keywords": [
            "binary search",
            "divide and conquer",
            "O(log N)",
            "sorted array",
            "lower bound",
            "upper bound"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-structures",
          "moduleTitle": "Linked & Abstract Data Structures",
          "level": "Intermediate",
          "order": 3,
          "duration": "18 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Stacks, Queues & Monotonic Patterns"
          ],
          "objectives": [
            "Understand how Binary Search cuts search spaces in half in O(log N) time",
            "Prevent integer overflow when calculating midpoints (`mid = low + Math.floor((high - low) / 2)`)",
            "Implement iterative and recursive binary search variants",
            "Apply binary search on answer spaces (e.g. Koko Eating Bananas, Capacity to Ship Packages)"
          ],
          "explanation": "Linear search checks every element one by one in O(N) time. Binary Search is a divide-and-conquer algorithm that finds the position of a target value within a SORTED array in O(log N) time. It works by comparing the target value to the middle element of the array: if they match, search succeeds; if the target is smaller, the search continues in the left half; if larger, in the right half. Because the search space halves at every step, even an array of 4 billion elements requires no more than 32 comparisons.",
          "intuition": "Think of guessing a secret number between 1 and 100 where the host tells you 'higher' or 'lower'. You don't guess 1, 2, 3... You guess 50. If 'lower', you guess 25. You eliminate half the remaining numbers on every single question.",
          "syntax": "// Standard iterative binary search template:\nlet low = 0, high = arr.length - 1;\nwhile (low <= high) {\n  const mid = low + Math.floor((high - low) / 2);\n  if (arr[mid] === target) return mid;\n  else if (arr[mid] < target) low = mid + 1;\n  else high = mid - 1;\n}\nreturn -1; // Not found",
          "codeExample": {
            "title": "Robust Iterative Binary Search & Lower Bound Template",
            "code": "// 1. Exact match binary search\nfunction binarySearch(nums, target) {\n  let low = 0;\n  let high = nums.length - 1;\n\n  while (low <= high) {\n    // Safe midpoint calculation avoiding integer overflow\n    const mid = low + Math.floor((high - low) / 2);\n\n    if (nums[mid] === target) {\n      return mid;\n    } else if (nums[mid] < target) {\n      low = mid + 1; // Discard left half\n    } else {\n      high = mid - 1; // Discard right half\n    }\n  }\n\n  return -1; // Target not present\n}\n\n// 2. Binary search on answer space: find square root integer\nfunction mySqrt(x) {\n  if (x < 2) return x;\n  let low = 1, high = Math.floor(x / 2), ans = 1;\n  while (low <= high) {\n    const mid = low + Math.floor((high - low) / 2);\n    if (mid * mid <= x) {\n      ans = mid;\n      low = mid + 1;\n    } else {\n      high = mid - 1;\n    }\n  }\n  return ans;\n}",
            "explanation": "Illustrates safe midpoint calculation, standard binary search, and binary search applied to a mathematical answer space."
          },
          "output": "binarySearch([2, 5, 8, 12, 16, 23, 38, 56, 72, 91], 23) -> Index 5\nbinarySearch([1, 3, 5, 7], 4) -> -1\nmySqrt(28) -> 5 (since 5^2 = 25 <= 28 < 36)",
          "howItWorks": [
            "Input array MUST be sorted.",
            "At each iteration, the midpoint index is computed in O(1) time.",
            "One comparison eliminates N / 2 elements.",
            "The number of steps required to reduce N to 1 is log2(N).",
            "Runs in O(log N) time and O(1) auxiliary space."
          ],
          "practicalUse": "Database B-Tree index traversal, git bisect (finding bug-introducing commits), search autocomplete engines, and resource allocation problems.",
          "commonMistakes": [
            "Writing `const mid = Math.floor((low + high) / 2)`. In languages with fixed-size 32-bit integers (Java, C++), `low + high` can exceed 2^31 - 1, causing an arithmetic overflow bug. Always write `low + Math.floor((high - low) / 2)`.",
            "Infinite loops caused by incorrect boundary updates: using `low = mid` or `high = mid` instead of `mid + 1` and `mid - 1`."
          ],
          "bestPractices": [
            "Always use `while (low <= high)` for standard exact-match searches.",
            "Verify whether the problem asks for the exact match, the leftmost insertion point (lower bound), or rightmost insertion point (upper bound)."
          ],
          "interviewTips": "Interviewers love 'Binary Search on the Answer': where the input array isn't sorted, but the solution space is monotonic (e.g. 'Can we ship all packages within D days at speed S? If yes, try lower speed; if no, try higher speed').",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Binary Search",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the maximum number of comparisons Binary Search requires to find a value in a sorted array of 1,000,000 elements?",
              "options": [
                "Approximately 20 comparisons",
                "500,000 comparisons",
                "1,000,000 comparisons",
                "10 comparisons"
              ],
              "answer": "Approximately 20 comparisons",
              "explanation": "Because log2(1,000,000) is approximately 19.93, binary search completes in at most 20 comparisons."
            }
          ],
          "relatedTopics": [
            "Stacks, Queues & Monotonic Patterns",
            "Recursion Foundations & Backtracking Algorithms"
          ]
        }
      ]
    },
    {
      "id": "dsa-mod-trees-graphs",
      "number": 3,
      "level": "Intermediate",
      "title": "Hierarchical Structures & Graph Algorithms",
      "description": "Recursion fundamentals, backtracking, binary trees, binary search trees, traversals, and BFS/DFS graph exploration.",
      "lessons": [
        {
          "id": "dsa-recursion-backtracking",
          "title": "Recursion Foundations & Backtracking Algorithms",
          "slug": "recursion-backtracking",
          "aliases": [
            "dsa-recursion-backtracking",
            "recursion",
            "backtracking",
            "call-stack"
          ],
          "keywords": [
            "recursion",
            "backtracking",
            "base case",
            "call stack",
            "subsets",
            "permutations",
            "N-Queens"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-trees-graphs",
          "moduleTitle": "Hierarchical Structures & Graph Algorithms",
          "level": "Intermediate",
          "order": 1,
          "duration": "20 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Binary Search & Divide-and-Conquer Algorithms"
          ],
          "objectives": [
            "Master the two mandatory components of recursion: Base Case and Recursive Step",
            "Visualize execution call stack frames and stack memory consumption",
            "Understand Backtracking: choosing, exploring, and undoing choices (backtracking)",
            "Solve classic combinatorial problems: Subsets, Permutations, and Path Finding"
          ],
          "explanation": "Recursion is a programming technique where a function solves a problem by calling itself with smaller subproblems until it reaches a terminating Base Case. Every recursive call pushes an execution frame onto the system Call Stack. Backtracking is an algorithmic approach that systematically builds candidate solutions incrementally, and abandons ('backtracks') as soon as it determines the candidate cannot lead to a valid final solution. Backtracking explores decision trees using depth-first search, following the pattern: Choose -> Explore -> Unchoose (Undo).",
          "intuition": "Think of navigating a hedge maze: at each fork, you choose a path (Choose). You walk down the path (Explore). If you hit a dead end, you walk back to the fork and erase your chalk mark (Unchoose), then try the other fork.",
          "syntax": "// Backtracking template:\nfunction backtrack(candidate, state) {\n  if (isValidSolution(candidate)) {\n    output.push([...candidate]);\n    return;\n  }\n  for (const choice of availableChoices) {\n    candidate.push(choice);     // 1. Choose\n    backtrack(candidate, state); // 2. Explore\n    candidate.pop();            // 3. Unchoose (Backtrack)\n  }\n}",
          "codeExample": {
            "title": "Generating All Subsets (Power Set) with Backtracking",
            "code": "function generateSubsets(nums) {\n  const result = [];\n  \n  function backtrack(startIndex, currentSubset) {\n    // Every visited state is a valid subset\n    result.push([...currentSubset]);\n\n    for (let i = startIndex; i < nums.length; i++) {\n      // 1. Choose\n      currentSubset.push(nums[i]);\n      // 2. Explore deeper with next index\n      backtrack(i + 1, currentSubset);\n      // 3. Unchoose (backtrack for next branch)\n      currentSubset.pop();\n    }\n  }\n\n  backtrack(0, []);\n  return result;\n}",
            "explanation": "Generates 2^N subsets by making binary include/exclude decisions and undoing choices via pop()."
          },
          "output": "generateSubsets([1, 2, 3]) ->\n[\n  [], [1], [1, 2], [1, 2, 3], \n  [1, 3], [2], [2, 3], [3]\n] (Total 2^3 = 8 subsets)",
          "howItWorks": [
            "The function initializes an empty current subset.",
            "`result.push([...currentSubset])` copies the current combination into results.",
            "The loop picks each candidate number starting from `startIndex`.",
            "The recursive call advances `startIndex + 1` to prevent duplicate elements.",
            "`currentSubset.pop()` removes the added element, restoring state for sibling choices."
          ],
          "practicalUse": "Solving puzzles (Sudoku, N-Queens), generating permutations/combinations, configuration optimization, and parsing nested expressions.",
          "commonMistakes": [
            "Forgetting or misplacing the Base Case, causing infinite recursion that crashes with a `Maximum call stack size exceeded` (Stack Overflow) error.",
            "Failing to make a shallow copy (`[...currentSubset]`) when pushing to the results array, storing references that all mutate to empty arrays when backtracking finishes."
          ],
          "bestPractices": [
            "Always define and test the Base Case first before writing recursive logic.",
            "Prune decision branches as early as possible (e.g. if sum exceeds target, return immediately) to minimize search space."
          ],
          "interviewTips": "Interviewers frequently test backtracking with Subsets, Permutations, Combination Sum, and Word Search. Master the three-step pattern: 1) Add choice, 2) Recurse, 3) Remove choice.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Recursion & Backtracking",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What critical step distinguishes a Backtracking algorithm from standard Depth-First Search?",
              "options": [
                "Undoing the choice (unchoosing) after the recursive call returns to explore sibling paths",
                "Using a while loop instead of recursion",
                "Converting the problem into a binary heap",
                "Sorting the array beforehand"
              ],
              "answer": "Undoing the choice (unchoosing) after the recursive call returns to explore sibling paths",
              "explanation": "Backtracking resets the current state (e.g. array.pop()) when returning from a recursive exploration branch."
            }
          ],
          "relatedTopics": [
            "Binary Search & Divide-and-Conquer Algorithms",
            "Binary Trees & Binary Search Trees (BST Traversals)"
          ]
        },
        {
          "id": "dsa-trees-bst",
          "title": "Binary Trees & Binary Search Trees (BST Traversals)",
          "slug": "trees-bst",
          "aliases": [
            "dsa-trees-bst",
            "binary-tree",
            "bst",
            "traversals",
            "inorder",
            "level-order"
          ],
          "keywords": [
            "binary tree",
            "BST",
            "inorder",
            "preorder",
            "postorder",
            "level order",
            "BFS",
            "DFS",
            "height"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-trees-graphs",
          "moduleTitle": "Hierarchical Structures & Graph Algorithms",
          "level": "Intermediate",
          "order": 2,
          "duration": "22 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Recursion Foundations & Backtracking Algorithms"
          ],
          "objectives": [
            "Understand hierarchical tree terminology: Root, Parent, Child, Leaf, Depth, and Height",
            "Understand the Binary Search Tree (BST) invariant: left < node < right",
            "Implement the four primary tree traversals: Pre-order, In-order, Post-order (DFS), and Level-order (BFS)",
            "Calculate tree height and validate BST correctness"
          ],
          "explanation": "A Tree is a hierarchical, non-linear data structure consisting of nodes connected by edges, with a single designated Root node and zero cycles. In a Binary Tree, every node has at most two children (`left` and `right`). A Binary Search Tree (BST) enforces the ordering property: for every node, all values in its left subtree are strictly less than the node's value, and all values in its right subtree are strictly greater. In a balanced BST, search, insertion, and deletion operate in O(log N) time. Traversals visit all nodes systematically: In-order (Left, Node, Right \u2014 visits BST keys in sorted order!), Pre-order (Node, Left, Right), Post-order (Left, Right, Node), and Level-order (breadth-first layer by layer using a Queue).",
          "intuition": "Think of a company hierarchy: the CEO is the Root. Below are VPs, directors, and managers. In a BST, it's organized like a phone directory: anyone with a name earlier in the alphabet sits in the left wing; anyone later sits in the right wing.",
          "syntax": "// Binary Tree Node definition\nclass TreeNode {\n  constructor(val, left = null, right = null) {\n    this.val = val;\n    this.left = left;\n    this.right = right;\n  }\n}\n\n// In-order traversal: Left -> Node -> Right\nfunction inOrder(root) {\n  if (!root) return;\n  inOrder(root.left);\n  console.log(root.val);\n  inOrder(root.right);\n}",
          "codeExample": {
            "title": "BST In-Order Traversal & Maximum Depth Calculation",
            "code": "class TreeNode {\n  constructor(val, left = null, right = null) {\n    this.val = val;\n    this.left = left;\n    this.right = right;\n  }\n}\n\n// 1. In-order traversal yielding strictly sorted array from BST\nfunction inorderTraversal(root) {\n  const result = [];\n  function traverse(node) {\n    if (!node) return;\n    traverse(node.left);       // Left\n    result.push(node.val);     // Node\n    traverse(node.right);      // Right\n  }\n  traverse(root);\n  return result;\n}\n\n// 2. Maximum Depth (Height) of Binary Tree using recursion\nfunction maxDepth(root) {\n  if (root === null) return 0;\n  const leftHeight = maxDepth(root.left);\n  const rightHeight = maxDepth(root.right);\n  return 1 + Math.max(leftHeight, rightHeight);\n}",
            "explanation": "Illustrates recursive In-Order traversal (which extracts sorted BST keys) and divide-and-conquer maximum depth calculation."
          },
          "output": "Given BST:\n       4\n      / \\\n     2   6\n    / \\ / \\\n   1  3 5  7\n\ninorderTraversal(root) -> [1, 2, 3, 4, 5, 6, 7] (Sorted!)\nmaxDepth(root) -> 3",
          "howItWorks": [
            "Tree algorithms leverage recursion because subtrees are themselves valid independent binary trees.",
            "`inorderTraversal` visits the leftmost leaf first, visits the parent node, then explores the right subtree.",
            "`maxDepth` computes the height of left and right subtrees and returns `1 + max(left, right)`.",
            "Level-order traversal uses a FIFO queue: enqueue root, dequeue node, visit, and enqueue its non-null children."
          ],
          "practicalUse": "Database indexing (B-Trees, B+ Trees), DOM trees in web browsers, file system folder hierarchies, abstract syntax trees (ASTs) in compilers, and autocomplete tries.",
          "commonMistakes": [
            "Validating a BST by checking only immediate children (`node.left < node && node.right > node`). This fails because a deeply nested left descendant could violate the root's value! You must pass valid min/max ranges down the recursion (`validate(node, min, max)`).",
            "Allowing a BST to degrade into a skewed linked list (inserting 1, 2, 3, 4, 5 in order), causing search time to degrade from O(log N) to O(N). Self-balancing trees (AVL, Red-Black) prevent this."
          ],
          "bestPractices": [
            "Always handle the empty tree edge case (`if (!root) return ...`) at the very top of tree functions.",
            "Use Level-Order traversal with a queue whenever a problem asks for shortest distance, layer-by-layer views, or level averages."
          ],
          "interviewTips": "Interviewers frequently ask: 'What does In-Order traversal on a Binary Search Tree produce?' Always answer immediately: 'An In-Order traversal on a BST produces values in strictly sorted ascending order!'",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Binary Trees",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "Which tree traversal order visits the nodes of a Binary Search Tree in strictly sorted ascending order?",
              "options": [
                "In-order Traversal (Left, Node, Right)",
                "Pre-order Traversal (Node, Left, Right)",
                "Post-order Traversal (Left, Right, Node)",
                "Level-order Traversal (BFS)"
              ],
              "answer": "In-order Traversal (Left, Node, Right)",
              "explanation": "Because all nodes in the left subtree are smaller and right subtree larger, In-Order traversal visits keys in ascending sorted order."
            }
          ],
          "relatedTopics": [
            "Recursion Foundations & Backtracking Algorithms",
            "Graph Representations, Breadth-First (BFS) & Depth-First (DFS) Search"
          ]
        },
        {
          "id": "dsa-graphs-bfs-dfs",
          "title": "Graph Representations, Breadth-First (BFS) & Depth-First (DFS) Search",
          "slug": "graphs-bfs-dfs",
          "aliases": [
            "dsa-graphs-bfs-dfs",
            "graphs",
            "bfs",
            "dfs",
            "adjacency-list"
          ],
          "keywords": [
            "graph",
            "BFS",
            "DFS",
            "adjacency list",
            "visited set",
            "shortest path",
            "connected components"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-trees-graphs",
          "moduleTitle": "Hierarchical Structures & Graph Algorithms",
          "level": "Intermediate",
          "order": 3,
          "duration": "22 min",
          "difficulty": "Intermediate",
          "prerequisites": [
            "Binary Trees & Binary Search Trees (BST Traversals)"
          ],
          "objectives": [
            "Model real-world networks using Vertices (Nodes) and Edges (Directed, Undirected, Weighted)",
            "Represent graphs using Adjacency Lists and Adjacency Matrices",
            "Traverse graphs using Depth-First Search (DFS) with a visited set",
            "Find shortest paths in unweighted graphs using Breadth-First Search (BFS) with a Queue"
          ],
          "explanation": "A Graph G = (V, E) is a non-linear data structure consisting of a set of vertices (nodes) connected by edges. Graphs can be directed (one-way edges, like Twitter followers) or undirected (two-way edges, like LinkedIn connections), and weighted (edges carry costs/distances) or unweighted. The two primary storage representations are the Adjacency Matrix (a 2D V x V boolean array) and the Adjacency List (a hash map or array of neighbor lists; vastly more space-efficient for sparse graphs). Breadth-First Search (BFS) uses a Queue to explore neighbors level-by-level, finding the shortest path in unweighted graphs. Depth-First Search (DFS) explores deep down a branch using recursion or a Stack before backtracking. Because graphs can contain cycles, traversals MUST track visited nodes to avoid infinite loops.",
          "intuition": "BFS is like a ripple in a pond: dropping a pebble expands outward in concentric rings (distance 1, distance 2, distance 3). DFS is like exploring a cave: you follow a tunnel as far as you can until you hit a wall, then back up to the nearest opening.",
          "syntax": "// Adjacency List representation:\nconst graph = {\n  'A': ['B', 'C'],\n  'B': ['A', 'D'],\n  'C': ['A', 'D'],\n  'D': ['B', 'C']\n};\n\n// BFS using Queue & Visited Set:\nconst queue = [startNode];\nconst visited = new Set([startNode]);\nwhile (queue.length > 0) {\n  const node = queue.shift();\n  for (const neighbor of graph[node]) {\n    if (!visited.has(neighbor)) {\n      visited.add(neighbor);\n      queue.push(neighbor);\n    }\n  }\n}",
          "codeExample": {
            "title": "Shortest Path in Unweighted Graph Using BFS",
            "code": "function shortestPathBFS(graph, start, target) {\n  const queue = [[start, 0]]; // [currentNode, distance]\n  const visited = new Set([start]);\n\n  while (queue.length > 0) {\n    const [node, distance] = queue.shift();\n\n    if (node === target) {\n      return distance; // Shortest path found!\n    }\n\n    for (const neighbor of graph[node] || []) {\n      if (!visited.has(neighbor)) {\n        visited.add(neighbor);\n        queue.push([neighbor, distance + 1]);\n      }\n    }\n  }\n\n  return -1; // Target unreachable\n}",
            "explanation": "Uses a queue to explore level-by-level, guaranteeing that the first time target is dequeued, the distance is minimal."
          },
          "output": "Given graph:\n  A -> B -> D\n  A -> C -> D\nshortestPathBFS(graph, 'A', 'D') -> 2 steps (A -> B -> D or A -> C -> D)",
          "howItWorks": [
            "BFS initializes a queue containing `[start, 0]` and records `start` in the `visited` set.",
            "At each step, the node at the front of the queue is dequeued.",
            "If the node equals `target`, the current distance is guaranteed to be minimal.",
            "Unvisited neighbors are marked visited immediately upon being enqueued (preventing duplicate queue insertions).",
            "Runs in O(V + E) time, where V is vertices and E is edges."
          ],
          "practicalUse": "Social network connection degrees (Degrees of Kevin Bacon), GPS route planning, web crawlers, dependency resolution in package managers, and peer-to-peer torrent networking.",
          "commonMistakes": [
            "Forgetting the `visited` set: in cyclic graphs, this causes infinite loops and memory exhaustion.",
            "Marking nodes as visited when dequeued rather than when enqueued, causing identical nodes to be enqueued multiple times and blowing up queue memory."
          ],
          "bestPractices": [
            "Use Adjacency Lists over Adjacency Matrices for sparse graphs (where E << V^2) to save memory (O(V + E) vs O(V^2)).",
            "Use BFS when finding the shortest path or minimum steps in an unweighted graph; use Dijkstra's algorithm for weighted graphs."
          ],
          "interviewTips": "Interviewers frequently ask graph questions disguised as grid matrices (e.g. Number of Islands, Rotting Oranges). Treat each grid cell `(r, c)` as a vertex with 4 edges pointing to adjacent cells `(r+1, c), (r-1, c), (r, c+1), (r, c-1)`.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Graphs BFS & DFS",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "Which graph traversal algorithm guarantees finding the shortest path (minimum number of edges) between two nodes in an unweighted graph?",
              "options": [
                "Breadth-First Search (BFS)",
                "Depth-First Search (DFS)",
                "In-order Traversal",
                "Binary Search"
              ],
              "answer": "Breadth-First Search (BFS)",
              "explanation": "BFS explores nodes in order of increasing distance from the starting node, guaranteeing the first path found is shortest."
            }
          ],
          "relatedTopics": [
            "Binary Trees & Binary Search Trees (BST Traversals)",
            "Dynamic Programming: Memoization vs Tabulation"
          ]
        }
      ]
    },
    {
      "id": "dsa-mod-dp-capstone",
      "number": 4,
      "level": "Advanced",
      "title": "Dynamic Programming & Interview Capstone",
      "description": "Dynamic programming paradigms, overlapping subproblems, memoization vs tabulation, and technical coding interview mastery.",
      "lessons": [
        {
          "id": "dsa-dynamic-programming",
          "title": "Dynamic Programming: Memoization vs Tabulation",
          "slug": "dynamic-programming",
          "aliases": [
            "dsa-dynamic-programming",
            "dynamic-programming",
            "dp",
            "memoization",
            "tabulation"
          ],
          "keywords": [
            "dynamic programming",
            "memoization",
            "tabulation",
            "overlapping subproblems",
            "optimal substructure",
            "knapsack",
            "fibonacci"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-dp-capstone",
          "moduleTitle": "Dynamic Programming & Interview Capstone",
          "level": "Advanced",
          "order": 1,
          "duration": "24 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "Graph Representations, Breadth-First (BFS) & Depth-First (DFS) Search"
          ],
          "objectives": [
            "Recognize problems with Optimal Substructure and Overlapping Subproblems",
            "Understand Top-Down Dynamic Programming with Memoization (caching recursive results)",
            "Understand Bottom-Up Dynamic Programming with Tabulation (iterative table building)",
            "Optimize space complexity by retaining only necessary previous states (rolling array optimization)"
          ],
          "explanation": "Dynamic Programming (DP) is an algorithmic optimization technique used for problems that exhibit two essential properties: 1) Overlapping Subproblems (the same subproblems are solved repeatedly), and 2) Optimal Substructure (an optimal solution to the overall problem can be constructed from optimal solutions to its subproblems). Without DP, naive recursion calculates identical branches redundantly, leading to exponential O(2^N) time (e.g. naive Fibonacci). Dynamic Programming solves each subproblem exactly once and caches its result. In Top-Down DP (Memoization), you write recursion and cache results in a hash map or array. In Bottom-Up DP (Tabulation), you solve smallest base cases first and iteratively fill an array.",
          "intuition": "Write '1 + 1 + 1 + 1 + 1' on a paper. Ask: 'What does that equal?' '5!' Add another '+ 1' to the right. 'What does that equal now?' '6!' How did you know so fast? You didn't recount from 1; you remembered the answer was 5 and added 1. That is Dynamic Programming: remembering past results so you never recompute them!",
          "syntax": "// Top-Down (Memoization):\nfunction fib(n, memo = {}) {\n  if (n <= 1) return n;\n  if (memo[n]) return memo[n];\n  return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);\n}\n\n// Bottom-Up (Tabulation with O(1) space):\nlet prev2 = 0, prev1 = 1;\nfor (let i = 2; i <= n; i++) {\n  const current = prev1 + prev2;\n  prev2 = prev1;\n  prev1 = current;\n}",
          "codeExample": {
            "title": "Coin Change Problem: Fewest Coins to Make Amount",
            "code": "// Classic Bottom-Up DP: Minimum coins to make amount in O(amount * coins) time\nfunction coinChange(coins, amount) {\n  // dp[i] represents fewest coins needed to make amount i\n  const dp = new Array(amount + 1).fill(Infinity);\n  dp[0] = 0; // Base case: 0 coins needed to make amount 0\n\n  for (let i = 1; i <= amount; i++) {\n    for (const coin of coins) {\n      if (i - coin >= 0) {\n        // Optimal substructure: 1 coin + best way to make remainder\n        dp[i] = Math.min(dp[i], 1 + dp[i - coin]);\n      }\n    }\n  }\n\n  return dp[amount] === Infinity ? -1 : dp[amount];\n}",
            "explanation": "Builds a 1D DP table iteratively from 1 to amount, taking the minimum coin choice at each subproblem."
          },
          "output": "coinChange([1, 2, 5], 11) -> 3 (5 + 5 + 1)\ncoinChange([2], 3) -> -1 (impossible)\nExecution Time: O(amount * len(coins)), vastly faster than exponential brute force.",
          "howItWorks": [
            "Define DP State: `dp[i]` = minimum coins required to make amount `i`.",
            "Establish Base Case: `dp[0] = 0`.",
            "Formulate State Transition Equation: `dp[i] = min(dp[i], 1 + dp[i - coin])` for each coin.",
            "Iterate in topological order from smallest subproblems (1) up to target amount.",
            "The final answer resides in `dp[amount]`."
          ],
          "practicalUse": "Resource allocation (Knapsack), text diff algorithms (Longest Common Subsequence in Git), spelling correction (Levenshtein Edit Distance), and financial portfolio optimization.",
          "commonMistakes": [
            "Attempting to use greedy algorithms on problems that require dynamic programming (e.g. Coin Change with denominations [1, 3, 4] for amount 6: greedy picks 4 + 1 + 1 = 3 coins, whereas DP correctly finds 3 + 3 = 2 coins!).",
            "Allocating massive 2D DP matrices when only the previous row or previous two variables are needed, wasting gigabytes of memory."
          ],
          "bestPractices": [
            "Follow the 5-step DP framework: 1) State definition, 2) Base cases, 3) Transition equation, 4) Order of computation, 5) Location of final answer.",
            "Always look for space optimization: if `dp[i]` only depends on `dp[i-1]` and `dp[i-2]`, reduce O(N) memory to O(1) using two variables."
          ],
          "interviewTips": "In interviews, start by articulating the brute force recursive solution. Identify the redundant overlapping calls in the recursion tree. Then introduce memoization, and finally convert it into iterative bottom-up tabulation.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "Dynamic Programming",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What two properties must a computational problem exhibit for Dynamic Programming to be applicable?",
              "options": [
                "Overlapping Subproblems and Optimal Substructure",
                "Sorted Inputs and Unique Values",
                "Linear Memory and Binary Trees",
                "Hash Collisions and Stack Allocation"
              ],
              "answer": "Overlapping Subproblems and Optimal Substructure",
              "explanation": "DP requires overlapping subproblems (recomputing identical states) and optimal substructure (constructing optimal solutions from optimal sub-solutions)."
            }
          ],
          "relatedTopics": [
            "Graph Representations, Breadth-First (BFS) & Depth-First (DFS) Search",
            "DSA Capstone: Technical Coding Interview Assessment & Problem Solving"
          ]
        },
        {
          "id": "dsa-capstone-interview",
          "title": "DSA Capstone: Technical Coding Interview Assessment & Problem Solving",
          "slug": "dsa-capstone-interview",
          "aliases": [
            "dsa-capstone-interview",
            "dsa-capstone",
            "interview-prep",
            "coding-interview"
          ],
          "keywords": [
            "capstone",
            "interview",
            "problem solving",
            "FAANG",
            "patterns",
            "assessment",
            "cheat sheet"
          ],
          "courseId": "dsa",
          "moduleId": "dsa-mod-dp-capstone",
          "moduleTitle": "Dynamic Programming & Interview Capstone",
          "level": "Advanced",
          "order": 2,
          "duration": "30 min",
          "difficulty": "Advanced",
          "prerequisites": [
            "Dynamic Programming: Memoization vs Tabulation"
          ],
          "objectives": [
            "Synthesize all algorithmic paradigms: Two Pointers, Sliding Window, Hash Maps, Linked Lists, Stacks, Trees, Graphs, and DP",
            "Master the structured 4-step interview problem-solving framework: Clarify -> Plan -> Code -> Verify",
            "Handle edge cases cleanly (empty inputs, single elements, duplicates, negative numbers, extreme bounds)",
            "Communicate trade-offs and complexity analysis under real-time interview conditions"
          ],
          "explanation": "This capstone serves as your comprehensive technical coding assessment preparation guide. In high-stakes engineering interviews at tier-1 technology companies, technical competence is measured not only by code correctness, but also by structured analytical communication, edge case anticipation, and asymptotic complexity awareness. This tutorial covers pattern identification matching (given a problem statement, which data structure or algorithmic pattern should be applied immediately) and walks through solving end-to-end coding problems using CareerForge's proven four-step framework.",
          "intuition": "Coding interviews are not trivia quizzes; they are collaborative design sessions. Think of the interviewer as a senior peer engineer. Walking them through your thought process, weighing O(N^2) vs O(N) trade-offs, and testing edge cases before running code demonstrates senior engineering maturity.",
          "syntax": "// The 4-Step Technical Interview Framework:\n// 1. Clarify: Constraints, input bounds, edge cases (empty, duplicates)\n// 2. Plan: State brute-force O(N^2), then propose optimal O(N) pattern\n// 3. Code: Clean, modular, well-named functions with comments\n// 4. Verify: Trace through an example input by hand before running tests",
          "codeExample": {
            "title": "Comprehensive Pattern Cheat Sheet & Template",
            "code": "/**\n * CareerForge DSA Pattern Recognition Engine:\n *\n * 1. Array sorted? -> Binary Search (O(log N)) or Two Pointers (O(N))\n * 2. Contiguous subarray / substring with max/min condition? -> Sliding Window (O(N))\n * 3. Find top / bottom K elements? -> Min-Heap or Max-Heap (O(N log K))\n * 4. Frequency counts, lookup pairs, anagrams? -> Hash Map (O(N) time, O(N) space)\n * 5. Reversal, cycle detection, in-place list modification? -> Fast & Slow Pointers (O(N))\n * 6. Nested brackets, next greater element, histogram? -> Monotonic Stack (O(N))\n * 7. Tree layer-by-layer or shortest path in unweighted graph? -> BFS with Queue (O(V+E))\n * 8. All combinations, permutations, maze backtracking? -> Backtracking DFS (O(2^N) or O(N!))\n * 9. Overlapping subproblems with optimal choices? -> Dynamic Programming (O(N) or O(N*M))\n */\n\nfunction interviewSanityCheck(inputArray) {\n  if (!inputArray || inputArray.length === 0) return null; // Edge case 1: Empty\n  if (inputArray.length === 1) return inputArray[0];       // Edge case 2: Single item\n  return 'Ready for optimal processing';\n}",
            "explanation": "Summarizes the master algorithmic decision tree and essential edge case verification checks."
          },
          "output": "Pattern Recognition Engine initialized.\n9 Master Core Algorithmic Patterns mapped.\nReady for technical coding interview simulations.",
          "howItWorks": [
            "Read problem prompt and identify key phrasing ('contiguous', 'sorted', 'shortest path', 'all combinations').",
            "Map phrasing to the corresponding pattern in the pattern recognition matrix.",
            "State the baseline brute-force approach to establish a benchmark.",
            "Implement the optimal pattern while explaining trade-offs aloud.",
            "Dry-run with boundary edge cases: empty input, array of 1 element, duplicate elements, negative numbers."
          ],
          "practicalUse": "Cracking coding interviews at Google, Meta, Amazon, Microsoft, high-growth startups, and passing live pair-programming assessments.",
          "commonMistakes": [
            "Jumping straight to coding without discussing the approach with the interviewer first.",
            "Staying silent for minutes while thinking. Verbalize your reasoning continuously!"
          ],
          "bestPractices": [
            "Always ask clarifying questions before writing code (e.g. 'Can numbers be negative?', 'Is the array sorted?', 'What should be returned if no answer exists?').",
            "Always write clean, idiomatic code with descriptive variable names instead of single-letter abbreviations."
          ],
          "interviewTips": "Remember: interviewers look for how you respond when you are stuck. If stuck, revisit smaller examples, try a simpler version of the problem, or explain what data structure you think might help.",
          "hasPractice": true,
          "hasCoding": true,
          "practiceTopic": "DSA Capstone",
          "codingTopic": "dsa",
          "quickCheck": [
            {
              "question": "What is the recommended first step when presented with an algorithmic problem in a technical coding interview?",
              "options": [
                "Clarify requirements, input constraints, and edge cases with the interviewer before writing code",
                "Immediately begin typing code into the editor without speaking",
                "Memorize and output the exact solution from memory",
                "Ask the interviewer to solve the problem for you"
              ],
              "answer": "Clarify requirements, input constraints, and edge cases with the interviewer before writing code",
              "explanation": "Clarifying constraints and edge cases prevents coding the wrong solution and demonstrates senior engineering communication."
            }
          ],
          "relatedTopics": [
            "Dynamic Programming: Memoization vs Tabulation",
            "Graph Representations, Breadth-First (BFS) & Depth-First (DFS) Search"
          ]
        }
      ]
    }
  ]
};
