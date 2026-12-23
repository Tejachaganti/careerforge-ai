"use strict";

const assert = require("assert");

const {
  AutonomousActionService,
} = require("./services/career/autonomous/autonomousAction.service");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

class FakeRepository {
  constructor() {
    this.actions = new Map();
    this.counter = 0;
  }

  async create(data) {
    const action = {
      ...clone(data),
      actionId: `action-${++this.counter}`,
      status: data.status || "planned",
      result: null,
      error: "",
      approvedAt: null,
      executedAt: null,
      verifiedAt: null,
    };

    this.actions.set(action.actionId, action);
    return clone(action);
  }

  async findById(actionId, userId) {
    const action = this.actions.get(actionId);

    if (!action || String(action.userId) !== String(userId)) {
      return null;
    }

    return clone(action);
  }

  async listByUser(userId) {
    return [...this.actions.values()]
      .filter(
        (action) =>
          String(action.userId) === String(userId)
      )
      .map(clone);
  }

  async update(actionId, userId, data) {
    const action = this.actions.get(actionId);

    if (!action || String(action.userId) !== String(userId)) {
      return null;
    }

    Object.assign(action, clone(data));

    this.actions.set(actionId, action);

    return clone(action);
  }

  async updateStatus(
    actionId,
    userId,
    status,
    extra = {}
  ) {
    return this.update(
      actionId,
      userId,
      {
        status,
        ...extra,
      }
    );
  }
}

function createServices({
  careerResult,
  jobsResult,
  applicationResult,
  submittedResult,
  verifyApplicationStatus = "ready_for_review",
} = {}) {
  const calls = {
    career: 0,
    jobs: 0,
    prepare: 0,
    submit: 0,
    getApplication: 0,
  };

  const careerAgent = {
    async analyze(userId) {
      calls.career++;

      return (
        careerResult || {
          career: {
            readiness: {
              score: 80,
            },
          },
          generatedAt:
            new Date().toISOString(),
        }
      );
    },
  };

  const jobAgent = {
    async findJobs() {
      calls.jobs++;

      return (
        jobsResult || {
          jobs: [
            {
              job: {
                id: "job-1",
                title: "Software Engineer",
              },
            },
          ],
          generatedAt:
            new Date().toISOString(),
        }
      );
    },
  };

  const applications = {
    async prepareApplication() {
      calls.prepare++;

      return (
        applicationResult || {
          applicationId: "application-1",
          status: "ready_for_review",
        }
      );
    },
  };

  const tracking = {
    async markSubmitted() {
      calls.submit++;

      return (
        submittedResult || {
          _id: "application-1",
          status: "submitted",
          submittedAt: new Date(),
        }
      );
    },

    async getApplication() {
      calls.getApplication++;

      return {
        _id: "application-1",
        status: verifyApplicationStatus,
        submittedAt:
          verifyApplicationStatus === "submitted"
            ? new Date()
            : null,
      };
    },
  };

  return {
    careerAgent,
    jobAgent,
    applications,
    tracking,
    calls,
  };
}

async function expectFailure(fn, expectedText) {
  let failed = false;

  try {
    await fn();
  } catch (error) {
    failed = true;

    assert(
      error.message.includes(expectedText),
      `Expected error containing "${expectedText}", got "${error.message}"`
    );
  }

  assert(
    failed,
    `Expected operation to fail with "${expectedText}"`
  );
}

async function testAnalyzeCareerLifecycle() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const planned =
    await service.planAction({
      userId: "user-1",
      actionType: "ANALYZE_CAREER",
      input: {},
    });

  assert.strictEqual(
    planned.status,
    "planned"
  );

  assert.strictEqual(
    planned.approvalRequired,
    false
  );

  const verifying =
    await service.executeAction({
      userId: "user-1",
      actionId: planned.actionId,
    });

  assert.strictEqual(
    verifying.status,
    "verifying"
  );

  assert.strictEqual(
    services.calls.career,
    1
  );

  const completed =
    await service.verifyAction({
      userId: "user-1",
      actionId: planned.actionId,
    });

  assert.strictEqual(
    completed.status,
    "completed"
  );

  assert.ok(
    completed.verifiedAt
  );

  console.log(
    "PASS: ANALYZE_CAREER lifecycle"
  );
}

async function testApprovalRequired() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "SUBMIT_APPLICATION",
      input: {
        applicationId:
          "application-1",
      },
    });

  assert.strictEqual(
    action.status,
    "awaiting_approval"
  );

  assert.strictEqual(
    action.approvalRequired,
    true
  );

  await expectFailure(
    () =>
      service.executeAction({
        userId: "user-1",
        actionId: action.actionId,
      }),
    "requires explicit approval"
  );

  assert.strictEqual(
    services.calls.submit,
    0
  );

  console.log(
    "PASS: approval is required before submission"
  );
}

