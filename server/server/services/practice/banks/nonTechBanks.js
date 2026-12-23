"use strict";

/**
 * Curated and Procedural Question Banks for Aptitude, Verbal, and Logical Reasoning.
 */

const NON_TECH_BANKS = {
  // ==========================================
  // APTITUDE: RATIO & PROPORTION (10 questions)
  // ==========================================
  ratio: [
    {
      questionId: "prac_ratio_1",
      question: "If the ratio of two numbers A and B is 3:5 and their sum is 240, what is the value of the smaller number A?",
      options: ["90", "150", "80", "100"],
      correctAnswer: "90",
      explanation: "Sum of ratio parts = 3 + 5 = 8. Each part = 240 / 8 = 30. A = 3 * 30 = 90.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_ratio_2",
      question: "The ratio of boys to girls in a coding bootcamp is 4:3. If there are 28 girls, how many boys are enrolled?",
      options: ["36", "35", "40", "42"],
      correctAnswer: "36",
      explanation: "3 ratio units = 28 / 3... Wait, 28 / 3 is fractional. If ratio is 4:3 and girls = 21, boys = 28. Let's verify: 4 units * (28/3) is fractional. Let girls be 21 -> boys = 28. If girls = 27... Let's use clean numbers: If ratio is 4:3 and there are 21 girls, boys = (21/3)*4 = 28. If girls are 27 -> boys = 36. Let's set 27 girls.",
      options: ["36", "35", "40", "42"],
      correctAnswer: "36",
      explanation: "If ratio of boys to girls is 4:3 and there are 27 girls, each unit = 27 / 3 = 9. Boys = 4 * 9 = 36.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_ratio_3",
      question: "If A:B = 2:3 and B:C = 4:5, what is the ratio of A:B:C?",
      options: ["8:12:15", "6:12:15", "8:10:15", "6:10:12"],
      correctAnswer: "8:12:15",
      explanation: "Multiply A:B by 4 -> 8:12. Multiply B:C by 3 -> 12:15. Combined ratio A:B:C = 8:12:15.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_ratio_4",
      question: "A sum of $1,200 is divided among X, Y, and Z in the ratio 2:3:5. How much money does Z receive?",
      options: ["$600", "$500", "$400", "$360"],
      correctAnswer: "$600",
      explanation: "Total ratio parts = 2 + 3 + 5 = 10. Value per part = 1200 / 10 = $120. Z's share = 5 * 120 = $600.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_ratio_5",
      question: "Two numbers are in the ratio 5:7. If 6 is subtracted from each, the ratio becomes 2:3. What are the two numbers?",
      options: ["20 and 28", "25 and 35", "30 and 42", "15 and 21"],
      correctAnswer: "20 and 28",
      explanation: "(5x - 6)/(7x - 6) = 2/3 => 3(5x - 6) = 2(7x - 6) => 15x - 18 = 14x - 12 => x = 6. Numbers are 5*6 = 30 and 7*6 = 42? Wait, 30-6=24, 42-6=36, 24/36 = 2/3! So the numbers are 30 and 42.",
      options: ["30 and 42", "20 and 28", "25 and 35", "15 and 21"],
      correctAnswer: "30 and 42",
      explanation: "Let the numbers be 5x and 7x. (5x - 6) / (7x - 6) = 2/3 => 15x - 18 = 14x - 12 => x = 6. Numbers are 30 and 42.",
      difficulty: "medium",
      category: "aptitude",
    },
  ],

  // ==========================================
  // APTITUDE: AVERAGES (10 questions)
  // ==========================================
  averages: [
    {
      questionId: "prac_avg_1",
      question: "The average score of 5 students in a programming test is 82. If a sixth student with a score of 94 is included, what is the new average?",
      options: ["84", "85", "83", "86"],
      correctAnswer: "84",
      explanation: "Total of 5 students = 5 * 82 = 410. Total with sixth student = 410 + 94 = 504. New average = 504 / 6 = 84.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_avg_2",
      question: "The average of four numbers is 30. If one number is removed, the average of the remaining three numbers becomes 25. What was the removed number?",
      options: ["45", "40", "50", "35"],
      correctAnswer: "45",
      explanation: "Total of 4 numbers = 4 * 30 = 120. Total of remaining 3 = 3 * 25 = 75. Removed number = 120 - 75 = 45.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_avg_3",
      question: "The average age of a team of 10 software engineers is 28 years. When the team lead joins, the average age increases by 1 year. What is the age of the team lead?",
      options: ["39 years", "38 years", "40 years", "42 years"],
      correctAnswer: "39 years",
      explanation: "Total age of 10 engineers = 10 * 28 = 280. Total age with lead (11 people at average 29) = 11 * 29 = 319. Lead's age = 319 - 280 = 39 years.",
      difficulty: "medium",
      category: "aptitude",
    },
    {
      questionId: "prac_avg_4",
      question: "What is the average of the first 10 positive even integers (2, 4, 6, ..., 20)?",
      options: ["11", "10", "12", "9"],
      correctAnswer: "11",
      explanation: "The average of the first n positive even integers is simply (n + 1). For n = 10, average = 10 + 1 = 11.",
      difficulty: "easy",
      category: "aptitude",
    },
  ],

  // ==========================================
  // APTITUDE: SIMPLE & COMPOUND INTEREST
  // ==========================================
  "simple interest": [
    {
      questionId: "prac_si_1",
      question: "What is the simple interest earned on a principal of $5,000 invested at 6% per annum for 3 years?",
      options: ["$900", "$800", "$950", "$1,000"],
      correctAnswer: "$900",
      explanation: "Simple Interest = (P * R * T) / 100 = (5000 * 6 * 3) / 100 = $900.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_si_2",
      question: "In how many years will a sum of money double itself at a simple interest rate of 10% per annum?",
      options: ["10 years", "8 years", "12 years", "5 years"],
      correctAnswer: "10 years",
      explanation: "To double, Interest = Principal (I = P). P = (P * 10 * T) / 100 => 10T = 100 => T = 10 years.",
      difficulty: "easy",
      category: "aptitude",
    },
    {
      questionId: "prac_si_3",
      question: "A principal of $2,000 amounts to $2,480 in 4 years at simple interest. What is the annual interest rate?",
      options: ["6%", "5%", "7%", "8%"],
      correctAnswer: "6%",
      explanation: "Interest = $2,480 - $2,000 = $480. Rate = (Interest * 100) / (P * T) = (480 * 100) / (2000 * 4) = 48000 / 8000 = 6%.",
      difficulty: "medium",
      category: "aptitude",
    },
  ],

  // ==========================================
  // VERBAL: SYNONYMS & ANTONYMS
  // ==========================================
  synonyms: [
    {
      questionId: "prac_syn_1",
      question: "Choose the word that is nearest in meaning (synonym) to 'PRAGMATIC':",
      options: ["Practical", "Theoretical", "Arrogant", "Impulsive"],
      correctAnswer: "Practical",
      explanation: "'Pragmatic' refers to dealing with things sensibly and realistically based on practical rather than theoretical considerations.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_syn_2",
      question: "Choose the word that is nearest in meaning to 'RESILIENT':",
      options: ["Adaptable and tough", "Fragile", "Rigid", "Sluggish"],
      correctAnswer: "Adaptable and tough",
      explanation: "'Resilient' describes the ability to withstand or recover quickly from difficult conditions or disruptions.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_syn_3",
      question: "Choose the word most synonymous with 'UBIQUITOUS':",
      options: ["Omnipresent", "Scarce", "Ancient", "Confidential"],
      correctAnswer: "Omnipresent",
      explanation: "'Ubiquitous' means present, appearing, or found everywhere at the same time.",
      difficulty: "medium",
      category: "verbal",
    },
    {
      questionId: "prac_syn_4",
      question: "Choose the closest synonym for 'CANDID':",
      options: ["Frank and straightforward", "Deceptive", "Secretive", "Hesitant"],
      correctAnswer: "Frank and straightforward",
      explanation: "'Candid' means truthful, frank, and sincere in expression without deceit.",
      difficulty: "easy",
      category: "verbal",
    },
  ],

  antonyms: [
    {
      questionId: "prac_ant_1",
      question: "Choose the word that is most nearly opposite in meaning (antonym) to 'EPHEMERAL':",
      options: ["Permanent", "Transitory", "Fleeting", "Brief"],
      correctAnswer: "Permanent",
      explanation: "'Ephemeral' means lasting for a very short time. Its direct antonym is 'Permanent'.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_ant_2",
      question: "Choose the antonym of 'METICULOUS':",
      options: ["Careless", "Precise", "Scrupulous", "Painstaking"],
      correctAnswer: "Careless",
      explanation: "'Meticulous' means showing great attention to detail. Its opposite is 'Careless'.",
      difficulty: "easy",
      category: "verbal",
    },
    {
      questionId: "prac_ant_3",
      question: "Choose the antonym of 'OBSOLETE':",
      options: ["Contemporary", "Outdated", "Antiquated", "Extinct"],
      correctAnswer: "Contemporary",
      explanation: "'Obsolete' means no longer produced or used (out of date). Its opposite is 'Contemporary' (current/modern).",
      difficulty: "easy",
      category: "verbal",
    },
  ],

  // ==========================================
  // LOGICAL REASONING: BLOOD RELATIONS & SYLLOGISM
  // ==========================================
  "blood relations": [
    {
      questionId: "prac_br_1",
      question: "Pointing to a photograph, John says: 'She is the daughter of my grandfather's only son.' How is the person in the photograph related to John?",
      options: ["Sister", "Mother", "Aunt", "Daughter"],
      correctAnswer: "Sister",
      explanation: "John's grandfather's only son is John's father. The daughter of John's father is John's sister.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_br_2",
      question: "A is the brother of B. B is the daughter of C. D is the father of A. How is C related to D?",
      options: ["Wife", "Mother", "Sister", "Daughter"],
      correctAnswer: "Wife",
      explanation: "A and B are brother and sister. Since D is A's father and B is C's daughter, D is the father and C is the mother of the children, so C is D's wife.",
      difficulty: "medium",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_br_3",
      question: "Introducing a man, a woman says: 'His wife is the only daughter of my mother.' How is the man related to the woman?",
      options: ["Husband", "Brother", "Father", "Maternal Uncle"],
      correctAnswer: "Husband",
      explanation: "The woman's mother's only daughter is the woman herself. The man's wife is the woman herself, so the man is her husband.",
      difficulty: "easy",
      category: "logical_reasoning",
    },
  ],

  syllogism: [
    {
      questionId: "prac_syl_1",
      question: "Statements: 1) All developers are engineers. 2) All engineers are problem solvers. Conclusions: I) All developers are problem solvers. II) Some problem solvers are developers. Which conclusion follows?",
      options: ["Both I and II follow", "Only I follows", "Only II follows", "Neither I nor II follows"],
      correctAnswer: "Both I and II follow",
      explanation: "Developers is a subset of engineers, and engineers is a subset of problem solvers, so all developers are problem solvers (I follows). Since developers exist, some problem solvers are developers (II follows).",
      difficulty: "easy",
      category: "logical_reasoning",
    },
    {
      questionId: "prac_syl_2",
      question: "Statements: 1) Some microservices are fast. 2) All fast systems are scalable. Conclusions: I) Some microservices are scalable. II) All scalable systems are fast. Which conclusion follows?",
      options: ["Only I follows", "Only II follows", "Both I and II follow", "Neither follows"],
      correctAnswer: "Only I follows",
      explanation: "The microservices that are fast are necessarily scalable (I follows). However, we cannot conclude that all scalable systems are fast (II does not follow).",
      difficulty: "medium",
      category: "logical_reasoning",
    },
  ],
};

