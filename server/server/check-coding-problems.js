"use strict";

require("dotenv").config();

const connectDB = require("./config/db");
const CodingProblem = require("./models/CodingProblem");

async function main() {
  await connectDB();

  const problems =
    await CodingProblem.find({
      isActive: true,
    })
      .select(
        "_id title topic subTopic interviewLevel difficulty concepts"
      )
      .sort({
        topic: 1,
        difficulty: 1,
        title: 1,
      })
      .lean();

  console.table(
    problems.map((problem) => ({
      title: problem.title,
      topic: problem.topic,
      subTopic: problem.subTopic,
      level: problem.interviewLevel,
      difficulty: problem.difficulty,
      concepts: Array.isArray(problem.concepts)
        ? problem.concepts.join(", ")
        : "",
    }))
  );

  const missingLevel =
    problems.filter(
      (problem) =>
        !problem.interviewLevel
    );

  console.log(
    "\nProblems missing interviewLevel:",
    missingLevel.length
  );

  missingLevel.forEach((problem) => {
    console.log(
      `- ${problem.title} | topic=${problem.topic} | difficulty=${problem.difficulty}`
    );
  });

  process.exit(0);
}

main().catch((error) => {
  console.error(
    "CODING PROBLEM CHECK ERROR:",
    error
  );
  process.exit(1);
});