async function testApprovedSubmission() {
  const repository = new FakeRepository();

  const services = createServices({
    submittedResult: {
      _id: "application-1",
      status: "submitted",
      submittedAt: new Date(),
    },
    verifyApplicationStatus:
      "submitted",
  });

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "SUBMIT_APPLICATION",
      input: {
        applicationId:
          "application-1",
      },
    });

  const approved =
    await service.approveAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    approved.status,
    "approved"
  );

  const verifying =
    await service.executeAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    verifying.status,
    "verifying"
  );

  assert.strictEqual(
    services.calls.submit,
    1
  );

  const completed =
    await service.verifyAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    completed.status,
    "completed"
  );

  console.log(
    "PASS: approved submission lifecycle"
  );
}

async function testDoubleExecutionBlocked() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "FIND_JOBS",
      input: {},
    });

  await service.executeAction({
    userId: "user-1",
    actionId: action.actionId,
  });

  await expectFailure(
    () =>
      service.executeAction({
        userId: "user-1",
        actionId: action.actionId,
      }),
    "already been executed"
  );

  assert.strictEqual(
    services.calls.jobs,
    1
  );

  console.log(
    "PASS: duplicate execution blocked"
  );
}

async function testVerificationBeforeExecutionBlocked() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "ANALYZE_CAREER",
      input: {},
    });

  await expectFailure(
    () =>
      service.verifyAction({
        userId: "user-1",
        actionId: action.actionId,
      }),
    'cannot be verified from "planned" status'
  );

  console.log(
    "PASS: verification before execution blocked"
  );
}

async function testRejectedActionCannotExecute() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "SUBMIT_APPLICATION",
      input: {
        applicationId:
          "application-1",
      },
    });

  await service.rejectAction({
    userId: "user-1",
    actionId: action.actionId,
    reason: "User rejected action",
  });

  const rejected =
    await service.getAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    rejected.status,
    "rejected"
  );

  await expectFailure(
    () =>
      service.executeAction({
        userId: "user-1",
        actionId: action.actionId,
      }),
    'cannot execute from "rejected" status'
  );

  assert.strictEqual(
    services.calls.submit,
    0
  );

  console.log(
    "PASS: rejected action cannot execute"
  );
}

async function testOwnershipIsolation() {
  const repository = new FakeRepository();

  const services = createServices();

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "ANALYZE_CAREER",
      input: {},
    });

  await expectFailure(
    () =>
      service.getAction({
        userId: "user-2",
        actionId: action.actionId,
      }),
    "not found"
  );

  await expectFailure(
    () =>
      service.executeAction({
        userId: "user-2",
        actionId: action.actionId,
      }),
    "not found"
  );

  assert.strictEqual(
    services.calls.career,
    0
  );

  console.log(
    "PASS: action ownership isolation"
  );
}

async function testFailedExecution() {
  const repository = new FakeRepository();

  const services = createServices();

  services.jobAgent.findJobs =
    async () => {
      throw new Error(
        "Job provider unavailable"
      );
    };

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType: "FIND_JOBS",
      input: {},
    });

  await expectFailure(
    () =>
      service.executeAction({
        userId: "user-1",
        actionId: action.actionId,
      }),
    "Job provider unavailable"
  );

  const failed =
    await service.getAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    failed.status,
    "failed"
  );

  assert(
    failed.error.includes(
      "Job provider unavailable"
    )
  );

  console.log(
    "PASS: execution failure becomes failed"
  );
}

async function testApplicationPreparationVerification() {
  const repository = new FakeRepository();

  const services = createServices({
    applicationResult: {
      applicationId:
        "application-1",
      status:
        "ready_for_review",
    },
    verifyApplicationStatus:
      "ready_for_review",
  });

  const service =
    new AutonomousActionService({
      repository,
      ...services,
    });

  const action =
    await service.planAction({
      userId: "user-1",
      actionType:
        "PREPARE_APPLICATION",
      input: {
        job: {
          id: "job-1",
          title:
            "Software Engineer",
        },
      },
    });

  const verifying =
    await service.executeAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    verifying.status,
    "verifying"
  );

  assert.strictEqual(
    services.calls.prepare,
    1
  );

  const completed =
    await service.verifyAction({
      userId: "user-1",
      actionId: action.actionId,
    });

  assert.strictEqual(
    completed.status,
    "completed"
  );

  console.log(
    "PASS: application preparation verification"
  );
}

async function run() {
  console.log(
    "\nRunning Autonomous Action Lifecycle Tests...\n"
  );

  await testAnalyzeCareerLifecycle();
  await testApprovalRequired();
  await testApprovedSubmission();
  await testDoubleExecutionBlocked();
  await testVerificationBeforeExecutionBlocked();
  await testRejectedActionCannotExecute();
  await testOwnershipIsolation();
  await testFailedExecution();
  await testApplicationPreparationVerification();

  console.log(
    "\nALL AUTONOMOUS ACTION TESTS PASSED.\n"
  );
}

run().catch((error) => {
  console.error(
    "\nAUTONOMOUS ACTION TEST FAILED:\n"
  );

  console.error(error);

  process.exit(1);
});