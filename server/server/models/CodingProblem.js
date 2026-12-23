"use strict";

const mongoose = require("mongoose");

const exampleSchema = new mongoose.Schema(
  {
    input: {
      type: String,
      default: "",
    },

    output: {
      type: String,
      default: "",
    },

    explanation: {
      type: String,
      default: "",
    },
  },
  {
    _id: false,
  }
);

const testCaseSchema = new mongoose.Schema(
  {
    input: {
  type: String,
  default: "",
},
    expectedOutput: {
      type: String,
      required: true,
    },

    isHidden: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const codingProblemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    topic: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    
    subTopic: {
  type: String,
  trim: true,
  default: "",
  index: true,
},

interviewLevel: {
  type: String,
  enum: [
    "beginner",
    "junior",
    "mid",
    "senior",
    "advanced",
  ],
  default: "beginner",
  index: true,
},

concepts: {
  type: [
    {
      type: String,
      trim: true,
    },
  ],
  default: [],
},

    difficulty: {
      type: String,
      enum: [
        "easy",
        "medium",
        "hard",
      ],
      default: "medium",
      index: true,
    },

    supportedLanguages: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      default: [],
    },

    starterCode: {
      type: Map,
      of: String,
      default: {},
    },

    examples: {
      type: [exampleSchema],
      default: [],
    },

    constraints: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      default: [],
    },

    testCases: {
      type: [testCaseSchema],
      default: [],
    },

    timeLimitSeconds: {
      type: Number,
      default: 5,
    },

    memoryLimitMb: {
      type: Number,
      default: 256,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    isCustom: {
      type: Boolean,
      default: false,
      index: true,
    },

    inputFormat: {
      type: String,
      default: "",
    },

    outputFormat: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

codingProblemSchema.index({
  topic: 1,
  difficulty: 1,
});

codingProblemSchema.index({
  interviewLevel: 1,
  topic: 1,
  difficulty: 1,
});

codingProblemSchema.index({
  subTopic: 1,
  difficulty: 1,
});

codingProblemSchema.index({
  interviewLevel: 1,
  subTopic: 1,
});

module.exports =
  mongoose.models.CodingProblem ||
  mongoose.model(
    "CodingProblem",
    codingProblemSchema
  );