"use strict";

require("dotenv").config();

const connectDB = require("../config/db");
const CodingProblem = require("../models/CodingProblem");

async function main() {
  await connectDB();

  const updates = [
    {
      title: "Find Maximum Element",
      interviewLevel: "beginner",
      subTopic: "array-traversal",
      concepts: ["arrays", "loops", "comparison"],
    },
    {
      title: "Reverse String",
      interviewLevel: "beginner",
      subTopic: "string-manipulation",
      concepts: ["strings", "loops", "two-pointers"],
    },
    {
      title: "Merge Sorted Arrays",
      interviewLevel: "junior",
      subTopic: "two-pointers",
      concepts: ["arrays", "sorting", "two-pointers"],
    },
    {
      title: "Best Time to Buy and Sell Stock",
      interviewLevel: "junior",
      subTopic: "array-optimization",
      concepts: ["arrays", "greedy", "min-max"],
    },
    {
      title: "Longest Substring Without Repeating Characters",
      interviewLevel: "mid",
      subTopic: "sliding-window",
      concepts: ["strings", "hash-map", "sliding-window", "two-pointers"],
    },
  ];

  let updated = 0;

  for (const item of updates) {
    const result =
      await CodingProblem.updateOne(
        { title: item.title },
        {
          $set: {
            interviewLevel:
              item.interviewLevel,
            subTopic:
              item.subTopic,
            concepts:
              item.concepts,
          },
        }
      );

    if (result.modifiedCount > 0) {
      updated++;
      console.log(
        `Updated: ${item.title} -> ${item.interviewLevel}`
      );
    } else {
      console.log(
        `Skipped: ${item.title}`
      );
    }
  }

  console.log(
    `\nMigration complete. Updated: ${updated}`
  );

  process.exit(0);
}

main().catch((error) => {
  console.error(
    "CODING PROBLEM MIGRATION ERROR:",
    error
  );
  process.exit(1);
});
