require("dotenv").config();

const connectDB = require("./config/db");

async function main() {
  await connectDB();

  const {
    codingProblemService,
  } = require("./services/coding/codingProblem.service");

  const {
    codingSubmissionService,
  } = require("./services/coding/codingSubmission.service");

  const {
    codeExecutionService,
  } = require("./services/coding/codeExecution.service");

  const USER_ID =
    "6a181b040c78b7984aedf11a";

  const problems =
    await codingProblemService.getProblems({
      topic: "Arrays",
      difficulty: "easy",
      language: "javascript",
    });

  const problem =
    problems.find(
      (p) => p.title === "Two Sum"
    );

  if (!problem) {
    throw new Error(
      "Two Sum problem not found."
    );
  }

  const sourceCode = `
const fs = require("fs");

const input =
  fs.readFileSync(0, "utf8").trim();

const match =
  input.match(/^\\[(.*)\\],\\s*(-?\\d+)$/);

if (!match) {
  process.exit(1);
}

const nums =
  match[1].split(",").map(Number);

const target =
  Number(match[2]);

const map = new Map();

for (
  let i = 0;
  i < nums.length;
  i++
) {
  const complement =
    target - nums[i];

  if (map.has(complement)) {
    console.log(
      JSON.stringify([
        map.get(complement),
        i,
      ])
    );

    process.exit(0);
  }

  map.set(nums[i], i);
}

console.log("[]");
`;

  const submission =
    await codingSubmissionService.createSubmission({
      userId: USER_ID,
      problemId: problem.problemId,
      language: "javascript",
      sourceCode,
    });

  console.log(
    "CREATED SUBMISSION:",
    submission.submissionId
  );

  const result =
    await codeExecutionService.execute({
      userId: USER_ID,
      submissionId:
        submission.submissionId,
    });

  console.log(
    JSON.stringify(result, null, 2)
  );
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(
      "CODING E2E TEST ERROR:",
      error
    );

    process.exit(1);
  });
