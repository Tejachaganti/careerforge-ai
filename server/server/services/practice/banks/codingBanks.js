"use strict";

/**
 * Curated Question Banks for Coding / Data Structures & Algorithms.
 */

const CODING_BANKS = {
  // ==========================================
  // ARRAYS & TWO POINTERS (10 questions)
  // ==========================================
  arrays: [
    {
      questionId: "prac_code_arr_1",
      question: "What is the time complexity of searching for an element in an unsorted array of size n versus a sorted array using binary search?",
      options: ["O(n) for unsorted, O(log n) for sorted", "O(log n) for unsorted, O(1) for sorted", "O(1) for both", "O(n log n) for both"],
      correctAnswer: "O(n) for unsorted, O(log n) for sorted",
      explanation: "Searching an unsorted array requires scanning up to n elements sequentially (linear search O(n)), while a sorted array allows halving the search space each step via binary search O(log n).",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_arr_2",
      question: "What is Kadane's Algorithm used for?",
      options: [
        "Finding the contiguous subarray within a one-dimensional array of numbers that has the largest sum in O(n) time",
        "Finding the median of two sorted arrays in O(log(m+n))",
        "Sorting an array with three distinct keys in O(n) space",
        "Detecting a cycle in a singly linked list"
      ],
      correctAnswer: "Finding the contiguous subarray within a one-dimensional array of numbers that has the largest sum in O(n) time",
      explanation: "Kadane's algorithm solves the Maximum Subarray Problem in linear O(n) time and O(1) space by maintaining max_ending_here and max_so_far.",
      difficulty: "medium",
      category: "coding",
    },
    {
      questionId: "prac_code_arr_3",
      question: "In the Two Sum problem, what data structure enables finding whether a complement exists in O(1) lookup time?",
      options: ["Hash Map", "Binary Search Tree", "Linked List", "Priority Queue"],
      correctAnswer: "Hash Map",
      explanation: "A Hash Map stores traversed values as keys and their indices as values, allowing O(1) average-time lookups to check if (target - current_value) exists.",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_arr_4",
      question: "When applying the Two Pointers technique on a sorted array to find pairs summing to a target, when should the left pointer be incremented?",
      options: [
        "When current_sum is strictly less than target",
        "When current_sum is strictly greater than target",
        "When current_sum is equal to target",
        "On every iteration regardless of sum"
      ],
      correctAnswer: "When current_sum is strictly less than target",
      explanation: "Because the array is sorted, incrementing the left pointer increases the candidate sum towards the target when current_sum < target.",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_arr_5",
      question: "What is the Dutch National Flag algorithm designed to do in O(n) time and O(1) auxiliary space?",
      options: [
        "Sort an array consisting of three distinct keys (e.g., 0s, 1s, and 2s) in a single pass using three pointers",
        "Rotate an array to the right by k steps",
        "Reverse an array in-place",
        "Calculate the prefix sum array"
      ],
      correctAnswer: "Sort an array consisting of three distinct keys (e.g., 0s, 1s, and 2s) in a single pass using three pointers",
      explanation: "Dijkstra's Dutch National Flag algorithm maintains low, mid, and high pointers, sorting 0, 1, and 2 in place in O(n) time without extra memory.",
      difficulty: "medium",
      category: "coding",
    },
  ],

  // ==========================================
  // STRINGS & HASH MAPS
  // ==========================================
  strings: [
    {
      questionId: "prac_code_str_1",
      question: "How can you determine if two strings are valid anagrams of each other in O(n) time?",
      options: [
        "Count character frequencies using a fixed-size array or hash map and verify both maps match exactly",
        "Sort both strings using quicksort and compare memory pointers",
        "Compare their string lengths only",
        "Check if their first and last characters are equal"
      ],
      correctAnswer: "Count character frequencies using a fixed-size array or hash map and verify both maps match exactly",
      explanation: "Counting character frequencies in a 26-element array or hash map takes O(n) time and O(1) space, avoiding the O(n log n) sorting cost.",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_str_2",
      question: "What is the primary advantage of the Sliding Window technique for string substring problems (e.g., Longest Substring Without Repeating Characters)?",
      options: [
        "Reduces time complexity from O(n^2) brute force to linear O(n) by expanding and contracting window boundaries dynamically",
        "Sorts the characters in alphabetical order",
        "Eliminates the need for memory allocation",
        "Allows strings to be modified in-place"
      ],
      correctAnswer: "Reduces time complexity from O(n^2) brute force to linear O(n) by expanding and contracting window boundaries dynamically",
      explanation: "The sliding window technique avoids re-evaluating overlapping substrings by sliding left and right pointers, traversing each character at most twice for O(n) total time.",
      difficulty: "medium",
      category: "coding",
    },
  ],

  // ==========================================
  // LINKED LISTS, STACKS & QUEUES
  // ==========================================
  "linked lists": [
    {
      questionId: "prac_code_ll_1",
      question: "What algorithm detects the presence of a cycle in a singly linked list in O(n) time and O(1) space?",
      options: [
        "Floyd's Tortoise and Hare Cycle-Finding Algorithm (slow and fast pointers)",
        "Depth-First Search using a visited Hash Set",
        "Binary search over node memory addresses",
        "Dijkstra's Shortest Path algorithm"
      ],
      correctAnswer: "Floyd's Tortoise and Hare Cycle-Finding Algorithm (slow and fast pointers)",
      explanation: "Floyd's cycle detection moves a slow pointer 1 step and a fast pointer 2 steps; if a cycle exists, they must eventually meet at the same node.",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_ll_2",
      question: "How do you reverse a singly linked list in-place in O(n) time and O(1) auxiliary space?",
      options: [
        "Maintain three pointers (prev, curr, next) and reverse each node's next pointer iteratively",
        "Push all node values into an array and rebuild the list",
        "Swap values between head and tail recursively",
        "Use a min-heap priority queue"
      ],
      correctAnswer: "Maintain three pointers (prev, curr, next) and reverse each node's next pointer iteratively",
      explanation: "Iteratively updating curr.next = prev while advancing prev and curr allows in-place reversal in a single traversal without allocating memory.",
      difficulty: "medium",
      category: "coding",
    },
  ],

  stacks: [
    {
      questionId: "prac_code_stk_1",
      question: "What data structure is optimal for verifying whether an expression has properly balanced parentheses/brackets?",
      options: ["Stack (LIFO)", "Queue (FIFO)", "Binary Tree", "Hash Map"],
      correctAnswer: "Stack (LIFO)",
      explanation: "A stack (Last-In, First-Out) pushes opening brackets and pops the matching closing bracket, ensuring the most recently opened bracket is closed first.",
      difficulty: "easy",
      category: "coding",
    },
    {
      questionId: "prac_code_stk_2",
      question: "What is a Monotonic Stack used for in algorithm design?",
      options: [
        "Finding the Next Greater Element or Next Smaller Element for array items in linear O(n) time",
        "Balancing binary search trees",
        "Sorting strings lexicographically",
        "Detecting bipartite graphs"
      ],
      correctAnswer: "Finding the Next Greater Element or Next Smaller Element for array items in linear O(n) time",
      explanation: "A monotonic stack maintains elements in strictly increasing or decreasing order, resolving next-greater/smaller element queries in O(n) total time.",
      difficulty: "hard",
      category: "coding",
    },
  ],
};

module.exports = {
  CODING_BANKS,
};