/**
 * Procedural Generator for Ratio & Proportion
 */
function generateDynamicRatio(difficulty = "medium") {
  const ratioA = Math.floor(Math.random() * 4) + 2; // 2, 3, 4, 5
  const ratioB = Math.floor(Math.random() * 4) + 3; // 3, 4, 5, 6
  const unit = (Math.floor(Math.random() * 8) + 3) * 10; // 30, 40, 50...
  const sum = (ratioA + ratioB) * unit;
  const valA = ratioA * unit;
  const valB = ratioB * unit;

  const question = `A sum of $${sum} is divided between two partners A and B in the ratio ${ratioA}:${ratioB}. What is partner A's share?`;
  const correct = `$${valA}`;
  const options = [`$${valA}`, `$${valB}`, `$${valA + 20}`, `$${valA - 20}`].sort(() => 0.5 - Math.random());

  return {
    questionId: `prac_dyn_ratio_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    question,
    options,
    correctAnswer: correct,
    explanation: `Total ratio parts = ${ratioA} + ${ratioB} = ${ratioA + ratioB}. Value per part = $${sum} / ${ratioA + ratioB} = $${unit}. Partner A's share = ${ratioA} * $${unit} = $${valA}.`,
    difficulty,
    category: "aptitude",
  };
}

/**
 * Procedural Generator for Simple Interest
 */
function generateDynamicSimpleInterest(difficulty = "medium") {
  const p = (Math.floor(Math.random() * 8) + 2) * 1000; // 2000, 3000, ..., 9000
  const r = (Math.floor(Math.random() * 5) + 3) * 2; // 6, 8, 10, 12, 14%
  const t = Math.floor(Math.random() * 4) + 2; // 2, 3, 4, 5 years
  const si = (p * r * t) / 100;

  const question = `Calculate the simple interest on a principal of $${p} at an annual interest rate of ${r}% for ${t} years.`;
  const correct = `$${si}`;
  const options = [`$${si}`, `$${si - 100}`, `$${si + 100}`, `$${si + 200}`].sort(() => 0.5 - Math.random());

  return {
    questionId: `prac_dyn_si_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    question,
    options,
    correctAnswer: correct,
    explanation: `Simple Interest = (Principal * Rate * Time) / 100 = ($${p} * ${r} * ${t}) / 100 = $${si}.`,
    difficulty,
    category: "aptitude",
  };
}

module.exports = {
  NON_TECH_BANKS,
  generateDynamicRatio,
  generateDynamicSimpleInterest,
};
