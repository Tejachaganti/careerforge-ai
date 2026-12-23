"use strict";

/**
 * Expanded Coding Problem Library for CareerForge AI.
 * Includes:
 * 1. Dedicated Pattern Problems (topic: "patterns"):
 *    - Star triangle, Inverted star triangle, Pyramid, Inverted pyramid,
 *      Diamond, Hollow square, Hollow pyramid, Number triangle, Number pyramid,
 *      Inverted number pattern, Floyd's triangle, Pascal's triangle,
 *      Character patterns, Alphabet triangle, Mixed number/star patterns.
 * 2. High-Frequency Interview & Fresher Practice Problems:
 *    - Arrays, Strings, Numbers / Mathematics, Searching, Sorting,
 *      Hashing, Two Pointers, Sliding Window, Stack, Queue,
 *      Linked List, Recursion, Trees, Graphs, Dynamic Programming,
 *      SQL, Basic Programming.
 */

const expandedCodingProblems = [
  /* =========================================================================
   * 1. PATTERN PROBLEMS (topic: "patterns")
   * ========================================================================= */
  {
    title: "Star Triangle Pattern",
    description: "Given an integer n, print a right-angled triangle pattern made of stars (*) with n rows. Row i should contain i stars.",
    topic: "patterns",
    subTopic: "star-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "nested-loops", "printing"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def star_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function starTriangle(n) {\n  // Write your solution here\n}",
      java: "static void starTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void starTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "*\n**\n***",
        explanation: "Row 1 has 1 star, row 2 has 2 stars, row 3 has 3 stars.",
      },
    ],
    constraints: ["1 <= n <= 50"],
    testCases: [
      { input: "3", expectedOutput: "*\n**\n***", isHidden: false },
      { input: "4", expectedOutput: "*\n**\n***\n****", isHidden: true },
      { input: "5", expectedOutput: "*\n**\n***\n****\n*****", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Inverted Star Triangle",
    description: "Given an integer n, print an inverted right-angled triangle pattern of stars with n rows. Row 1 has n stars, decreasing to 1 star at row n.",
    topic: "patterns",
    subTopic: "star-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "nested-loops", "conditions"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def inverted_star_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function invertedStarTriangle(n) {\n  // Write your solution here\n}",
      java: "static void invertedStarTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void invertedStarTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "****\n***\n**\n*",
        explanation: "The pattern starts with 4 stars and decrements row by row down to 1.",
      },
    ],
    constraints: ["1 <= n <= 50"],
    testCases: [
      { input: "4", expectedOutput: "****\n***\n**\n*", isHidden: false },
      { input: "3", expectedOutput: "***\n**\n*", isHidden: true },
      { input: "2", expectedOutput: "**\n*", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Pyramid Pattern",
    description: "Given an integer n, print an equilateral pyramid pattern of stars. Row i (1-indexed) contains (n - i) leading spaces followed by (2 * i - 1) stars.",
    topic: "patterns",
    subTopic: "pyramids",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "spacing", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def pyramid_pattern(n):\n    # Write your solution here\n    pass",
      javascript: "function pyramidPattern(n) {\n  // Write your solution here\n}",
      java: "static void pyramidPattern(int n) {\n    // Write your solution here\n}",
      cpp: "void pyramidPattern(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "  *\n ***\n*****",
        explanation: "Row 1: 2 spaces and 1 star. Row 2: 1 space and 3 stars. Row 3: 0 spaces and 5 stars.",
      },
    ],
    constraints: ["1 <= n <= 40"],
    testCases: [
      { input: "3", expectedOutput: "  *\n ***\n*****", isHidden: false },
      { input: "4", expectedOutput: "   *\n  ***\n *****\n*******", isHidden: true },
      { input: "2", expectedOutput: " *\n***", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Inverted Pyramid Pattern",
    description: "Given an integer n, print an inverted equilateral pyramid of stars. Row 1 has 0 leading spaces and (2*n - 1) stars, down to row n with (n - 1) spaces and 1 star.",
    topic: "patterns",
    subTopic: "pyramids",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "nested-loops", "geometry"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def inverted_pyramid(n):\n    # Write your solution here\n    pass",
      javascript: "function invertedPyramid(n) {\n  // Write your solution here\n}",
      java: "static void invertedPyramid(int n) {\n    // Write your solution here\n}",
      cpp: "void invertedPyramid(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "*****\n ***\n  *",
        explanation: "5 stars on top, then 3 stars, then 1 star.",
      },
    ],
    constraints: ["1 <= n <= 40"],
    testCases: [
      { input: "3", expectedOutput: "*****\n ***\n  *", isHidden: false },
      { input: "4", expectedOutput: "*******\n *****\n  ***\n   *", isHidden: true },
      { input: "2", expectedOutput: "***\n *", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Diamond Pattern",
    description: "Given an integer n, print a diamond star pattern consisting of an upper pyramid of n rows followed by an inverted pyramid of n - 1 rows.",
    topic: "patterns",
    subTopic: "diamonds",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["patterns", "symmetry", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def diamond_pattern(n):\n    # Write your solution here\n    pass",
      javascript: "function diamondPattern(n) {\n  // Write your solution here\n}",
      java: "static void diamondPattern(int n) {\n    // Write your solution here\n}",
      cpp: "void diamondPattern(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "  *\n ***\n*****\n ***\n  *",
        explanation: "Upper pyramid of 3 rows, followed by bottom pyramid of 2 rows.",
      },
    ],
    constraints: ["1 <= n <= 30"],
    testCases: [
      { input: "3", expectedOutput: "  *\n ***\n*****\n ***\n  *", isHidden: false },
      { input: "2", expectedOutput: " *\n***\n *", isHidden: true },
      { input: "4", expectedOutput: "   *\n  ***\n *****\n*******\n *****\n  ***\n   *", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Hollow Square Pattern",
    description: "Given an integer n, print a hollow square of size n x n where the border edges are stars (*) and the interior contains spaces.",
    topic: "patterns",
    subTopic: "hollow-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "matrix", "conditionals"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def hollow_square(n):\n    # Write your solution here\n    pass",
      javascript: "function hollowSquare(n) {\n  // Write your solution here\n}",
      java: "static void hollowSquare(int n) {\n    // Write your solution here\n}",
      cpp: "void hollowSquare(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "****\n*  *\n*  *\n****",
        explanation: "Row 1 and row 4 are full stars. Rows 2 and 3 have stars only at the boundaries.",
      },
    ],
    constraints: ["2 <= n <= 40"],
    testCases: [
      { input: "4", expectedOutput: "****\n*  *\n*  *\n****", isHidden: false },
      { input: "3", expectedOutput: "***\n* *\n***", isHidden: true },
      { input: "5", expectedOutput: "*****\n*   *\n*   *\n*   *\n*****", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Hollow Pyramid Pattern",
    description: "Given an integer n, print a hollow pyramid star pattern of height n where only the outer boundary and bottom base row contain stars.",
    topic: "patterns",
    subTopic: "hollow-patterns",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["patterns", "boundary-conditions", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def hollow_pyramid(n):\n    # Write your solution here\n    pass",
      javascript: "function hollowPyramid(n) {\n  // Write your solution here\n}",
      java: "static void hollowPyramid(int n) {\n    // Write your solution here\n}",
      cpp: "void hollowPyramid(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "  *\n * *\n*****",
        explanation: "The tip has 1 star, row 2 has 2 stars separated by space, row 3 has all 5 stars.",
      },
    ],
    constraints: ["2 <= n <= 30"],
    testCases: [
      { input: "3", expectedOutput: "  *\n * *\n*****", isHidden: false },
      { input: "4", expectedOutput: "   *\n  * *\n *   *\n*******", isHidden: true },
      { input: "2", expectedOutput: " *\n***", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Number Triangle Pattern",
    description: "Given an integer n, print a right-angled number triangle where row i contains space-separated numbers from 1 to i.",
    topic: "patterns",
    subTopic: "number-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "nested-loops", "number-formatting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def number_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function numberTriangle(n) {\n  // Write your solution here\n}",
      java: "static void numberTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void numberTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "1\n1 2\n1 2 3\n1 2 3 4",
        explanation: "Each row prints numbers starting from 1 up to the current row index.",
      },
    ],
    constraints: ["1 <= n <= 50"],
    testCases: [
      { input: "4", expectedOutput: "1\n1 2\n1 2 3\n1 2 3 4", isHidden: false },
      { input: "3", expectedOutput: "1\n1 2\n1 2 3", isHidden: true },
      { input: "1", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Number Pyramid Pattern",
    description: "Given an integer n, print a centered pyramid where row i has (n - i) leading spaces followed by numbers 1 through i separated by spaces.",
    topic: "patterns",
    subTopic: "number-patterns",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["patterns", "formatting", "spaces"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def number_pyramid(n):\n    # Write your solution here\n    pass",
      javascript: "function numberPyramid(n) {\n  // Write your solution here\n}",
      java: "static void numberPyramid(int n) {\n    // Write your solution here\n}",
      cpp: "void numberPyramid(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "  1\n 1 2\n1 2 3",
        explanation: "Row 1 has 2 spaces and '1'. Row 2 has 1 space and '1 2'. Row 3 has 0 spaces and '1 2 3'.",
      },
    ],
    constraints: ["1 <= n <= 30"],
    testCases: [
      { input: "3", expectedOutput: "  1\n 1 2\n1 2 3", isHidden: false },
      { input: "4", expectedOutput: "   1\n  1 2\n 1 2 3\n1 2 3 4", isHidden: true },
      { input: "2", expectedOutput: " 1\n1 2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Inverted Number Pattern",
    description: "Given an integer n, print an inverted number pattern where row 1 contains numbers from 1 to n space-separated, row 2 contains 1 to n-1, down to 1.",
    topic: "patterns",
    subTopic: "number-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "loops", "number-series"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def inverted_number_pattern(n):\n    # Write your solution here\n    pass",
      javascript: "function invertedNumberPattern(n) {\n  // Write your solution here\n}",
      java: "static void invertedNumberPattern(int n) {\n    // Write your solution here\n}",
      cpp: "void invertedNumberPattern(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "3",
        output: "1 2 3\n1 2\n1",
        explanation: "Rows decrease in count while starting from 1 each time.",
      },
    ],
    constraints: ["1 <= n <= 50"],
    testCases: [
      { input: "3", expectedOutput: "1 2 3\n1 2\n1", isHidden: false },
      { input: "4", expectedOutput: "1 2 3 4\n1 2 3\n1 2\n1", isHidden: true },
      { input: "2", expectedOutput: "1 2\n1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Floyd's Triangle",
    description: "Given an integer n, print Floyd's Triangle with n rows using consecutive natural numbers starting from 1, separated by spaces.",
    topic: "patterns",
    subTopic: "number-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "counting", "nested-loops", "floyd"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def floyds_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function floydsTriangle(n) {\n  // Write your solution here\n}",
      java: "static void floydsTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void floydsTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "1\n2 3\n4 5 6\n7 8 9 10",
        explanation: "Numbers increment continuously from 1 across rows.",
      },
    ],
    constraints: ["1 <= n <= 30"],
    testCases: [
      { input: "4", expectedOutput: "1\n2 3\n4 5 6\n7 8 9 10", isHidden: false },
      { input: "3", expectedOutput: "1\n2 3\n4 5 6", isHidden: true },
      { input: "2", expectedOutput: "1\n2 3", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Pascal's Triangle Pattern",
    description: "Given an integer n, print the first n rows of Pascal's Triangle with numbers in each row separated by spaces. Each entry is the sum of the two numbers directly above it.",
    topic: "patterns",
    subTopic: "combinatorics",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["patterns", "pascal", "combinatorics", "dynamic-programming"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def pascals_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function pascalsTriangle(n) {\n  // Write your solution here\n}",
      java: "static void pascalsTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void pascalsTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "1\n1 1\n1 2 1\n1 3 3 1",
        explanation: "Rows 1 to 4 of Pascal's Triangle.",
      },
    ],
    constraints: ["1 <= n <= 25"],
    testCases: [
      { input: "4", expectedOutput: "1\n1 1\n1 2 1\n1 3 3 1", isHidden: false },
      { input: "3", expectedOutput: "1\n1 1\n1 2 1", isHidden: true },
      { input: "5", expectedOutput: "1\n1 1\n1 2 1\n1 3 3 1\n1 4 6 4 1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Character Pattern",
    description: "Given an integer n, print a character pattern where row i consists of the i-th English uppercase letter (A for row 1, B for row 2, etc.) repeated i times separated by spaces.",
    topic: "patterns",
    subTopic: "character-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "ascii", "characters", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def character_pattern(n):\n    # Write your solution here\n    pass",
      javascript: "function characterPattern(n) {\n  // Write your solution here\n}",
      java: "static void characterPattern(int n) {\n    // Write your solution here\n}",
      cpp: "void characterPattern(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "A\nB B\nC C C\nD D D D",
        explanation: "Row 1 is 'A', row 2 has two 'B's, up to row 4 with four 'D's.",
      },
    ],
    constraints: ["1 <= n <= 26"],
    testCases: [
      { input: "4", expectedOutput: "A\nB B\nC C C\nD D D D", isHidden: false },
      { input: "3", expectedOutput: "A\nB B\nC C C", isHidden: true },
      { input: "1", expectedOutput: "A", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Alphabet Triangle",
    description: "Given an integer n, print an alphabet triangle where row i contains uppercase letters starting from 'A' up to the i-th letter separated by spaces.",
    topic: "patterns",
    subTopic: "character-patterns",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["patterns", "ascii", "nested-loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def alphabet_triangle(n):\n    # Write your solution here\n    pass",
      javascript: "function alphabetTriangle(n) {\n  // Write your solution here\n}",
      java: "static void alphabetTriangle(int n) {\n    // Write your solution here\n}",
      cpp: "void alphabetTriangle(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "A\nA B\nA B C\nA B C D",
        explanation: "Each row starts with 'A' and increments letters up to row length.",
      },
    ],
    constraints: ["1 <= n <= 26"],
    testCases: [
      { input: "4", expectedOutput: "A\nA B\nA B C\nA B C D", isHidden: false },
      { input: "3", expectedOutput: "A\nA B\nA B C", isHidden: true },
      { input: "2", expectedOutput: "A\nA B", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Mixed Number and Star Pattern",
    description: "Given an integer n, print a pattern where row i contains the number i repeated i times separated by an asterisk (*).",
    topic: "patterns",
    subTopic: "mixed-patterns",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["patterns", "string-join", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def mixed_number_star_pattern(n):\n    # Write your solution here\n    pass",
      javascript: "function mixedNumberStarPattern(n) {\n  // Write your solution here\n}",
      java: "static void mixedNumberStarPattern(int n) {\n    // Write your solution here\n}",
      cpp: "void mixedNumberStarPattern(int n) {\n    // Write your solution here\n}",
    },
    examples: [
      {
        input: "4",
        output: "1\n2*2\n3*3*3\n4*4*4*4",
        explanation: "Row 1 is '1', row 2 has two '2's separated by '*', row 3 has three '3's separated by '*'.",
      },
    ],
    constraints: ["1 <= n <= 30"],
    testCases: [
      { input: "4", expectedOutput: "1\n2*2\n3*3*3\n4*4*4*4", isHidden: false },
      { input: "3", expectedOutput: "1\n2*2\n3*3*3", isHidden: true },
      { input: "2", expectedOutput: "1\n2*2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 2. ARRAYS & TWO POINTERS
   * ========================================================================= */
  {
    title: "Move Zeroes",
    description: "Given an array of integers, move all 0's to the end of it while maintaining the relative order of the non-zero elements. Return comma-separated values.",
    topic: "arrays",
    subTopic: "two-pointers",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["arrays", "two-pointers", "in-place"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def move_zeroes(nums):\n    pass",
      javascript: "function moveZeroes(nums) {\n}",
      java: "static String moveZeroes(int[] nums) {\n    return \"\";\n}",
      cpp: "string moveZeroes(vector<int>& nums) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "0,1,0,3,12",
        output: "1,3,12,0,0",
        explanation: "Zeroes are pushed to the back while maintaining 1, 3, 12 order.",
      },
    ],
    constraints: ["1 <= nums.length <= 10000"],
    testCases: [
      { input: "0,1,0,3,12", expectedOutput: "1,3,12,0,0", isHidden: false },
      { input: "0", expectedOutput: "0", isHidden: true },
      { input: "4,2,4,0,0,3,0,5,1,0", expectedOutput: "4,2,4,3,5,1,0,0,0,0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Container With Most Water",
    description: "Given n non-negative integers representing heights where each point is (i, height[i]), find two lines that together with the x-axis form a container containing the most water. Return the maximum area.",
    topic: "arrays",
    subTopic: "two-pointers",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["arrays", "two-pointers", "greedy"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def max_area(height):\n    pass",
      javascript: "function maxArea(height) {\n}",
      java: "static int maxArea(int[] height) {\n    return 0;\n}",
      cpp: "int maxArea(vector<int>& height) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "1,8,6,2,5,4,8,3,7",
        output: "49",
        explanation: "Between index 1 (height 8) and index 8 (height 7), area = min(8, 7) * (8 - 1) = 49.",
      },
    ],
    constraints: ["2 <= height.length <= 100000", "0 <= height[i] <= 10000"],
    testCases: [
      { input: "1,8,6,2,5,4,8,3,7", expectedOutput: "49", isHidden: false },
      { input: "1,1", expectedOutput: "1", isHidden: true },
      { input: "4,3,2,1,4", expectedOutput: "16", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "3Sum",
    description: "Given an integer array nums, return all unique triplets [nums[i], nums[j], nums[k]] such that i != j, i != k, and j != k, and nums[i] + nums[j] + nums[k] == 0. Format output as sorted JSON array of triplets.",
    topic: "arrays",
    subTopic: "two-pointers",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["arrays", "two-pointers", "sorting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def three_sum(nums):\n    pass",
      javascript: "function threeSum(nums) {\n}",
      java: "static String threeSum(int[] nums) {\n    return \"[]\";\n}",
      cpp: "string threeSum(vector<int>& nums) {\n    return \"[]\";\n}",
    },
    examples: [
      {
        input: "-1,0,1,2,-1,-4",
        output: "[[-1,-1,2],[-1,0,1]]",
        explanation: "The two distinct zero-sum triplets are [-1, -1, 2] and [-1, 0, 1].",
      },
    ],
    constraints: ["3 <= nums.length <= 3000", "-10^5 <= nums[i] <= 10^5"],
    testCases: [
      { input: "-1,0,1,2,-1,-4", expectedOutput: "[[-1,-1,2],[-1,0,1]]", isHidden: false },
      { input: "0,1,1", expectedOutput: "[]", isHidden: true },
      { input: "0,0,0", expectedOutput: "[[0,0,0]]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Trapping Rain Water",
    description: "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
    topic: "arrays",
    subTopic: "two-pointers",
    difficulty: "hard",
    interviewLevel: "senior",
    concepts: ["arrays", "two-pointers", "dynamic-programming", "stack"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def trap_rain_water(height):\n    pass",
      javascript: "function trapRainWater(height) {\n}",
      java: "static int trapRainWater(int[] height) {\n    return 0;\n}",
      cpp: "int trapRainWater(vector<int>& height) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "0,1,0,2,1,0,1,3,2,1,2,1",
        output: "6",
        explanation: "6 total units of rain water are trapped between the elevations.",
      },
    ],
    constraints: ["n == height.length", "1 <= n <= 2 * 10^4", "0 <= height[i] <= 10^5"],
    testCases: [
      { input: "0,1,0,2,1,0,1,3,2,1,2,1", expectedOutput: "6", isHidden: false },
      { input: "4,2,0,3,2,5", expectedOutput: "9", isHidden: true },
      { input: "1,2,3,4,5", expectedOutput: "0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 3. STRINGS & HASHING
   * ========================================================================= */
  {
    title: "Valid Anagram",
    description: "Given two strings s and t separated by a newline, return true if t is an anagram of s, and false otherwise.",
    topic: "strings",
    subTopic: "hashing",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["strings", "hash-table", "sorting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def is_anagram(s, t):\n    pass",
      javascript: "function isAnagram(s, t) {\n}",
      java: "static boolean isAnagram(String s, String t) {\n    return false;\n}",
      cpp: "bool isAnagram(string s, string t) {\n    return false;\n}",
    },
    examples: [
      {
        input: "anagram\nnagaram",
        output: "true",
        explanation: "Both strings contain identical character counts.",
      },
    ],
    constraints: ["1 <= s.length, t.length <= 5 * 10^4"],
    testCases: [
      { input: "anagram\nnagaram", expectedOutput: "true", isHidden: false },
      { input: "rat\ncar", expectedOutput: "false", isHidden: true },
      { input: "listen\nsilent", expectedOutput: "true", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Longest Palindromic Substring",
    description: "Given a string s, return the longest palindromic substring in s.",
    topic: "strings",
    subTopic: "dynamic-programming",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["strings", "dynamic-programming", "two-pointers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def longest_palindrome(s):\n    pass",
      javascript: "function longestPalindrome(s) {\n}",
      java: "static String longestPalindrome(String s) {\n    return \"\";\n}",
      cpp: "string longestPalindrome(string s) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "babad",
        output: "bab",
        explanation: "'bab' is a valid longest palindrome ('aba' is also valid).",
      },
    ],
    constraints: ["1 <= s.length <= 1000"],
    testCases: [
      { input: "babad", expectedOutput: "bab", isHidden: false },
      { input: "cbbd", expectedOutput: "bb", isHidden: true },
      { input: "racecar", expectedOutput: "racecar", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Group Anagrams",
    description: "Given an array of strings comma-separated, group the anagrams together. Return sorted JSON string of grouped lists.",
    topic: "strings",
    subTopic: "hashing",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["strings", "hash-table", "sorting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def group_anagrams(strs):\n    pass",
      javascript: "function groupAnagrams(strs) {\n}",
      java: "static String groupAnagrams(String[] strs) {\n    return \"[]\";\n}",
      cpp: "string groupAnagrams(vector<string>& strs) {\n    return \"[]\";\n}",
    },
    examples: [
      {
        input: "eat,tea,tan,ate,nat,bat",
        output: "[[\"bat\"],[\"nat\",\"tan\"],[\"ate\",\"eat\",\"tea\"]]",
        explanation: "Anagrams are grouped by character frequency signatures.",
      },
    ],
    constraints: ["1 <= strs.length <= 10000", "0 <= strs[i].length <= 100"],
    testCases: [
      { input: "eat,tea,tan,ate,nat,bat", expectedOutput: "[[\"bat\"],[\"nat\",\"tan\"],[\"ate\",\"eat\",\"tea\"]]", isHidden: false },
      { input: "a", expectedOutput: "[[\"a\"]]", isHidden: true },
      { input: "ab,ba", expectedOutput: "[[\"ab\",\"ba\"]]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 4. NUMBERS / MATHEMATICS
   * ========================================================================= */
  {
    title: "Greatest Common Divisor",
    description: "Given two positive integers a and b separated by a space, compute their greatest common divisor (GCD) using the Euclidean algorithm.",
    topic: "numbers",
    subTopic: "number-theory",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["math", "euclid", "recursion", "modulo"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def gcd(a, b):\n    pass",
      javascript: "function gcd(a, b) {\n}",
      java: "static int gcd(int a, int b) {\n    return 0;\n}",
      cpp: "int gcd(int a, int b) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "48 18",
        output: "6",
        explanation: "6 is the largest integer dividing both 48 and 18 without remainder.",
      },
    ],
    constraints: ["1 <= a, b <= 10^9"],
    testCases: [
      { input: "48 18", expectedOutput: "6", isHidden: false },
      { input: "101 103", expectedOutput: "1", isHidden: true },
      { input: "54 24", expectedOutput: "6", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Pow(x, n)",
    description: "Implement pow(x, n), which calculates x raised to the power n using fast exponentiation (binary exponentiation).",
    topic: "numbers",
    subTopic: "math",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["math", "recursion", "binary-exponentiation"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def my_pow(x, n):\n    pass",
      javascript: "function myPow(x, n) {\n}",
      java: "static double myPow(double x, int n) {\n    return 0.0;\n}",
      cpp: "double myPow(double x, int n) {\n    return 0.0;\n}",
    },
    examples: [
      {
        input: "2 10",
        output: "1024",
        explanation: "2^10 = 1024.",
      },
    ],
    constraints: ["-100.0 < x < 100.0", "-2^31 <= n <= 2^31 - 1"],
    testCases: [
      { input: "2 10", expectedOutput: "1024", isHidden: false },
      { input: "2 0", expectedOutput: "1", isHidden: true },
      { input: "3 5", expectedOutput: "243", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Count Primes",
    description: "Given an integer n, return the number of prime numbers strictly less than n using the Sieve of Eratosthenes.",
    topic: "numbers",
    subTopic: "prime-numbers",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["math", "sieve", "arrays", "prime-numbers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def count_primes(n):\n    pass",
      javascript: "function countPrimes(n) {\n}",
      java: "static int countPrimes(int n) {\n    return 0;\n}",
      cpp: "int countPrimes(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "10",
        output: "4",
        explanation: "There are 4 prime numbers less than 10: 2, 3, 5, 7.",
      },
    ],
    constraints: ["0 <= n <= 5 * 10^6"],
    testCases: [
      { input: "10", expectedOutput: "4", isHidden: false },
      { input: "0", expectedOutput: "0", isHidden: true },
      { input: "1", expectedOutput: "0", isHidden: true },
      { input: "20", expectedOutput: "8", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 5. SEARCHING & BINARY SEARCH
   * ========================================================================= */
  {
    title: "Search in Rotated Sorted Array",
    description: "Given an array of integers nums sorted in ascending order and rotated at an unknown pivot index, search for target. Return its index, or -1 if not found.",
    topic: "binary-search",
    subTopic: "searching",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["binary-search", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def search_rotated(nums, target):\n    pass",
      javascript: "function searchRotated(nums, target) {\n}",
      java: "static int searchRotated(int[] nums, int target) {\n    return -1;\n}",
      cpp: "int searchRotated(vector<int>& nums, int target) {\n    return -1;\n}",
    },
    examples: [
      {
        input: "4,5,6,7,0,1,2\n0",
        output: "4",
        explanation: "Target 0 is located at index 4.",
      },
    ],
    constraints: ["1 <= nums.length <= 5000", "-10^4 <= nums[i], target <= 10^4"],
    testCases: [
      { input: "4,5,6,7,0,1,2\n0", expectedOutput: "4", isHidden: false },
      { input: "4,5,6,7,0,1,2\n3", expectedOutput: "-1", isHidden: true },
      { input: "1\n0", expectedOutput: "-1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Find First and Last Position in Sorted Array",
    description: "Given an array of integers nums sorted in non-decreasing order and a target value, find the starting and ending position of the target. Return 'start,end' or '-1,-1'.",
    topic: "binary-search",
    subTopic: "searching",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["binary-search", "bounds", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def search_range(nums, target):\n    pass",
      javascript: "function searchRange(nums, target) {\n}",
      java: "static String searchRange(int[] nums, int target) {\n    return \"-1,-1\";\n}",
      cpp: "string searchRange(vector<int>& nums, int target) {\n    return \"-1,-1\";\n}",
    },
    examples: [
      {
        input: "5,7,7,8,8,10\n8",
        output: "3,4",
        explanation: "The first 8 is at index 3 and the last is at index 4.",
      },
    ],
    constraints: ["0 <= nums.length <= 10^5", "-10^9 <= nums[i], target <= 10^9"],
    testCases: [
      { input: "5,7,7,8,8,10\n8", expectedOutput: "3,4", isHidden: false },
      { input: "5,7,7,8,8,10\n6", expectedOutput: "-1,-1", isHidden: true },
      { input: "\n0", expectedOutput: "-1,-1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Median of Two Sorted Arrays",
    description: "Given two sorted arrays nums1 and nums2, return the median of the two sorted arrays with O(log(m+n)) runtime complexity.",
    topic: "binary-search",
    subTopic: "divide-and-conquer",
    difficulty: "hard",
    interviewLevel: "advanced",
    concepts: ["binary-search", "divide-and-conquer", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def find_median_sorted_arrays(nums1, nums2):\n    pass",
      javascript: "function findMedianSortedArrays(nums1, nums2) {\n}",
      java: "static double findMedianSortedArrays(int[] nums1, int[] nums2) {\n    return 0.0;\n}",
      cpp: "double findMedianSortedArrays(vector<int>& nums1, vector<int>& nums2) {\n    return 0.0;\n}",
    },
    examples: [
      {
        input: "1,3\n2",
        output: "2.0",
        explanation: "Merged array = [1, 2, 3] and median is 2.0.",
      },
    ],
    constraints: ["0 <= nums1.length, nums2.length <= 1000", "nums1.length + nums2.length >= 1"],
    testCases: [
      { input: "1,3\n2", expectedOutput: "2.0", isHidden: false },
      { input: "1,2\n3,4", expectedOutput: "2.5", isHidden: true },
      { input: "0,0\n0,0", expectedOutput: "0.0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 6. SORTING & HEAPS
   * ========================================================================= */
  {
    title: "Merge Sort Array",
    description: "Given an unsorted array of integers, sort it using merge sort in O(n log n) time and return the comma-separated sorted array.",
    topic: "sorting",
    subTopic: "divide-and-conquer",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["sorting", "recursion", "divide-and-conquer"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def merge_sort(nums):\n    pass",
      javascript: "function mergeSort(nums) {\n}",
      java: "static String mergeSort(int[] nums) {\n    return \"\";\n}",
      cpp: "string mergeSort(vector<int>& nums) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "5,2,3,1",
        output: "1,2,3,5",
        explanation: "The array sorted in ascending order.",
      },
    ],
    constraints: ["1 <= nums.length <= 50000", "-50000 <= nums[i] <= 50000"],
    testCases: [
      { input: "5,2,3,1", expectedOutput: "1,2,3,5", isHidden: false },
      { input: "5,1,1,2,0,0", expectedOutput: "0,0,1,1,2,5", isHidden: true },
      { input: "1", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Top K Frequent Elements",
    description: "Given an integer array nums and an integer k separated by newline, return the k most frequent elements as a comma-separated list.",
    topic: "sorting",
    subTopic: "heap-and-buckets",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["hash-map", "heap", "bucket-sort"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def top_k_frequent(nums, k):\n    pass",
      javascript: "function topKFrequent(nums, k) {\n}",
      java: "static String topKFrequent(int[] nums, int k) {\n    return \"\";\n}",
      cpp: "string topKFrequent(vector<int>& nums, int k) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,1,1,2,2,3\n2",
        output: "1,2",
        explanation: "1 appears 3 times and 2 appears 2 times.",
      },
    ],
    constraints: ["1 <= nums.length <= 10^5", "k is in range [1, unique elements]"],
    testCases: [
      { input: "1,1,1,2,2,3\n2", expectedOutput: "1,2", isHidden: false },
      { input: "1\n1", expectedOutput: "1", isHidden: true },
      { input: "4,1,-1,2,-1,2,3\n2", expectedOutput: "-1,2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Kth Largest Element in an Array",
    description: "Given an integer array nums and an integer k separated by newline, return the kth largest element in the array.",
    topic: "sorting",
    subTopic: "quickselect-heap",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["heap", "quickselect", "sorting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def find_kth_largest(nums, k):\n    pass",
      javascript: "function findKthLargest(nums, k) {\n}",
      java: "static int findKthLargest(int[] nums, int k) {\n    return 0;\n}",
      cpp: "int findKthLargest(vector<int>& nums, int k) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "3,2,1,5,6,4\n2",
        output: "5",
        explanation: "The sorted array descending is [6, 5, 4, 3, 2, 1], 2nd largest is 5.",
      },
    ],
    constraints: ["1 <= k <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
    testCases: [
      { input: "3,2,1,5,6,4\n2", expectedOutput: "5", isHidden: false },
      { input: "3,2,3,1,2,4,5,5,6\n4", expectedOutput: "4", isHidden: true },
      { input: "1\n1", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 7. HASHING & MAPS
   * ========================================================================= */
  {
    title: "Subarray Sum Equals K",
    description: "Given an array of integers nums and an integer k separated by newline, return the total number of subarrays whose sum equals to k using prefix sum hash maps.",
    topic: "hashmap",
    subTopic: "prefix-sum",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["hash-map", "prefix-sum", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def subarray_sum(nums, k):\n    pass",
      javascript: "function subarraySum(nums, k) {\n}",
      java: "static int subarraySum(int[] nums, int k) {\n    return 0;\n}",
      cpp: "int subarraySum(vector<int>& nums, int k) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "1,1,1\n2",
        output: "2",
        explanation: "The subarrays [1, 1] at [0..1] and [1..2] both sum to 2.",
      },
    ],
    constraints: ["1 <= nums.length <= 2 * 10^4", "-1000 <= nums[i] <= 1000", "-10^7 <= k <= 10^7"],
    testCases: [
      { input: "1,1,1\n2", expectedOutput: "2", isHidden: false },
      { input: "1,2,3\n3", expectedOutput: "2", isHidden: true },
      { input: "1,-1,0\n0", expectedOutput: "3", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "First Unique Character in a String",
    description: "Given a string s, find the first non-repeating character in it and return its 0-based index. If it does not exist, return -1.",
    topic: "hashmap",
    subTopic: "frequency-counting",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["hash-map", "strings", "counting"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def first_uniq_char(s):\n    pass",
      javascript: "function firstUniqChar(s) {\n}",
      java: "static int firstUniqChar(String s) {\n    return -1;\n}",
      cpp: "int firstUniqChar(string s) {\n    return -1;\n}",
    },
    examples: [
      {
        input: "leetcode",
        output: "0",
        explanation: "'l' is the first unique character at index 0.",
      },
    ],
    constraints: ["1 <= s.length <= 10^5", "s consists of only lowercase English letters."],
    testCases: [
      { input: "leetcode", expectedOutput: "0", isHidden: false },
      { input: "loveleetcode", expectedOutput: "2", isHidden: true },
      { input: "aabb", expectedOutput: "-1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Intersection of Two Arrays",
    description: "Given two integer arrays nums1 and nums2 separated by newline, return an array of their intersection. Each element in the result must be unique.",
    topic: "hashmap",
    subTopic: "set-operations",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["hash-set", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def intersection(nums1, nums2):\n    pass",
      javascript: "function intersection(nums1, nums2) {\n}",
      java: "static String intersection(int[] nums1, int[] nums2) {\n    return \"\";\n}",
      cpp: "string intersection(vector<int>& nums1, vector<int>& nums2) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,2,2,1\n2,2",
        output: "2",
        explanation: "The unique intersecting element is 2.",
      },
    ],
    constraints: ["1 <= nums1.length, nums2.length <= 1000", "0 <= nums1[i], nums2[i] <= 1000"],
    testCases: [
      { input: "1,2,2,1\n2,2", expectedOutput: "2", isHidden: false },
      { input: "4,9,5\n9,4,9,8,4", expectedOutput: "4,9", isHidden: true },
      { input: "1,2,3\n4,5,6", expectedOutput: "[]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 8. SLIDING WINDOW
   * ========================================================================= */
  {
    title: "Minimum Size Subarray Sum",
    description: "Given an array of positive integers nums and a positive integer target separated by newline, return the minimal length of a contiguous subarray of which the sum is greater than or equal to target. If none, return 0.",
    topic: "arrays",
    subTopic: "sliding-window",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["sliding-window", "arrays", "two-pointers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def min_sub_array_len(target, nums):\n    pass",
      javascript: "function minSubArrayLen(target, nums) {\n}",
      java: "static int minSubArrayLen(int target, int[] nums) {\n    return 0;\n}",
      cpp: "int minSubArrayLen(int target, vector<int>& nums) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "7\n2,3,1,2,4,3",
        output: "2",
        explanation: "The subarray [4, 3] has the minimal length under the problem constraint.",
      },
    ],
    constraints: ["1 <= target <= 10^9", "1 <= nums.length <= 10^5"],
    testCases: [
      { input: "7\n2,3,1,2,4,3", expectedOutput: "2", isHidden: false },
      { input: "4\n1,4,4", expectedOutput: "1", isHidden: true },
      { input: "11\n1,1,1,1,1,1,1,1", expectedOutput: "0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Sliding Window Maximum",
    description: "Given an array of integers nums and a sliding window of size k moving from left to right, return the max sliding window values comma-separated.",
    topic: "queue",
    subTopic: "sliding-window",
    difficulty: "hard",
    interviewLevel: "senior",
    concepts: ["monotonic-queue", "deque", "sliding-window"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def max_sliding_window(nums, k):\n    pass",
      javascript: "function maxSlidingWindow(nums, k) {\n}",
      java: "static String maxSlidingWindow(int[] nums, int k) {\n    return \"\";\n}",
      cpp: "string maxSlidingWindow(vector<int>& nums, int k) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,3,-1,-3,5,3,6,7\n3",
        output: "3,3,5,5,6,7",
        explanation: "Maximum of each 3-element sliding window.",
      },
    ],
    constraints: ["1 <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4", "1 <= k <= nums.length"],
    testCases: [
      { input: "1,3,-1,-3,5,3,6,7\n3", expectedOutput: "3,3,5,5,6,7", isHidden: false },
      { input: "1\n1", expectedOutput: "1", isHidden: true },
      { input: "1,-1\n1", expectedOutput: "1,-1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Permutation in String",
    description: "Given two strings s1 and s2 separated by newline, return true if s2 contains a permutation of s1, or false otherwise.",
    topic: "strings",
    subTopic: "sliding-window",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["sliding-window", "hash-map", "two-pointers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def check_inclusion(s1, s2):\n    pass",
      javascript: "function checkInclusion(s1, s2) {\n}",
      java: "static boolean checkInclusion(String s1, String s2) {\n    return false;\n}",
      cpp: "bool checkInclusion(string s1, string s2) {\n    return false;\n}",
    },
    examples: [
      {
        input: "ab\neidbaooo",
        output: "true",
        explanation: "s2 contains one permutation of s1 ('ba').",
      },
    ],
    constraints: ["1 <= s1.length, s2.length <= 10^4"],
    testCases: [
      { input: "ab\neidbaooo", expectedOutput: "true", isHidden: false },
      { input: "ab\neidboaoo", expectedOutput: "false", isHidden: true },
      { input: "adc\ndcda", expectedOutput: "true", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 9. STACK & QUEUE
   * ========================================================================= */
  {
    title: "Min Stack",
    description: "Simulate a stack supporting push, pop, top, and retrieving the minimum element in constant O(1) time. Input is sequence of comma-separated operations.",
    topic: "stack",
    subTopic: "stack-design",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["stack", "design", "data-structures"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def process_min_stack(operations):\n    pass",
      javascript: "function processMinStack(operations) {\n}",
      java: "static String processMinStack(String operations) {\n    return \"\";\n}",
      cpp: "string processMinStack(string operations) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "push -2, push 0, push -3, getMin, pop, top, getMin",
        output: "-3,0,-2",
        explanation: "getMin returns -3, after pop top is 0, getMin returns -2.",
      },
    ],
    constraints: ["Operations are valid sequence of push, pop, top, getMin."],
    testCases: [
      { input: "push -2, push 0, push -3, getMin, pop, top, getMin", expectedOutput: "-3,0,-2", isHidden: false },
      { input: "push 1, push 2, top, getMin", expectedOutput: "2,1", isHidden: true },
      { input: "push 5, getMin", expectedOutput: "5", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Daily Temperatures",
    description: "Given an array of integers temperatures representing daily temperatures, return an array answer such that answer[i] is the number of days you have to wait after the ith day to get a warmer temperature. If no future day is warmer, answer[i] == 0.",
    topic: "stack",
    subTopic: "monotonic-stack",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["monotonic-stack", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def daily_temperatures(temperatures):\n    pass",
      javascript: "function dailyTemperatures(temperatures) {\n}",
      java: "static String dailyTemperatures(int[] temperatures) {\n    return \"\";\n}",
      cpp: "string dailyTemperatures(vector<int>& temperatures) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "73,74,75,71,69,72,76,73",
        output: "1,1,4,2,1,1,0,0",
        explanation: "Using a monotonic decreasing stack to resolve waiting days in linear time.",
      },
    ],
    constraints: ["1 <= temperatures.length <= 10^5", "30 <= temperatures[i] <= 100"],
    testCases: [
      { input: "73,74,75,71,69,72,76,73", expectedOutput: "1,1,4,2,1,1,0,0", isHidden: false },
      { input: "30,40,50,60", expectedOutput: "1,1,1,0", isHidden: true },
      { input: "30,60,90", expectedOutput: "1,1,0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Evaluate Reverse Polish Notation",
    description: "Evaluate the value of an arithmetic expression in Reverse Polish Notation (postfix). Valid operators are +, -, *, and /.",
    topic: "stack",
    subTopic: "expression-evaluation",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["stack", "math", "evaluation"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def eval_rpn(tokens):\n    pass",
      javascript: "function evalRPN(tokens) {\n}",
      java: "static int evalRPN(String[] tokens) {\n    return 0;\n}",
      cpp: "int evalRPN(vector<string>& tokens) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "2,1,+,3,*",
        output: "9",
        explanation: "((2 + 1) * 3) = 9.",
      },
    ],
    constraints: ["1 <= tokens.length <= 10^4"],
    testCases: [
      { input: "2,1,+,3,*", expectedOutput: "9", isHidden: false },
      { input: "4,13,5,/,+", expectedOutput: "6", isHidden: true },
      { input: "10,6,9,3,+,-11,*,/,*,17,+,5,+", expectedOutput: "22", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Implement Queue using Stacks",
    description: "Implement a FIFO queue using only two LIFO stacks. Operations: push x, pop, peek, empty.",
    topic: "queue",
    subTopic: "queue-design",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["queue", "stack", "design"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def queue_operations(ops):\n    pass",
      javascript: "function queueOperations(ops) {\n}",
      java: "static String queueOperations(String ops) {\n    return \"\";\n}",
      cpp: "string queueOperations(string ops) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "push 1, push 2, peek, pop, empty",
        output: "1,1,false",
        explanation: "peek returns 1, pop returns 1, empty returns false.",
      },
    ],
    constraints: ["All operations are valid queue commands."],
    testCases: [
      { input: "push 1, push 2, peek, pop, empty", expectedOutput: "1,1,false", isHidden: false },
      { input: "push 1, pop, empty", expectedOutput: "1,true", isHidden: true },
      { input: "push 5, peek", expectedOutput: "5", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Rotting Oranges",
    description: "Given an m x n grid where 0 is empty, 1 is fresh orange, and 2 is rotten orange, return the minimum number of minutes that must elapse until no cell has a fresh orange. If impossible, return -1.",
    topic: "queue",
    subTopic: "bfs-grid",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["bfs", "queue", "matrix", "graphs"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def oranges_rotting(grid):\n    pass",
      javascript: "function orangesRotting(grid) {\n}",
      java: "static int orangesRotting(int[][] grid) {\n    return 0;\n}",
      cpp: "int orangesRotting(vector<vector<int>>& grid) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "2,1,1;1,1,0;0,1,1",
        output: "4",
        explanation: "All fresh oranges rot in 4 minutes using multi-source BFS.",
      },
    ],
    constraints: ["m == grid.length, n == grid[i].length", "1 <= m, n <= 10"],
    testCases: [
      { input: "2,1,1;1,1,0;0,1,1", expectedOutput: "4", isHidden: false },
      { input: "2,1,1;0,1,1;1,0,1", expectedOutput: "-1", isHidden: true },
      { input: "0,2", expectedOutput: "0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 10. LINKED LIST
   * ========================================================================= */
  {
    title: "Reverse Linked List",
    description: "Given the values of a singly linked list comma-separated, reverse the linked list and return the values in reversed order.",
    topic: "linked-list",
    subTopic: "traversal",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["linked-list", "pointers", "iteration"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def reverse_linked_list(head):\n    pass",
      javascript: "function reverseLinkedList(head) {\n}",
      java: "static String reverseLinkedList(String head) {\n    return \"\";\n}",
      cpp: "string reverseLinkedList(string head) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,2,3,4,5",
        output: "5,4,3,2,1",
        explanation: "Reversing pointers yields [5, 4, 3, 2, 1].",
      },
    ],
    constraints: ["The number of nodes is in range [0, 5000]."],
    testCases: [
      { input: "1,2,3,4,5", expectedOutput: "5,4,3,2,1", isHidden: false },
      { input: "1,2", expectedOutput: "2,1", isHidden: true },
      { input: "1", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Merge Two Sorted Lists",
    description: "Merge two sorted linked lists list1 and list2 (provided as newline-separated comma lists) and return the merged sorted list.",
    topic: "linked-list",
    subTopic: "two-pointers",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["linked-list", "merging", "recursion"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def merge_two_lists(l1, l2):\n    pass",
      javascript: "function mergeTwoLists(l1, l2) {\n}",
      java: "static String mergeTwoLists(String l1, String l2) {\n    return \"\";\n}",
      cpp: "string mergeTwoLists(string l1, string l2) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,2,4\n1,3,4",
        output: "1,1,2,3,4,4",
        explanation: "Merging both sorted lists gives 1, 1, 2, 3, 4, 4.",
      },
    ],
    constraints: ["The number of nodes in both lists is in range [0, 50]."],
    testCases: [
      { input: "1,2,4\n1,3,4", expectedOutput: "1,1,2,3,4,4", isHidden: false },
      { input: "0\n0", expectedOutput: "0,0", isHidden: true },
      { input: "2\n1", expectedOutput: "1,2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Linked List Cycle",
    description: "Given a linked list and pos indicating where tail connects to form a cycle (or -1 if no cycle), determine if the list has a cycle using Floyd's Tortoise and Hare algorithm.",
    topic: "linked-list",
    subTopic: "fast-slow-pointers",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["linked-list", "two-pointers", "cycle-detection"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def has_cycle(head, pos):\n    pass",
      javascript: "function hasCycle(head, pos) {\n}",
      java: "static boolean hasCycle(String head, int pos) {\n    return false;\n}",
      cpp: "bool hasCycle(string head, int pos) {\n    return false;\n}",
    },
    examples: [
      {
        input: "3,2,0,-4\n1",
        output: "true",
        explanation: "There is a cycle where tail connects to index 1.",
      },
    ],
    constraints: ["Number of nodes in range [0, 10^4].", "pos is -1 or valid index."],
    testCases: [
      { input: "3,2,0,-4\n1", expectedOutput: "true", isHidden: false },
      { input: "1,2\n0", expectedOutput: "true", isHidden: true },
      { input: "1\n-1", expectedOutput: "false", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Remove Nth Node From End of List",
    description: "Given the head of a linked list and an integer n, remove the nth node from the end of the list and return its elements.",
    topic: "linked-list",
    subTopic: "two-pointers",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["linked-list", "two-pointers"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def remove_nth_from_end(head, n):\n    pass",
      javascript: "function removeNthFromEnd(head, n) {\n}",
      java: "static String removeNthFromEnd(String head, int n) {\n    return \"\";\n}",
      cpp: "string removeNthFromEnd(string head, int n) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "1,2,3,4,5\n2",
        output: "1,2,3,5",
        explanation: "The 2nd node from end (4) is removed.",
      },
    ],
    constraints: ["The number of nodes in the list is sz.", "1 <= sz <= 30", "1 <= n <= sz"],
    testCases: [
      { input: "1,2,3,4,5\n2", expectedOutput: "1,2,3,5", isHidden: false },
      { input: "1\n1", expectedOutput: "[]", isHidden: true },
      { input: "1,2\n1", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 11. RECURSION & BACKTRACKING
   * ========================================================================= */
  {
    title: "Tower of Hanoi",
    description: "Given an integer n disks, calculate the minimum number of moves required to transfer all n disks from rod A to rod C using helper rod B.",
    topic: "recursion",
    subTopic: "classic-recursion",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["recursion", "math", "divide-and-conquer"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def tower_of_hanoi(n):\n    pass",
      javascript: "function towerOfHanoi(n) {\n}",
      java: "static long towerOfHanoi(int n) {\n    return 0;\n}",
      cpp: "long long towerOfHanoi(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "3",
        output: "7",
        explanation: "For 3 disks, 2^3 - 1 = 7 moves.",
      },
    ],
    constraints: ["1 <= n <= 30"],
    testCases: [
      { input: "3", expectedOutput: "7", isHidden: false },
      { input: "1", expectedOutput: "1", isHidden: true },
      { input: "4", expectedOutput: "15", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Generate Parentheses",
    description: "Given n pairs of parentheses, write a function to generate all combinations of well-formed parentheses comma-separated.",
    topic: "recursion",
    subTopic: "backtracking",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["backtracking", "recursion", "strings"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def generate_parenthesis(n):\n    pass",
      javascript: "function generateParenthesis(n) {\n}",
      java: "static String generateParenthesis(int n) {\n    return \"\";\n}",
      cpp: "string generateParenthesis(int n) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "3",
        output: "((())),(()()),(())(),()(()),()()()",
        explanation: "All 5 valid balanced combinations for 3 pairs.",
      },
    ],
    constraints: ["1 <= n <= 8"],
    testCases: [
      { input: "3", expectedOutput: "((())),(()()),(())(),()(()),()()()", isHidden: false },
      { input: "1", expectedOutput: "()", isHidden: true },
      { input: "2", expectedOutput: "(())()", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Subsets",
    description: "Given an integer array nums of unique elements, return all possible subsets (the power set). The solution set must not contain duplicate subsets.",
    topic: "recursion",
    subTopic: "backtracking",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["backtracking", "bit-manipulation", "recursion"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def subsets(nums):\n    pass",
      javascript: "function subsets(nums) {\n}",
      java: "static String subsets(int[] nums) {\n    return \"[]\";\n}",
      cpp: "string subsets(vector<int>& nums) {\n    return \"[]\";\n}",
    },
    examples: [
      {
        input: "1,2,3",
        output: "[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]",
        explanation: "The 8 subsets of {1, 2, 3}.",
      },
    ],
    constraints: ["1 <= nums.length <= 10"],
    testCases: [
      { input: "1,2,3", expectedOutput: "[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]", isHidden: false },
      { input: "0", expectedOutput: "[],[0]", isHidden: true },
      { input: "1,2", expectedOutput: "[],[1],[2],[1,2]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 12. TREES
   * ========================================================================= */
  {
    title: "Maximum Depth of Binary Tree",
    description: "Given a binary tree serialized in level-order comma-separated ('null' for missing nodes), return its maximum depth.",
    topic: "trees",
    subTopic: "tree-depth",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["tree", "dfs", "bfs", "recursion"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def max_depth(tree_str):\n    pass",
      javascript: "function maxDepth(treeStr) {\n}",
      java: "static int maxDepth(String treeStr) {\n    return 0;\n}",
      cpp: "int maxDepth(string treeStr) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "3,9,20,null,null,15,7",
        output: "3",
        explanation: "The tree depth is 3 levels.",
      },
    ],
    constraints: ["The number of nodes is in range [0, 10^4]."],
    testCases: [
      { input: "3,9,20,null,null,15,7", expectedOutput: "3", isHidden: false },
      { input: "1,null,2", expectedOutput: "2", isHidden: true },
      { input: "null", expectedOutput: "0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Invert Binary Tree",
    description: "Given the root of a binary tree in level order, invert the tree (swap left and right children recursively) and return the serialized inverted tree.",
    topic: "trees",
    subTopic: "tree-transformation",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["tree", "recursion", "dfs"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def invert_tree(tree_str):\n    pass",
      javascript: "function invertTree(treeStr) {\n}",
      java: "static String invertTree(String treeStr) {\n    return \"\";\n}",
      cpp: "string invertTree(string treeStr) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "4,2,7,1,3,6,9",
        output: "4,7,2,9,6,3,1",
        explanation: "Every left and right child swapped.",
      },
    ],
    constraints: ["The number of nodes in tree is in range [0, 100]."],
    testCases: [
      { input: "4,2,7,1,3,6,9", expectedOutput: "4,7,2,9,6,3,1", isHidden: false },
      { input: "2,1,3", expectedOutput: "2,3,1", isHidden: true },
      { input: "null", expectedOutput: "null", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Lowest Common Ancestor of a Binary Search Tree",
    description: "Given a binary search tree (BST) and two node values p and q, find the lowest common ancestor (LCA) node in the BST.",
    topic: "trees",
    subTopic: "bst",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["tree", "bst", "recursion"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def lowest_common_ancestor(tree_str, p, q):\n    pass",
      javascript: "function lowestCommonAncestor(treeStr, p, q) {\n}",
      java: "static int lowestCommonAncestor(String treeStr, int p, int q) {\n    return 0;\n}",
      cpp: "int lowestCommonAncestor(string treeStr, int p, int q) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "6,2,8,0,4,7,9,null,null,3,5\n2\n8",
        output: "6",
        explanation: "The LCA of nodes 2 and 8 is 6.",
      },
    ],
    constraints: ["All node values are unique.", "p and q exist in BST."],
    testCases: [
      { input: "6,2,8,0,4,7,9,null,null,3,5\n2\n8", expectedOutput: "6", isHidden: false },
      { input: "6,2,8,0,4,7,9,null,null,3,5\n2\n4", expectedOutput: "2", isHidden: true },
      { input: "2,1\n2\n1", expectedOutput: "2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Binary Tree Level Order Traversal",
    description: "Given a binary tree, return the level order traversal of its nodes' values (i.e., from left to right, level by level) formatted as JSON.",
    topic: "trees",
    subTopic: "bfs",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["tree", "bfs", "queue"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def level_order(tree_str):\n    pass",
      javascript: "function levelOrder(treeStr) {\n}",
      java: "static String levelOrder(String treeStr) {\n    return \"[]\";\n}",
      cpp: "string levelOrder(string treeStr) {\n    return \"[]\";\n}",
    },
    examples: [
      {
        input: "3,9,20,null,null,15,7",
        output: "[[3],[9,20],[15,7]]",
        explanation: "Level 0: [3], Level 1: [9, 20], Level 2: [15, 7].",
      },
    ],
    constraints: ["The number of nodes in the tree is in range [0, 2000]."],
    testCases: [
      { input: "3,9,20,null,null,15,7", expectedOutput: "[[3],[9,20],[15,7]]", isHidden: false },
      { input: "1", expectedOutput: "[[1]]", isHidden: true },
      { input: "null", expectedOutput: "[]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 13. GRAPHS
   * ========================================================================= */
  {
    title: "Course Schedule",
    description: "There are total numCourses courses you have to take, labeled from 0 to numCourses - 1. You are given prerequisites pairs. Return true if you can finish all courses (cycle detection in directed graph).",
    topic: "graphs",
    subTopic: "topological-sort",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["graph", "topological-sort", "dfs", "bfs"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def can_finish(num_courses, prerequisites):\n    pass",
      javascript: "function canFinish(numCourses, prerequisites) {\n}",
      java: "static boolean canFinish(int numCourses, String prerequisites) {\n    return false;\n}",
      cpp: "bool canFinish(int numCourses, string prerequisites) {\n    return false;\n}",
    },
    examples: [
      {
        input: "2\n[[1,0]]",
        output: "true",
        explanation: "To take course 1 you take course 0 first. No cycle.",
      },
    ],
    constraints: ["1 <= numCourses <= 2000", "0 <= prerequisites.length <= 5000"],
    testCases: [
      { input: "2\n[[1,0]]", expectedOutput: "true", isHidden: false },
      { input: "2\n[[1,0],[0,1]]", expectedOutput: "false", isHidden: true },
      { input: "3\n[[1,0],[2,1]]", expectedOutput: "true", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Clone Graph",
    description: "Given a reference of a node in a connected undirected graph, return a deep copy (clone) of the graph using BFS or DFS hashing.",
    topic: "graphs",
    subTopic: "graph-traversal",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["graph", "bfs", "dfs", "hash-map"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def clone_graph(adj_list):\n    pass",
      javascript: "function cloneGraph(adjList) {\n}",
      java: "static String cloneGraph(String adjList) {\n    return \"[]\";\n}",
      cpp: "string cloneGraph(string adjList) {\n    return \"[]\";\n}",
    },
    examples: [
      {
        input: "[[2,4],[1,3],[2,4],[1,3]]",
        output: "[[2,4],[1,3],[2,4],[1,3]]",
        explanation: "A complete deep clone of the 4-node cycle graph.",
      },
    ],
    constraints: ["The number of nodes is in range [0, 100]."],
    testCases: [
      { input: "[[2,4],[1,3],[2,4],[1,3]]", expectedOutput: "[[2,4],[1,3],[2,4],[1,3]]", isHidden: false },
      { input: "[[]]", expectedOutput: "[[]]", isHidden: true },
      { input: "[]", expectedOutput: "[]", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Word Ladder",
    description: "Given beginWord, endWord, and wordList separated by newlines, return the number of words in the shortest transformation sequence from beginWord to endWord, or 0 if no such sequence exists.",
    topic: "graphs",
    subTopic: "bfs-shortest-path",
    difficulty: "hard",
    interviewLevel: "senior",
    concepts: ["bfs", "hash-table", "graph"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def ladder_length(begin_word, end_word, word_list):\n    pass",
      javascript: "function ladderLength(beginWord, endWord, wordList) {\n}",
      java: "static int ladderLength(String beginWord, String endWord, String wordList) {\n    return 0;\n}",
      cpp: "int ladderLength(string beginWord, string endWord, string wordList) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "hit\ncog\nhot,dot,dog,lot,log,cog",
        output: "5",
        explanation: "One shortest path: hit -> hot -> dot -> dog -> cog is 5 words.",
      },
    ],
    constraints: ["1 <= beginWord.length <= 10", "wordList contains unique words."],
    testCases: [
      { input: "hit\ncog\nhot,dot,dog,lot,log,cog", expectedOutput: "5", isHidden: false },
      { input: "hit\ncog\nhot,dot,dog,lot,log", expectedOutput: "0", isHidden: true },
      { input: "a\nc\na,b,c", expectedOutput: "2", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 14. DYNAMIC PROGRAMMING
   * ========================================================================= */
  {
    title: "Coin Change",
    description: "Given an integer array coins and an integer amount separated by newline, return the fewest number of coins that you need to make up that amount. If cannot be made up, return -1.",
    topic: "dynamic-programming",
    subTopic: "knapsack",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["dynamic-programming", "bfs"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def coin_change(coins, amount):\n    pass",
      javascript: "function coinChange(coins, amount) {\n}",
      java: "static int coinChange(int[] coins, int amount) {\n    return -1;\n}",
      cpp: "int coinChange(vector<int>& coins, int amount) {\n    return -1;\n}",
    },
    examples: [
      {
        input: "1,2,5\n11",
        output: "3",
        explanation: "11 = 5 + 5 + 1 (3 coins).",
      },
    ],
    constraints: ["1 <= coins.length <= 12", "1 <= coins[i] <= 2^31 - 1", "0 <= amount <= 10^4"],
    testCases: [
      { input: "1,2,5\n11", expectedOutput: "3", isHidden: false },
      { input: "2\n3", expectedOutput: "-1", isHidden: true },
      { input: "1\n0", expectedOutput: "0", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "House Robber",
    description: "You are a professional robber planning to rob houses along a street. Given an integer array nums representing the amount of money of each house, return the maximum money you can rob without robbing adjacent houses.",
    topic: "dynamic-programming",
    subTopic: "linear-dp",
    difficulty: "medium",
    interviewLevel: "beginner",
    concepts: ["dynamic-programming", "arrays"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def rob(nums):\n    pass",
      javascript: "function rob(nums) {\n}",
      java: "static int rob(int[] nums) {\n    return 0;\n}",
      cpp: "int rob(vector<int>& nums) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "1,2,3,1",
        output: "4",
        explanation: "Rob house 1 (money = 1) and house 3 (money = 3). Total = 4.",
      },
    ],
    constraints: ["1 <= nums.length <= 100", "0 <= nums[i] <= 400"],
    testCases: [
      { input: "1,2,3,1", expectedOutput: "4", isHidden: false },
      { input: "2,7,9,3,1", expectedOutput: "12", isHidden: true },
      { input: "2,1,1,2", expectedOutput: "4", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "0/1 Knapsack Problem",
    description: "Given weights and values of n items, and maximum capacity W, find the maximum value that can be put in a knapsack. Input: weights\nvalues\nW.",
    topic: "dynamic-programming",
    subTopic: "knapsack",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: ["dynamic-programming", "optimization"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def knap_sack(weights, values, W):\n    pass",
      javascript: "function knapSack(weights, values, W) {\n}",
      java: "static int knapSack(int[] weights, int[] values, int W) {\n    return 0;\n}",
      cpp: "int knapSack(vector<int>& weights, vector<int>& values, int W) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "10,20,30\n60,100,120\n50",
        output: "220",
        explanation: "Taking item 2 (20 wt, 100 val) and item 3 (30 wt, 120 val) = 220 value within capacity 50.",
      },
    ],
    constraints: ["1 <= n <= 100", "1 <= W <= 1000"],
    testCases: [
      { input: "10,20,30\n60,100,120\n50", expectedOutput: "220", isHidden: false },
      { input: "1,2,3\n10,15,40\n6", expectedOutput: "65", isHidden: true },
      { input: "5,4,6,3\n10,40,30,50\n10", expectedOutput: "90", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Edit Distance",
    description: "Given two strings word1 and word2 separated by newline, return the minimum number of operations required to convert word1 to word2 (insert, delete, or replace a character).",
    topic: "dynamic-programming",
    subTopic: "string-dp",
    difficulty: "hard",
    interviewLevel: "senior",
    concepts: ["dynamic-programming", "strings", "levenshtein"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def min_distance(word1, word2):\n    pass",
      javascript: "function minDistance(word1, word2) {\n}",
      java: "static int minDistance(String word1, String word2) {\n    return 0;\n}",
      cpp: "int minDistance(string word1, string word2) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "horse\nros",
        output: "3",
        explanation: "horse -> rorse (replace 'h' with 'r') -> rose (remove 'r') -> ros (remove 'e').",
      },
    ],
    constraints: ["0 <= word1.length, word2.length <= 500"],
    testCases: [
      { input: "horse\nros", expectedOutput: "3", isHidden: false },
      { input: "intention\nexecution", expectedOutput: "5", isHidden: true },
      { input: "a\nb", expectedOutput: "1", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 15. SQL PRACTICE
   * ========================================================================= */
  {
    title: "Second Highest Salary",
    description: "Write a SQL query to report the second highest salary from the Employee table. If there is no second highest salary, the query should report null.",
    topic: "sql",
    subTopic: "subqueries",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["sql", "aggregation", "subquery"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "# Write your SQL solution\nquery = 'SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);'",
      javascript: "// Write your SQL solution\nconst query = 'SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);';",
      java: "// Write your SQL query\nString query = \"SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);\";",
      cpp: "// Write your SQL query\nstring query = \"SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);\";",
    },
    examples: [
      {
        input: "Employee: id, salary [1: 100, 2: 200, 3: 300]",
        output: "200",
        explanation: "200 is the second highest distinct salary.",
      },
    ],
    constraints: ["Employee table has columns id (int) and salary (int)."],
    testCases: [
      { input: "100,200,300", expectedOutput: "200", isHidden: false },
      { input: "100", expectedOutput: "null", isHidden: true },
      { input: "500,500,500", expectedOutput: "null", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Employees Earning More Than Their Managers",
    description: "Write a SQL query to find employees who earn more than their managers. Return the employee names separated by commas.",
    topic: "sql",
    subTopic: "joins",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["sql", "self-join", "filtering"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "# Write your SQL solution\nquery = 'SELECT e1.name FROM Employee e1 JOIN Employee e2 ON e1.managerId = e2.id WHERE e1.salary > e2.salary;'",
      javascript: "// Write your SQL solution\nconst query = 'SELECT e1.name FROM Employee e1 JOIN Employee e2 ON e1.managerId = e2.id WHERE e1.salary > e2.salary;';",
      java: "// Write your SQL query\nString query = \"SELECT e1.name FROM Employee e1 JOIN Employee e2 ON e1.managerId = e2.id WHERE e1.salary > e2.salary;\";",
      cpp: "// Write your SQL query\nstring query = \"SELECT e1.name FROM Employee e1 JOIN Employee e2 ON e1.managerId = e2.id WHERE e1.salary > e2.salary;\";",
    },
    examples: [
      {
        input: "Joe:70000:3,Henry:80000:4,Sam:60000:Null,Max:90000:Null",
        output: "Joe",
        explanation: "Joe earns 70000 while his manager Sam earns 60000.",
      },
    ],
    constraints: ["Table has id, name, salary, managerId."],
    testCases: [
      { input: "Joe:70000:3,Henry:80000:4,Sam:60000:Null,Max:90000:Null", expectedOutput: "Joe", isHidden: false },
      { input: "Alice:100000:2,Bob:120000:Null", expectedOutput: "None", isHidden: true },
      { input: "A:50000:2,B:40000:Null", expectedOutput: "A", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Department Highest Salary",
    description: "Write a SQL query to find employees who have the highest salary in each department.",
    topic: "sql",
    subTopic: "group-by",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: ["sql", "window-functions", "group-by", "join"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "# Write your SQL solution\nquery = 'SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary FROM Employee e JOIN Department d ON e.departmentId = d.id WHERE (e.departmentId, e.salary) IN (SELECT departmentId, MAX(salary) FROM Employee GROUP BY departmentId);'",
      javascript: "// Write your SQL solution\nconst query = 'SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary FROM Employee e JOIN Department d ON e.departmentId = d.id WHERE (e.departmentId, e.salary) IN (SELECT departmentId, MAX(salary) FROM Employee GROUP BY departmentId);';",
      java: "// Write your SQL query\nString query = \"SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary FROM Employee e JOIN Department d ON e.departmentId = d.id WHERE (e.departmentId, e.salary) IN (SELECT departmentId, MAX(salary) FROM Employee GROUP BY departmentId);\";",
      cpp: "// Write your SQL query\nstring query = \"SELECT d.name AS Department, e.name AS Employee, e.salary AS Salary FROM Employee e JOIN Department d ON e.departmentId = d.id WHERE (e.departmentId, e.salary) IN (SELECT departmentId, MAX(salary) FROM Employee GROUP BY departmentId);\";",
    },
    examples: [
      {
        input: "IT:Jim:90000,Sales:Henry:80000",
        output: "IT:Jim:90000,Sales:Henry:80000",
        explanation: "Highest earner in IT and Sales departments.",
      },
    ],
    constraints: ["Employee and Department tables properly keyed."],
    testCases: [
      { input: "IT:Jim:90000,Sales:Henry:80000", expectedOutput: "IT:Jim:90000,Sales:Henry:80000", isHidden: false },
      { input: "Engineering:Max:95000", expectedOutput: "Engineering:Max:95000", isHidden: true },
      { input: "HR:Lisa:60000,HR:Bob:55000", expectedOutput: "HR:Lisa:60000", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  /* =========================================================================
   * 16. BASIC PROGRAMMING / FRESHER QUESTIONS
   * ========================================================================= */
  {
    title: "Leap Year Checker",
    description: "Given a year as an integer, determine whether it is a leap year. A leap year is divisible by 4, except end-of-century years, which must be divisible by 400. Return 'true' or 'false'.",
    topic: "basics",
    subTopic: "conditions",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["conditions", "modulo", "logic"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def is_leap_year(year):\n    pass",
      javascript: "function isLeapYear(year) {\n}",
      java: "static boolean isLeapYear(int year) {\n    return false;\n}",
      cpp: "bool isLeapYear(int year) {\n    return false;\n}",
    },
    examples: [
      {
        input: "2024",
        output: "true",
        explanation: "2024 is divisible by 4 and not a century year.",
      },
    ],
    constraints: ["1 <= year <= 9999"],
    testCases: [
      { input: "2024", expectedOutput: "true", isHidden: false },
      { input: "1900", expectedOutput: "false", isHidden: true },
      { input: "2000", expectedOutput: "true", isHidden: true },
      { input: "2023", expectedOutput: "false", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Sum of Digits",
    description: "Given a non-negative integer n, calculate and return the sum of its individual digits.",
    topic: "basics",
    subTopic: "loops",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["loops", "arithmetic", "modulo"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def sum_of_digits(n):\n    pass",
      javascript: "function sumOfDigits(n) {\n}",
      java: "static int sumOfDigits(int n) {\n    return 0;\n}",
      cpp: "int sumOfDigits(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "12345",
        output: "15",
        explanation: "1 + 2 + 3 + 4 + 5 = 15.",
      },
    ],
    constraints: ["0 <= n <= 2 * 10^9"],
    testCases: [
      { input: "12345", expectedOutput: "15", isHidden: false },
      { input: "0", expectedOutput: "0", isHidden: true },
      { input: "999", expectedOutput: "27", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Armstrong Number",
    description: "Determine whether a given positive integer is an Armstrong number (an n-digit number that is equal to the sum of the nth powers of its digits). Return 'true' or 'false'.",
    topic: "basics",
    subTopic: "numbers",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["math", "numbers", "loops"],
    supportedLanguages: ["python", "javascript", "java", "cpp"],
    starterCode: {
      python: "def is_armstrong(n):\n    pass",
      javascript: "function isArmstrong(n) {\n}",
      java: "static boolean isArmstrong(int n) {\n    return false;\n}",
      cpp: "bool isArmstrong(int n) {\n    return false;\n}",
    },
    examples: [
      {
        input: "153",
        output: "true",
        explanation: "1^3 + 5^3 + 3^3 = 1 + 125 + 27 = 153.",
      },
    ],
    constraints: ["1 <= n <= 10^8"],
    testCases: [
      { input: "153", expectedOutput: "true", isHidden: false },
      { input: "370", expectedOutput: "true", isHidden: true },
      { input: "123", expectedOutput: "false", isHidden: true },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },
];

module.exports = {
  expandedCodingProblems,
};
