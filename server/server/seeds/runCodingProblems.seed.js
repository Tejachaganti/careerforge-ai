"use strict";

require("dotenv").config();

const connectDB =
  require("../config/db");

const {
  seedCodingProblems,
} = require("./codingProblems.seed");

async function main() {
  await connectDB();

  await seedCodingProblems();

  console.log(
    "CareerForge coding problem bank seeded successfully."
  );

  process.exit(0);
}

main().catch((error) => {
  console.error(
    "CODING PROBLEM SEED ERROR:",
    error
  );

  process.exit(1);
});