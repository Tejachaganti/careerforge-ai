"use strict";

require("dotenv").config();

const mongoose = require("mongoose");
const CodingProblem = require("../models/CodingProblem");

const problems = [
  {
    title: "Two Sum",
    description:
      "Given an array of integers and a target value, return the indices of the two numbers that add up to the target.",

    topic: "arrays",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def two_sum(nums, target):\n    pass",

      javascript:
        "function twoSum(nums, target) {\n}",

      java:
        "import java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[2,7,11,15], 9",
        output: "[0,1]",
        explanation: "2 + 7 = 9",
      },
      {
        input: "[3,2,4], 6",
        output: "[1,2]",
        explanation: "2 + 4 = 6",
      },
    ],

    constraints: [
      "2 <= nums.length <= 1000",
      "Each input has exactly one solution.",
      "You may not use the same element twice.",
    ],

    testCases: [
      {
        input: "[2,7,11,15],9",
        expectedOutput: "[0,1]",
        isHidden: false,
      },
      {
        input: "[3,2,4],6",
        expectedOutput: "[1,2]",
        isHidden: true,
      },
      {
        input: "[3,3],6",
        expectedOutput: "[0,1]",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Reverse String",
    description:
      "Given a string, return the string in reverse order.",

    topic: "strings",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def reverse_string(s):\n    pass",

      javascript:
        "function reverseString(s) {\n}",

      java:
        "import java.util.*;\n\nclass Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "hello",
        output: "olleh",
        explanation:
          "The characters are reversed.",
      },
      {
        input: "career",
        output: "reerac",
        explanation:
          "The input string is reversed.",
      },
    ],

    constraints: [
      "1 <= s.length <= 1000",
      "The string contains printable characters.",
    ],

    testCases: [
      {
        input: "hello",
        expectedOutput: "olleh",
        isHidden: false,
      },
      {
        input: "career",
        expectedOutput: "reerac",
        isHidden: false,
      },
      {
        input: "abcdef",
        expectedOutput: "fedcba",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Palindrome Number",
    description:
      "Given an integer, determine whether it reads the same forward and backward.",

    topic: "math",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def is_palindrome(x):\n    pass",

      javascript:
        "function isPalindrome(x) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "121",
        output: "true",
        explanation:
          "121 reads the same in both directions.",
      },
      {
        input: "123",
        output: "false",
        explanation:
          "123 is different when reversed.",
      },
    ],

    constraints: [
      "-2^31 <= x <= 2^31 - 1",
    ],

    testCases: [
      {
        input: "121",
        expectedOutput: "true",
        isHidden: false,
      },
      {
        input: "123",
        expectedOutput: "false",
        isHidden: false,
      },
      {
        input: "-121",
        expectedOutput: "false",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Find Maximum Element",
    description:
      "Given an array of integers, find and return the largest element.",

    topic: "arrays",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def find_max(nums):\n    pass",

      javascript:
        "function findMax(nums) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[3,7,2,9,4]",
        output: "9",
        explanation:
          "9 is the largest element.",
      },
    ],

    constraints: [
      "1 <= nums.length <= 1000",
    ],

    testCases: [
      {
        input: "[3,7,2,9,4]",
        expectedOutput: "9",
        isHidden: false,
      },
      {
        input: "[-5,-2,-10]",
        expectedOutput: "-2",
        isHidden: true,
      },
      {
        input: "[42]",
        expectedOutput: "42",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Valid Parentheses",
    description:
      "Given a string containing parentheses, determine whether every opening bracket has a matching closing bracket in the correct order.",

    topic: "stack",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def is_valid(s):\n    pass",

      javascript:
        "function isValid(s) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "()[]{}",
        output: "true",
        explanation:
          "All brackets are correctly matched.",
      },
      {
        input: "([)]",
        output: "false",
        explanation:
          "The brackets are not correctly nested.",
      },
    ],

    constraints: [
      "1 <= s.length <= 1000",
      "s contains only (, ), {, }, [, and ].",
    ],

    testCases: [
      {
        input: "()[]{}",
        expectedOutput: "true",
        isHidden: false,
      },
      {
        input: "([)]",
        expectedOutput: "false",
        isHidden: false,
      },
      {
        input: "{[]}",
        expectedOutput: "true",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Binary Search",
    description:
      "Given a sorted array and a target value, return the index of the target. Return -1 if the target does not exist.",

    topic: "searching",
    difficulty: "medium",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def binary_search(nums, target):\n    pass",

      javascript:
        "function binarySearch(nums, target) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[-1,0,3,5,9,12], 9",
        output: "4",
        explanation:
          "9 is located at index 4.",
      },
      {
        input: "[-1,0,3,5,9,12], 2",
        output: "-1",
        explanation:
          "2 does not exist in the array.",
      },
    ],

    constraints: [
      "1 <= nums.length <= 10000",
      "nums is sorted in ascending order.",
    ],

    testCases: [
      {
        input: "[-1,0,3,5,9,12],9",
        expectedOutput: "4",
        isHidden: false,
      },
      {
        input: "[-1,0,3,5,9,12],2",
        expectedOutput: "-1",
        isHidden: false,
      },
      {
        input: "[1,2,3,4,5],1",
        expectedOutput: "0",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Best Time to Buy and Sell Stock",
    description:
      "Given an array where prices[i] is the price of a stock on day i, find the maximum profit that can be achieved by buying on one day and selling on a later day.",

    topic: "arrays",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def max_profit(prices):\n    pass",

      javascript:
        "function maxProfit(prices) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[7,1,5,3,6,4]",
        output: "5",
        explanation:
          "Buy at 1 and sell at 6.",
      },
      {
        input: "[7,6,4,3,1]",
        output: "0",
        explanation:
          "No profitable transaction exists.",
      },
    ],

    constraints: [
      "1 <= prices.length <= 1000",
      "0 <= prices[i] <= 10000",
    ],

    testCases: [
      {
        input: "[7,1,5,3,6,4]",
        expectedOutput: "5",
        isHidden: false,
      },
      {
        input: "[7,6,4,3,1]",
        expectedOutput: "0",
        isHidden: false,
      },
      {
        input: "[2,4,1,7]",
        expectedOutput: "6",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Maximum Subarray",
    description:
      "Given an integer array, find the contiguous subarray with the largest sum and return that sum.",

    topic: "arrays",
    difficulty: "medium",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def max_subarray(nums):\n    pass",

      javascript:
        "function maxSubArray(nums) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[-2,1,-3,4,-1,2,1,-5,4]",
        output: "6",
        explanation:
          "[4,-1,2,1] has the largest sum.",
      },
    ],

    constraints: [
      "1 <= nums.length <= 1000",
    ],

    testCases: [
      {
        input: "[-2,1,-3,4,-1,2,1,-5,4]",
        expectedOutput: "6",
        isHidden: false,
      },
      {
        input: "[1]",
        expectedOutput: "1",
        isHidden: true,
      },
      {
        input: "[-5,-2,-8]",
        expectedOutput: "-2",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Merge Sorted Arrays",
    description:
      "Given two sorted arrays, merge them into one sorted array.",

    topic: "arrays",
    difficulty: "easy",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def merge_arrays(a, b):\n    pass",

      javascript:
        "function mergeArrays(a, b) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "[1,3,5], [2,4,6]",
        output: "[1,2,3,4,5,6]",
        explanation:
          "Both sorted arrays are merged.",
      },
    ],

    constraints: [
      "0 <= a.length, b.length <= 1000",
      "Both arrays are sorted.",
    ],

    testCases: [
      {
        input: "[1,3,5],[2,4,6]",
        expectedOutput: "[1,2,3,4,5,6]",
        isHidden: false,
      },
      {
        input: "[1,2],[3,4]",
        expectedOutput: "[1,2,3,4]",
        isHidden: true,
      },
      {
        input: "[],[1,2]",
        expectedOutput: "[1,2]",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title:
      "Longest Substring Without Repeating Characters",
    description:
      "Given a string, find the length of the longest substring that contains no repeated characters.",

    topic: "strings",
    difficulty: "medium",

    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],

    starterCode: {
      python:
        "def longest_substring(s):\n    pass",

      javascript:
        "function lengthOfLongestSubstring(s) {\n}",

      java:
        "class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}",

      cpp:
        "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}",
    },

    examples: [
      {
        input: "abcabcbb",
        output: "3",
        explanation:
          "The longest substring is abc.",
      },
      {
        input: "bbbbb",
        output: "1",
        explanation:
          "Only one unique character can be used.",
      },
    ],

    constraints: [
      "0 <= s.length <= 1000",
      "s contains printable characters.",
    ],

    testCases: [
      {
        input: "abcabcbb",
        expectedOutput: "3",
        isHidden: false,
      },
      {
        input: "bbbbb",
        expectedOutput: "1",
        isHidden: false,
      },
      {
        input: "pwwkew",
        expectedOutput: "3",
        isHidden: true,
      },
    ],

    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },
];

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error(
      "MONGO_URI is missing from .env"
    );
  }

  await mongoose.connect(
    process.env.MONGO_URI
  );

  console.log(
    "Connected to MongoDB."
  );

  let inserted = 0;
  let skipped = 0;

  for (const problem of problems) {
    const existing =
      await CodingProblem.findOne({
        title: problem.title,
      });

    if (existing) {
      console.log(
        `SKIPPED: ${problem.title}`
      );

      skipped++;
      continue;
    }

    await CodingProblem.create(problem);

    console.log(
      `INSERTED: ${problem.title}`
    );

    inserted++;
  }

  console.log("");
  console.log(
    `Inserted: ${inserted}`
  );

  console.log(
    `Skipped: ${skipped}`
  );

  console.log(
    `Total seed problems: ${problems.length}`
  );

  await mongoose.disconnect();

  console.log(
    "MongoDB connection closed."
  );
}

seed().catch(
  async (error) => {
    console.error(
      "SEED ERROR:",
      error.message
    );

    try {
      await mongoose.disconnect();
    } catch (_) {}

    process.exit(1);
  }
);