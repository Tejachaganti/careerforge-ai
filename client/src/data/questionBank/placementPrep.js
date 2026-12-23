/**
 * Verified Question Bank Data: Placement Preparation
 * Aptitude (Quantitative Ability), Logical Reasoning, Verbal Ability, HR Interview, Technical Interview.
 */

export const placementPrep = [
  {
    id: "aptitude",
    title: "Aptitude (Quantitative Ability)",
    category: "Placement Preparation",
    icon: "FiTrendingUp",
    description: "Time & work, speed & distance, percentages, ratios, profit & loss, and numbers.",
    topics: [
      {
        id: "time-work-speed",
        title: "Time, Work, Speed & Distance",
        description: "Man-days, pipes and cisterns, relative speed, and trains.",
        questions: [
          {
            id: "apt-1",
            type: "mcq",
            question: "A can complete a project in 12 days and B can complete the same project in 24 days. Working together, how many days will they take to finish the project?",
            options: ["6 days", "8 days", "10 days", "18 days"],
            correctAnswer: 1,
            explanation: "A's 1-day work = 1/12. B's 1-day work = 1/24. Combined 1-day work = 1/12 + 1/24 = (2 + 1)/24 = 3/24 = 1/8. Therefore, together they take 8 days to complete the work.",
            difficulty: "Easy",
            topic: "Time, Work, Speed & Distance",
            category: "Placement Preparation",
            roleId: "aptitude",
          },
          {
            id: "apt-2",
            type: "mcq",
            question: "A train 180 meters long is traveling at a speed of 72 km/h. How many seconds will it take to completely pass an electric pole?",
            options: ["7.5 seconds", "9 seconds", "12 seconds", "15 seconds"],
            correctAnswer: 1,
            explanation: "Speed in m/s = 72 * (5/18) = 20 m/s. To cross an electric pole (negligible width), the train must travel its own length: Time = Distance / Speed = 180 / 20 = 9 seconds.",
            difficulty: "Easy",
            topic: "Time, Work, Speed & Distance",
            category: "Placement Preparation",
            roleId: "aptitude",
          },
          {
            id: "apt-3",
            type: "mcq",
            question: "An item purchased for $400 is marked up by 25% and subsequently sold at a 10% discount on the marked price. What is the net profit percentage?",
            options: ["12.5%", "15%", "17.5%", "20%"],
            correctAnswer: 0,
            explanation: "Cost Price = $400. Marked Price = 400 * 1.25 = $500. Selling Price with 10% discount = 500 * 0.90 = $450. Profit = 450 - 400 = $50. Net Profit % = (50 / 400) * 100 = 12.5%.",
            difficulty: "Medium",
            topic: "Time, Work, Speed & Distance",
            category: "Placement Preparation",
            roleId: "aptitude",
          },
          {
            id: "apt-4",
            type: "descriptive",
            question: "Two pipes P and Q can fill a reservoir in 20 minutes and 30 minutes respectively, while an exhaust pipe R can empty it in 15 minutes. If all three pipes are opened simultaneously, in how many minutes will the empty reservoir be filled?",
            modelAnswer: "Net filling rate per minute = (1/20) + (1/30) - (1/15).\nTaking LCM of 20, 30, 15 = 60:\n= (3/60) + (2/60) - (4/60) = (3 + 2 - 4)/60 = 1/60.\nTherefore, the reservoir fills at a rate of 1/60th per minute, taking exactly 60 minutes (1 hour) to fill completely.",
            detailedExplanation: "Pipes filling the tank are treated as positive work rates, whereas drain/leak pipes are treated as negative work rates. The common denominator approach using LCM is the fastest and least error-prone method.",
            keyPoints: [
              "Inlet pipes contribute positive rate: 1/20 and 1/30",
              "Outlet pipe contributes negative rate: -1/15",
              "Net rate = 1/60 per minute -> 60 minutes total"
            ],
            interviewTip: "In quantitative tests, avoid computing decimal divisions; always work with fractions and the LCM of times.",
            difficulty: "Medium",
            topic: "Time, Work, Speed & Distance",
            category: "Placement Preparation",
            roleId: "aptitude",
          }
        ]
      }
    ]
  },

  {
    id: "logical-reasoning",
    title: "Logical Reasoning",
    category: "Placement Preparation",
    icon: "FiCompass",
    description: "Syllogisms, blood relations, series completion, coding-decoding, and seating arrangements.",
    topics: [
      {
        id: "series-syllogisms",
        title: "Series, Syllogisms & Logic Puzzles",
        description: "Number patterns, logical deductions, Venn diagram interpretations, and relations.",
        questions: [
          {
            id: "lr-1",
            type: "mcq",
            question: "Find the next number in the sequence: 2, 6, 12, 20, 30, 42, ?",
            options: ["52", "54", "56", "60"],
            correctAnswer: 2,
            explanation: "The differences between consecutive terms are consecutive even numbers: +4, +6, +8, +10, +12. Therefore, the next difference is +14: 42 + 14 = 56. (Alternatively, terms are n*(n+1): 1*2, 2*3, 3*4, 4*5, 5*6, 6*7, 7*8 = 56).",
            difficulty: "Easy",
            topic: "Series, Syllogisms & Logic Puzzles",
            category: "Placement Preparation",
            roleId: "logical-reasoning",
          },
          {
            id: "lr-2",
            type: "descriptive",
            question: "Pointing to a photograph, a man says, 'She is the daughter of the only child of my grandmother.' How is the woman in the photograph related to the man?",
            modelAnswer: "The woman is the man's sister (or the man himself if female). Breakdown: 'My grandmother's only child' refers to the man's parent (mother or father). The 'daughter of my parent' is the man's sister.",
            detailedExplanation: "In blood relation puzzles, work from the inside out: 1) 'My grandmother's only child' = my father or mother. 2) 'Daughter of my father/mother' = my sister. Thus, the woman is his sister.",
            keyPoints: [
              "Only child of grandmother = Mother or Father",
              "Daughter of one's parent = Sister",
              "Deconstruct relation statements backwards from the possessive pronoun"
            ],
            interviewTip: "Always draw a quick generational tree diagram on scrap paper during placement reasoning tests.",
            difficulty: "Medium",
            topic: "Series, Syllogisms & Logic Puzzles",
            category: "Placement Preparation",
            roleId: "logical-reasoning",
          }
        ]
      }
    ]
  },

  {
    id: "hr-interview",
    title: "HR & Culture Interview",
    category: "Placement Preparation",
    icon: "FiUserCheck",
    description: "Behavioral storytelling, STAR method, conflict resolution, career aspirations, and culture fit.",
    topics: [
      {
        id: "behavioral-star",
        title: "Behavioral & STAR Questions",
        description: "Situation, Task, Action, Result structured responses for behavioral interview evaluations.",
        questions: [
          {
            id: "hr-1",
            type: "descriptive",
            question: "How do you answer: 'Tell me about a time you made a critical mistake in a project and how you handled it' using the STAR method?",
            modelAnswer: "• Situation: During a sprint release, I pushed a database migration to production that lacked an index on a frequently joined table, causing latency to spike by 400% on the customer checkout page.\n• Task: My immediate responsibility was to restore service health, identify root cause, and ensure zero customer transaction drops.\n• Action: I acknowledged the mistake immediately in our incident channel, coordinated with the DevOps lead to rollback the deployment within 8 minutes, added the missing compound index in our staging environment, and created a pre-commit schema lint check.\n• Result: The checkout latency returned to sub-100ms, no customer orders were corrupted, and our post-mortem adopted automated schema indexing verification across the engineering team.",
            detailedExplanation: "A successful behavioral response demonstrates maturity, emotional composure, swift accountability without blaming colleagues or tools, and systemic preventative measures so the mistake can never repeat.",
            keyPoints: [
              "Situation & Task: brief, transparent context without defensiveness",
              "Action: decisive ownership, quick remediation, and clear communication",
              "Result: quantified recovery outcome and lasting process improvement"
            ],
            interviewTip: "Never say 'I have never made a critical mistake'—interviewers ask this to test your self-awareness, integrity, and stress response.",
            difficulty: "Medium",
            topic: "Behavioral & STAR Questions",
            category: "Placement Preparation",
            roleId: "hr-interview",
          },
          {
            id: "hr-2",
            type: "descriptive",
            question: "How should you answer: 'Where do you see yourself in 3 to 5 years?'",
            modelAnswer: "Focus on professional mastery, impact, and expanded scope rather than title chasing:\n'In 3 to 5 years, my goal is to develop deep technical domain expertise in building and scaling distributed software systems. I want to grow into a senior engineer who not only designs resilient architectures independently but also mentors junior developers and bridges technical strategy with product outcomes within your organization.'",
            detailedExplanation: "Interviewers look for realistic ambition, retention likelihood, and alignment with the company's growth trajectory.",
            keyPoints: [
              "Demonstrate commitment to continuous technical growth",
              "Show desire to take on mentoring and architectural leadership",
              "Align personal ambitions with company longevity"
            ],
            difficulty: "Easy",
            topic: "Behavioral & STAR Questions",
            category: "Placement Preparation",
            roleId: "hr-interview",
          }
        ]
      }
    ]
  },
  {
    id: "verbal-ability",
    title: "Verbal Ability",
    category: "Placement Preparation",
    icon: "FiBookOpen",
    description: "Sentence correction, reading comprehension, idioms & phrases, analogies, and verbal grammar.",
    topics: [
      {
        id: "grammar-comprehension",
        title: "Grammar, Vocabulary & Comprehension",
        description: "Subject-verb agreement, modifiers, vocabulary in context, and passage deduction.",
        questions: [
          {
            id: "verb-1",
            type: "mcq",
            question: "Choose the grammatically correct sentence:\n(A) Neither the manager nor the engineers was available.\n(B) Neither the manager nor the engineers were available.\n(C) Neither the engineers nor the manager were available.\n(D) Either the manager or the engineers was present.",
            options: [
              "Sentence A",
              "Sentence B",
              "Sentence C",
              "Sentence D"
            ],
            correctAnswer: 1,
            explanation: "In 'Neither...nor' or 'Either...or' constructions, the verb agrees with the subject closest to it (proximity rule). Since 'engineers' is plural and closest to the verb, 'were available' is correct in Sentence B.",
            difficulty: "Easy",
            topic: "Grammar, Vocabulary & Comprehension",
            category: "Placement Preparation",
            roleId: "verbal-ability"
          },
          {
            id: "verb-2",
            type: "descriptive",
            question: "How do you systematically approach reading comprehension passages under tight placement exam time limits?",
            modelAnswer: "1) Skim question stems first (without reading choices) to identify keywords and question types (factual vs inference vs main idea).\n2) Read the first and last paragraph closely to extract the author's primary thesis and tone.\n3) Skim body paragraphs, noting paragraph topic sentences and keyword locations.\n4) Return to targeted paragraphs to answer specific factual questions, and eliminate extreme answer choices (using words like 'always', 'never', 'only') for inference questions.",
            detailedExplanation: "Pre-reading question stems prevents aimless re-reading and saves 40-50% of time during 60-minute placement tests.",
            keyPoints: [
              "Read question stems first to identify target keywords",
              "First and last sentences of paragraphs yield 70% of thesis context",
              "Eliminate answer choices with absolute qualifiers (always, never)"
            ],
            interviewTip: "In corporate aptitude tests (e.g. TCS NQT, AMCAT, eLitmus), passage answers are strictly contained in text; do not assume outside facts.",
            difficulty: "Medium",
            topic: "Grammar, Vocabulary & Comprehension",
            category: "Placement Preparation",
            roleId: "verbal-ability"
          }
        ]
      }
    ]
  },
  {
    id: "technical-interview",
    title: "Technical Interview Questions",
    category: "Placement Preparation",
    icon: "FiCheckCircle",
    description: "Live coding communication, trade-off analysis, whiteboard problem-solving, and edge case defense.",
    topics: [
      {
        id: "live-interview-strategy",
        title: "Communication & Problem Solving Workflow",
        description: "Clarifying questions, thought narration, brute force to optimal progression, and testing code.",
        questions: [
          {
            id: "tech-int-1",
            type: "mcq",
            question: "When presented with a coding problem in a technical interview, what should you do FIRST before writing any code?",
            options: [
              "Start typing the optimal O(N) solution immediately to save time",
              "Clarify constraints, input types, edge cases (empty inputs, nulls, negatives), and confirm expectations",
              "Ask the interviewer to give you a hint",
              "Write unit test assertions before speaking"
            ],
            correctAnswer: 1,
            explanation: "Top tech companies score heavily on requirement gathering and communication. Immediately coding without clarifying constraints often leads to solving the wrong problem or missing crucial edge cases.",
            difficulty: "Easy",
            topic: "Communication & Problem Solving Workflow",
            category: "Placement Preparation",
            roleId: "technical-interview"
          },
          {
            id: "tech-int-2",
            type: "descriptive",
            question: "What is the recommended 5-step framework for solving whiteboard / live coding problems?",
            modelAnswer: "1. Clarify & Scope: Ask questions regarding inputs, sizes, memory constraints, duplicates, and expected outputs.\n2. Example Walkthrough: Manually trace a non-trivial example and verify edge cases.\n3. Propose & Agree: State brute-force solution (time/space complexity), then discuss optimal approaches with the interviewer before writing code.\n4. Clean Implementation: Write modular, readable code while thinking aloud.\n5. Dry Run & Test: Manually walk through the code with an example, check boundary conditions (index out of bounds, off-by-one), and state final Big-O.",
            detailedExplanation: "Interviewers evaluate problem-solving ability, collaboration, and rigor, not just memorized syntax.",
            keyPoints: [
              "Step 1: Clarify constraints and edge cases",
              "Step 2: Trace example manually",
              "Step 3: Agree on approach before typing",
              "Step 4: Think aloud and write clean code",
              "Step 5: Dry-run and analyze Big-O"
            ],
            interviewTip: "Never stay silent for more than 20-30 seconds. If stuck, verbalize what you are trying to optimize.",
            difficulty: "Medium",
            topic: "Communication & Problem Solving Workflow",
            category: "Placement Preparation",
            roleId: "technical-interview"
          }
        ]
      }
    ]
  },
  {
    id: "company-prep",
    title: "Company-Specific Preparation",
    category: "Placement Preparation",
    icon: "FiBriefcase",
    description: "FAANG / Big Tech product rounds, tier-1 startups, and service-based placement patterns.",
    topics: [
      {
        id: "company-assessment-patterns",
        title: "Product vs Service Company Patterns",
        description: "HackerRank/LeetCode assessments, CS fundamentals weighting, system design expectations, and HR rounds.",
        questions: [
          {
            id: "comp-1",
            type: "mcq",
            question: "What is the primary difference in technical hiring focus between Product-based tech companies (e.g., Google, Amazon) and Service-based companies (e.g., TCS, Infosys, Wipro)?",
            options: [
              "Product companies do not ask DSA questions",
              "Product companies focus heavily on deep DSA, problem-solving, and scalable system design, whereas service companies place strong emphasis on aptitude, core CS fundamentals, and versatility",
              "Service companies require more system design rounds than product companies for freshers",
              "Product companies only evaluate verbal ability and grammar"
            ],
            correctAnswer: 1,
            explanation: "Product companies evaluate scalable engineering through DSA and system architecture. Service-based companies typically start with high-elimination Aptitude & Verbal rounds followed by CS basics, OOP, SQL, and project discussions.",
            difficulty: "Easy",
            topic: "Product vs Service Company Patterns",
            category: "Placement Preparation",
            roleId: "company-prep"
          },
          {
            id: "comp-2",
            type: "descriptive",
            question: "How should a candidate prepare for an Amazon Leadership Principles (LP) behavioral interview?",
            modelAnswer: "Amazon evaluates candidates on 16 Leadership Principles (Customer Obsession, Ownership, Bias for Action, Deliver Results, etc.). Preparation strategy:\n1) Build a 2x16 matrix mapping 2 unique past project stories to each Leadership Principle.\n2) Structure every story using the STAR framework (Situation, Task, Action, Result).\n3) Heavily emphasize the 'Action' (what YOU did, using 'I' instead of 'we') and quantifiable 'Results' (metrics, latency reduction, revenue increase, bugs squashed).\n4) Prepare stories that showcase admitting mistakes ('Are Right, A Lot' & 'Earn Trust') and dealing with ambiguity.",
            detailedExplanation: "Amazon bar-raisers specifically probe deeply into the actions and decisions you made. Vague answers using 'we did this' are heavily penalized.",
            keyPoints: [
              "Prepare 2 distinct stories per leadership principle",
              "Strict STAR format with quantifiable data metrics",
              "Use 'I' to articulate individual contribution and decisions"
            ],
            interviewTip: "Always have specific metrics ready (e.g. 'reduced query latency by 35%' or 'saved 12 engineering hours per week').",
            difficulty: "Medium",
            topic: "Product vs Service Company Patterns",
            category: "Placement Preparation",
            roleId: "company-prep"
          }
        ]
      }
    ]
  }
];

