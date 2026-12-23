"use strict";

require("dotenv").config();

const connectDB = require("./config/db");

const {
  codingProblemSelectionService,
} = require("./services/coding/codingProblemSelection.service");

async function main() {
  await connectDB();

  console.log("\n=== RANDOM PROBLEM ===");

  const randomProblem =
    await codingProblemSelectionService.getRandomProblem({
      language: "javascript",
    });

  console.log({
    title: randomProblem?.title,
    topic: randomProblem?.topic,
    level: randomProblem?.interviewLevel,
    difficulty: randomProblem?.difficulty,
  });

  console.log("\n=== BEGINNER ===");

  const beginner =
    await codingProblemSelectionService.getRandomProblems({
      level: "beginner",
      language: "javascript",
      count: 3,
    });

  console.table(
    beginner.map((problem) => ({
      title: problem.title,
      topic: problem.topic,
      level: problem.interviewLevel,
      difficulty: problem.difficulty,
    }))
  );

  console.log("\n=== ARRAY PROBLEMS ===");

  const arrays =
    await codingProblemSelectionService.getRandomProblems({
      topic: "arrays",
      language: "javascript",
      count: 5,
    });

  console.table(
    arrays.map((problem) => ({
      title: problem.title,
      topic: problem.topic,
      level: problem.interviewLevel,
      difficulty: problem.difficulty,
    }))
  );

  console.log("\n=== JUNIOR INTERVIEW ===");

  const interview =
    await codingProblemSelectionService.getInterviewProblems({
      level: "junior",
      language: "javascript",
      count: 5,
    });

  console.table(
    interview.map((problem) => ({
      title: problem.title,
      topic: problem.topic,
      level: problem.interviewLevel,
      difficulty: problem.difficulty,
    }))
  );

  console.log("\n=== STATS ===");

  const stats =
    await codingProblemSelectionService.getProblemStats();

  console.table(
    stats.map((item) => ({
      level: item._id.level,
      difficulty: item._id.difficulty,
      topic: item._id.topic,
      count: item.count,
    }))
  );

  process.exit(0);
}

main().catch((error) => {
  console.error(
    "CODING SELECTION TEST ERROR:",
    error
  );

  process.exit(1);
});