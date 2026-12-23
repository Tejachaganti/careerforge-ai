"use strict";

const CodingProblem = require("../models/CodingProblem");
const { expandedCodingProblems } = require("./expandedCodingProblems.seed");

const codingProblems = [
  {
    title: "Print Hello World",
    description:
      "Write a program that prints Hello World.",
    topic: "basics",
    subTopic: "output",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["output", "syntax"],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
  python: `print("Hello World")`,
  javascript: `console.log("Hello World");`,
  java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello World");
    }
}`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello World";
    return 0;
}`,
},
    examples: [
      {
        input: "",
        output: "Hello World",
        explanation:
          "The program should print the required message.",
      },
    ],
    constraints: [
      "Print exactly Hello World.",
    ],
    testCases: [
  {
    input: "start",
    expectedOutput: "Hello World",
    isHidden: false,
  },
  {
    input: "hidden",
    expectedOutput: "Hello World",
    isHidden: true,
  },
],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Check Even or Odd",
    description:
      "Given an integer, determine whether it is even or odd.",
    topic: "basics",
    subTopic: "conditions",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: ["if-else", "modulo", "conditions"],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
  python: `def check_even_odd(n):
    # Write your solution here
    pass`,
  javascript: `function checkEvenOdd(n) {
  // Write your solution here
}`,
  java: `static String checkEvenOdd(int n) {
    return "";
}`,
  cpp: `string checkEvenOdd(int n) {
    return "";
}`,
},
    examples: [
      {
        input: "8",
        output: "Even",
        explanation:
          "8 is divisible by 2.",
      },
    ],
    constraints: [
      "-1000000 <= n <= 1000000",
    ],
    testCases: [
      {
        input: "8",
        expectedOutput: "Even",
        isHidden: false,
      },
      {
        input: "7",
        expectedOutput: "Odd",
        isHidden: true,
      },
      {
        input: "0",
        expectedOutput: "Even",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Factorial of a Number",
    description:
      "Given a non-negative integer n, calculate n factorial.",
    topic: "functions",
    subTopic: "recursion-and-iteration",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "functions",
      "loops",
      "recursion",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def factorial(n):\n    pass",
      javascript:
        "function factorial(n) {\n}",
      java:
        "static long factorial(int n) {\n    return 0;\n}",
      cpp:
        "long long factorial(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "5",
        output: "120",
        explanation:
          "5! = 5 × 4 × 3 × 2 × 1.",
      },
    ],
    constraints: [
      "0 <= n <= 20",
    ],
    testCases: [
      {
        input: "5",
        expectedOutput: "120",
        isHidden: false,
      },
      {
        input: "0",
        expectedOutput: "1",
        isHidden: true,
      },
      {
        input: "10",
        expectedOutput: "3628800",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Fibonacci Number",
    description:
      "Given n, print the nth Fibonacci number.",
    topic: "functions",
    subTopic: "fibonacci",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "functions",
      "loops",
      "recursion",
      "dynamic-programming",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def fibonacci(n):\n    pass",
      javascript:
        "function fibonacci(n) {\n}",
      java:
        "static long fibonacci(int n) {\n    return 0;\n}",
      cpp:
        "long long fibonacci(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "7",
        output: "13",
        explanation:
          "The Fibonacci sequence starts 0, 1, 1, 2, 3, 5, 8, 13.",
      },
    ],
    constraints: [
      "0 <= n <= 45",
    ],
    testCases: [
      {
        input: "7",
        expectedOutput: "13",
        isHidden: false,
      },
      {
        input: "0",
        expectedOutput: "0",
        isHidden: true,
      },
      {
        input: "10",
        expectedOutput: "55",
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
      "Determine whether an integer reads the same forward and backward.",
    topic: "numbers",
    subTopic: "palindrome",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "numbers",
      "strings",
      "two-pointers",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def is_palindrome(n):\n    pass",
      javascript:
        "function isPalindrome(n) {\n}",
      java:
        "static boolean isPalindrome(int n) {\n    return false;\n}",
      cpp:
        "bool isPalindrome(int n) {\n    return false;\n}",
    },
    examples: [
      {
        input: "121",
        output: "true",
        explanation:
          "121 reads the same in both directions.",
      },
    ],
    constraints: [
      "-2147483648 <= n <= 2147483647",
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
        isHidden: true,
      },
      {
        input: "1221",
        expectedOutput: "true",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Check Prime Number",
    description:
      "Determine whether a given integer is prime.",
    topic: "numbers",
    subTopic: "prime-numbers",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "loops",
      "conditions",
      "number-theory",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def is_prime(n):\n    pass",
      javascript:
        "function isPrime(n) {\n}",
      java:
        "static boolean isPrime(int n) {\n    return false;\n}",
      cpp:
        "bool isPrime(int n) {\n    return false;\n}",
    },
    examples: [
      {
        input: "17",
        output: "true",
        explanation:
          "17 has only two positive divisors: 1 and 17.",
      },
    ],
    constraints: [
      "1 <= n <= 1000000",
    ],
    testCases: [
      {
        input: "17",
        expectedOutput: "true",
        isHidden: false,
      },
      {
        input: "1",
        expectedOutput: "false",
        isHidden: true,
      },
      {
        input: "20",
        expectedOutput: "false",
        isHidden: true,
      },
      {
        input: "97",
        expectedOutput: "true",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Reverse a String",
    description:
      "Given a string, return the string in reverse order.",
    topic: "strings",
    subTopic: "string-manipulation",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "strings",
      "loops",
      "two-pointers",
    ],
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
        "static String reverseString(String s) {\n    return \"\";\n}",
      cpp:
        "string reverseString(string s) {\n    return \"\";\n}",
    },
    examples: [
      {
        input: "hello",
        output: "olleh",
        explanation:
          "The characters are returned in reverse order.",
      },
    ],
    constraints: [
      "1 <= s.length <= 100000",
    ],
    testCases: [
      {
        input: "hello",
        expectedOutput: "olleh",
        isHidden: false,
      },
      {
        input: "careerforge",
        expectedOutput: "egrofereac",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Find Maximum in Array",
    description:
      "Given an array of integers, find the largest element.",
    topic: "arrays",
    subTopic: "array-traversal",
    difficulty: "easy",
    interviewLevel: "beginner",
    concepts: [
      "arrays",
      "loops",
      "comparison",
    ],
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
        "static int findMax(int[] nums) {\n    return 0;\n}",
      cpp:
        "int findMax(vector<int> nums) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "[3, 8, 2, 9, 4]",
        output: "9",
        explanation:
          "9 is the largest element.",
      },
    ],
    constraints: [
      "1 <= nums.length <= 100000",
    ],
    testCases: [
      {
        input: "[3,8,2,9,4]",
        expectedOutput: "9",
        isHidden: false,
      },
      {
        input: "[-5,-2,-10]",
        expectedOutput: "-2",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Two Sum",
    description:
      "Given an array of integers and a target, return the indices of two numbers that add up to the target.",
    topic: "arrays",
    subTopic: "hashing",
    difficulty: "easy",
    interviewLevel: "junior",
    concepts: [
      "arrays",
      "hash-map",
      "two-sum",
    ],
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
        "static int[] twoSum(int[] nums, int target) {\n    return new int[]{};\n}",
      cpp:
        "vector<int> twoSum(vector<int> nums, int target) {\n    return {};\n}",
    },
    examples: [
      {
        input: "[2,7,11,15],9",
        output: "[0,1]",
        explanation:
          "2 + 7 equals 9.",
      },
    ],
    constraints: [
      "2 <= nums.length <= 100000",
      "Each input has exactly one solution.",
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
    title: "Valid Parentheses",
    description:
      "Given a string containing brackets, determine whether every opening bracket has a correctly matched closing bracket.",
    topic: "stack",
    subTopic: "balanced-parentheses",
    difficulty: "easy",
    interviewLevel: "junior",
    concepts: [
      "stack",
      "strings",
      "hash-map",
    ],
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
        "static boolean isValid(String s) {\n    return false;\n}",
      cpp:
        "bool isValid(string s) {\n    return false;\n}",
    },
    examples: [
      {
        input: "()[]{}",
        output: "true",
        explanation:
          "Every opening bracket has a matching closing bracket.",
      },
    ],
    constraints: [
      "1 <= s.length <= 100000",
    ],
    testCases: [
      {
        input: "()[]{}",
        expectedOutput: "true",
        isHidden: false,
      },
      {
        input: "(]",
        expectedOutput: "false",
        isHidden: true,
      },
      {
        input: "([{}])",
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
      "Given a sorted array and a target, return the index of the target or -1 if it does not exist.",
    topic: "searching",
    subTopic: "binary-search",
    difficulty: "medium",
    interviewLevel: "junior",
    concepts: [
      "arrays",
      "binary-search",
      "divide-and-conquer",
    ],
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
        "static int binarySearch(int[] nums, int target) {\n    return -1;\n}",
      cpp:
        "int binarySearch(vector<int> nums, int target) {\n    return -1;\n}",
    },
    examples: [
      {
        input: "[1,3,5,7,9],7",
        output: "3",
        explanation:
          "7 is located at index 3.",
      },
    ],
    constraints: [
      "1 <= nums.length <= 100000",
      "nums is sorted in ascending order.",
    ],
    testCases: [
      {
        input: "[1,3,5,7,9],7",
        expectedOutput: "3",
        isHidden: false,
      },
      {
        input: "[1,3,5,7,9],2",
        expectedOutput: "-1",
        isHidden: true,
      },
      {
        input: "[1],1",
        expectedOutput: "0",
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
      "Find the contiguous subarray with the largest sum and return its sum.",
    topic: "arrays",
    subTopic: "kadane-algorithm",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: [
      "arrays",
      "dynamic-programming",
      "kadane-algorithm",
    ],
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
        "function maxSubarray(nums) {\n}",
      java:
        "static int maxSubarray(int[] nums) {\n    return 0;\n}",
      cpp:
        "int maxSubarray(vector<int> nums) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "[-2,1,-3,4,-1,2,1,-5,4]",
        output: "6",
        explanation:
          "The maximum-sum subarray is [4,-1,2,1].",
      },
    ],
    constraints: [
      "1 <= nums.length <= 100000",
      "-10000 <= nums[i] <= 10000",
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
    title: "Climbing Stairs",
    description:
      "You can climb either one or two steps at a time. Return the number of distinct ways to reach step n.",
    topic: "dynamic-programming",
    subTopic: "one-dimensional-dp",
    difficulty: "easy",
    interviewLevel: "junior",
    concepts: [
      "dynamic-programming",
      "recursion",
      "fibonacci",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def climb_stairs(n):\n    pass",
      javascript:
        "function climbStairs(n) {\n}",
      java:
        "static int climbStairs(int n) {\n    return 0;\n}",
      cpp:
        "int climbStairs(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "5",
        output: "8",
        explanation:
          "There are 8 ways to reach the fifth step.",
      },
    ],
    constraints: [
      "1 <= n <= 45",
    ],
    testCases: [
      {
        input: "5",
        expectedOutput: "8",
        isHidden: false,
      },
      {
        input: "2",
        expectedOutput: "2",
        isHidden: true,
      },
      {
        input: "10",
        expectedOutput: "89",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Longest Common Subsequence",
    description:
      "Given two strings, return the length of their longest common subsequence.",
    topic: "dynamic-programming",
    subTopic: "two-dimensional-dp",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: [
      "dynamic-programming",
      "strings",
      "subsequence",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def lcs(a, b):\n    pass",
      javascript:
        "function lcs(a, b) {\n}",
      java:
        "static int lcs(String a, String b) {\n    return 0;\n}",
      cpp:
        "int lcs(string a, string b) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "abcde,ace",
        output: "3",
        explanation:
          "The LCS is ace.",
      },
    ],
    constraints: [
      "1 <= a.length, b.length <= 1000",
    ],
    testCases: [
      {
        input: "abcde,ace",
        expectedOutput: "3",
        isHidden: false,
      },
      {
        input: "abc,abc",
        expectedOutput: "3",
        isHidden: true,
      },
      {
        input: "abc,def",
        expectedOutput: "0",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 512,
    isActive: true,
  },

  {
    title: "Number of Islands",
    description:
      "Given a grid containing land and water, count the number of connected islands.",
    topic: "graphs",
    subTopic: "grid-traversal",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: [
      "graphs",
      "bfs",
      "dfs",
      "matrix",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def num_islands(grid):\n    pass",
      javascript:
        "function numIslands(grid) {\n}",
      java:
        "static int numIslands(char[][] grid) {\n    return 0;\n}",
      cpp:
        "int numIslands(vector<vector<char>> grid) {\n    return 0;\n}",
    },
    examples: [
      {
        input:
          "[[1,1,0],[1,0,0],[0,0,1]]",
        output: "2",
        explanation:
          "There are two connected land regions.",
      },
    ],
    constraints: [
      "1 <= rows, cols <= 300",
    ],
    testCases: [
      {
        input:
          "[[1,1,0],[1,0,0],[0,0,1]]",
        expectedOutput: "2",
        isHidden: false,
      },
      {
        input:
          "[[1,1],[1,1]]",
        expectedOutput: "1",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 512,
    isActive: true,
  },

  {
    title: "Merge Intervals",
    description:
      "Given a collection of intervals, merge all overlapping intervals.",
    topic: "arrays",
    subTopic: "intervals",
    difficulty: "medium",
    interviewLevel: "mid",
    concepts: [
      "arrays",
      "sorting",
      "intervals",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def merge_intervals(intervals):\n    pass",
      javascript:
        "function mergeIntervals(intervals) {\n}",
      java:
        "static int[][] mergeIntervals(int[][] intervals) {\n    return new int[][]{};\n}",
      cpp:
        "vector<vector<int>> mergeIntervals(vector<vector<int>> intervals) {\n    return {};\n}",
    },
    examples: [
      {
        input:
          "[[1,3],[2,6],[8,10],[9,12]]",
        output:
          "[[1,6],[8,12]]",
        explanation:
          "Overlapping intervals are combined.",
      },
    ],
    constraints: [
      "1 <= intervals.length <= 10000",
    ],
    testCases: [
      {
        input:
          "[[1,3],[2,6],[8,10],[9,12]]",
        expectedOutput:
          "[[1,6],[8,12]]",
        isHidden: false,
      },
      {
        input:
          "[[1,4],[4,5]]",
        expectedOutput:
          "[[1,5]]",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 256,
    isActive: true,
  },

  {
    title: "Longest Increasing Subsequence",
    description:
      "Given an integer array, return the length of the longest strictly increasing subsequence.",
    topic: "dynamic-programming",
    subTopic: "lis",
    difficulty: "hard",
    interviewLevel: "senior",
    concepts: [
      "dynamic-programming",
      "binary-search",
      "subsequence",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def length_of_lis(nums):\n    pass",
      javascript:
        "function lengthOfLIS(nums) {\n}",
      java:
        "static int lengthOfLIS(int[] nums) {\n    return 0;\n}",
      cpp:
        "int lengthOfLIS(vector<int> nums) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "[10,9,2,5,3,7,101,18]",
        output: "4",
        explanation:
          "One longest increasing subsequence is [2,3,7,101].",
      },
    ],
    constraints: [
      "1 <= nums.length <= 2500",
    ],
    testCases: [
      {
        input: "[10,9,2,5,3,7,101,18]",
        expectedOutput: "4",
        isHidden: false,
      },
      {
        input: "[0,1,0,3,2,3]",
        expectedOutput: "4",
        isHidden: true,
      },
      {
        input: "[7,7,7,7]",
        expectedOutput: "1",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 5,
    memoryLimitMb: 512,
    isActive: true,
  },

  {
    title: "N Queens",
    description:
      "Place n queens on an n by n chessboard so that no two queens attack each other. Return the number of valid arrangements.",
    topic: "backtracking",
    subTopic: "n-queens",
    difficulty: "hard",
    interviewLevel: "advanced",
    concepts: [
      "backtracking",
      "recursion",
      "constraint-solving",
    ],
    supportedLanguages: [
      "python",
      "javascript",
      "java",
      "cpp",
    ],
    starterCode: {
      python:
        "def solve_n_queens(n):\n    pass",
      javascript:
        "function solveNQueens(n) {\n}",
      java:
        "static int solveNQueens(int n) {\n    return 0;\n}",
      cpp:
        "int solveNQueens(int n) {\n    return 0;\n}",
    },
    examples: [
      {
        input: "4",
        output: "2",
        explanation:
          "There are two valid arrangements for four queens.",
      },
    ],
    constraints: [
      "1 <= n <= 12",
    ],
    testCases: [
      {
        input: "4",
        expectedOutput: "2",
        isHidden: false,
      },
      {
        input: "1",
        expectedOutput: "1",
        isHidden: true,
      },
      {
        input: "5",
        expectedOutput: "10",
        isHidden: true,
      },
    ],
    timeLimitSeconds: 10,
    memoryLimitMb: 512,
    isActive: true,
  },
  ...expandedCodingProblems,
];

async function seedCodingProblems() {
  let inserted = 0;
  let updated = 0;

  for (const problem of codingProblems) {
    const existing =
      await CodingProblem.findOne({
        title: problem.title,
      });

    if (existing) {
      await CodingProblem.updateOne(
        { _id: existing._id },
        { $set: problem }
      );

      updated += 1;
    } else {
      await CodingProblem.create(problem);
      inserted += 1;
    }
  }

  console.log(
    `Coding problems seeded. Inserted: ${inserted}, Updated: ${updated}`
  );

  return {
    inserted,
    updated,
    total: codingProblems.length,
  };
}

module.exports = {
  codingProblems,
  seedCodingProblems,
};