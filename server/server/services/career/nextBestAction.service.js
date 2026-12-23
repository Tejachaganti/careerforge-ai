"use strict";


const PRIORITY = {
  CRITICAL: 100,
  HIGH: 80,
  MEDIUM: 60,
  LOW: 40,
};


function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}


function priorityScore(priority) {
  return PRIORITY[
    String(priority || "").toUpperCase()
  ] || 0;
}


class NextBestActionService {

  analyze({
    careerGoal = null,
    roleFit = [],
    skillGap = null,
    readiness = null,
    profileReadiness = null,
    interview = null,
    practice = null,
    coding = null,
    learning = null,
    communication = null,
    github = null,
    linkedin = null,
    portfolio = null,
    resume = null,
    applications = null,
    applicationStats = null,
  } = {}) {

    const candidates = [];

    const gaps =
      Array.isArray(skillGap?.gaps)
        ? skillGap.gaps
        : [];


    for (const gap of gaps) {

      if (gap.status === "STRONG") continue;

      const priority =
        normalize(
          gap.priority
        );


      let score =
        priorityScore(
          priority
        );


      if (
        priority === "high"
      ) {
        score += 20;
      }


      candidates.push({

        type:
          "skill",

        priority:
          priority.toUpperCase() ||
          "MEDIUM",

        score,

        title:
          `Improve ${gap.skill}`,

        reason:
          gap.reason ||
          `Improving ${gap.skill} will strengthen your target-role alignment.`,

        action:
          gap.recommendedAction ||
          `Learn and practice ${gap.skill}.`,

        expectedOutcome:
          `Improve your readiness for ${careerGoal || "your target role"}.`,

        evidence: {
          skill:
            gap.skill,

          priority:
            gap.priority,

          relatedRoles:
            gap.relatedRoles ||
            [],

          candidateStatus: gap.status || "MISSING",
        },
      });
    }


    /*
     * --------------------------------------------------
     * 2. PRACTICE EVIDENCE
     * --------------------------------------------------
     */

    if (
      !practice?.available
    ) {

      candidates.push({

        type:
          "practice",

        priority:
          "HIGH",

        score:
          82,

        title:
          "Complete a practice assessment",

        reason:
          "Practice performance is missing, so CareerForge cannot yet measure your real capability.",

        action:
          "Take a technical, aptitude, verbal, logical reasoning, or coding assessment.",

        expectedOutcome:
          "Create measurable performance evidence for career readiness.",
      });

    } else {

      const practiceScore =
        Number(
          practice.score
        );


      if (
        Number.isFinite(
          practiceScore
        ) &&
        practiceScore < 60
      ) {

        candidates.push({

          type:
            "practice",

          priority:
            "HIGH",

          score:
            88,

          title:
            "Improve practice performance",

          reason:
            `Your recent practice score is ${practiceScore}%, indicating an important performance gap.`,

          action:
            "Review incorrect answers and repeat targeted practice.",

          expectedOutcome:
            "Raise your measurable practice performance.",
        });
      }
    }


    /*
     * --------------------------------------------------
     * 3. INTERVIEW EVIDENCE
     * --------------------------------------------------
     */

    if (
      !interview?.available
    ) {

      candidates.push({

        type:
          "interview",

        priority:
          "HIGH",

        score:
          78,

        title:
          "Complete an interview simulation",

        reason:
          "Interview performance has not yet been measured.",

        action:
          "Complete a technical or behavioral mock interview.",

        expectedOutcome:
          "Measure interview readiness and identify weak areas.",
      });

    } else {

      const interviewScore =
        Number(
          interview.score
        );


      if (
        Number.isFinite(
          interviewScore
        ) &&
        interviewScore < 60
      ) {

        candidates.push({

          type:
            "interview",

          priority:
            "HIGH",

          score:
            86,

          title:
            "Improve interview performance",

          reason:
            `Your interview performance is currently ${interviewScore}%.`,

          action:
            "Practice the weak interview areas and repeat the simulation.",

          expectedOutcome:
            "Improve interview confidence and performance.",
        });
      }
    }

    /* Coding and learning evidence are separate from assessment evidence. */
    if (coding?.available && Number(coding.score) < 60) {
      const weakest = (coding.weaknesses || [])[0];
      candidates.push({
        type: "coding", priority: "HIGH", score: 89,
        title: weakest?.area ? `Practice coding ${weakest.area}` : "Improve coding performance",
        reason: weakest?.area ? `Completed coding submissions show weak ${weakest.area} performance (${weakest.score}%).` : `Your completed coding-submission score is ${coding.score}%.`,
        action: weakest?.area ? `Solve two ${weakest.area} coding problems and review the failed attempts.` : "Solve two coding problems and review the failed attempts.",
        expectedOutcome: "Create stronger verified coding evidence.",
        evidence: { source: "CodingSubmission + CodingProblem", score: coding.score, topic: weakest?.area || null },
      });
    } else if (!coding?.available) {
      candidates.push({
        type: "coding", priority: "MEDIUM", score: 66,
        title: "Complete a coding problem", reason: "No completed coding submissions are available to verify coding ability.",
        action: "Complete one role-relevant coding problem.", expectedOutcome: "Create verified coding performance evidence.",
      });
    }

    if (learning?.available && Number(learning.progress) < 50) {
      const weakest = (learning.weaknesses || [])[0];
      candidates.push({
        type: "learning", priority: "MEDIUM", score: 70,
        title: weakest?.area ? `Continue learning ${weakest.area}` : "Continue your learning plan",
        reason: weakest?.area ? `${weakest.area} has recorded learning activity but low mastery (${weakest.score}%).` : `Learning progress is ${learning.progress}%.`,
        action: weakest?.area ? `Complete the next meaningful learning activity for ${weakest.area} and verify it with practice.` : "Complete the next meaningful learning activity and verify it with practice.",
        expectedOutcome: "Increase meaningful learning progress and mastery.",
        evidence: { source: "LearningProgress", skill: weakest?.area || null },
      });
    }

    /* Communication coach evidence */
    if (communication?.available && (Number(communication.score) < 70 || Number(communication.averageClarity) < 70)) {
      const weakest = (communication.weakAreas || communication.weaknesses || [])[0];
      candidates.push({
        type: "communication",
        priority: "HIGH",
        score: 87,
        title: weakest ? `Improve communication: ${weakest}` : "Improve Communication Clarity",
        reason: weakest
          ? `Recent communication sessions show an opportunity to refine ${weakest} (score: ${communication.score}%).`
          : `Your communication coach score is currently ${communication.score}%.`,
        action: "Practice workplace project explanations in the Communication Coach.",
        expectedOutcome: "Enhance verbal fluency, clarity, and workplace communication confidence.",
        evidence: { source: "CommunicationAttempt", score: communication.score },
      });
    }


    /*
     * --------------------------------------------------
     * 4. MISSING PROFESSIONAL EVIDENCE
     * --------------------------------------------------
     */

    if (
      !github
    ) {

      candidates.push({

        type:
          "github",

        priority:
          "MEDIUM",

        score:
          58,

        title:
          "Connect GitHub",

        reason:
          "GitHub can provide project and coding evidence.",

        action:
          "Connect your GitHub profile for project analysis.",

        expectedOutcome:
          "Add real project evidence to your career profile.",
      });
    }


    if (
      !linkedin
    ) {

      candidates.push({

        type:
          "linkedin",

        priority:
          "MEDIUM",

        score:
          52,

        title:
          "Connect LinkedIn",

        reason:
          "LinkedIn can provide professional experience and profile evidence.",

        action:
          "Connect your LinkedIn profile.",

        expectedOutcome:
          "Improve professional profile evidence.",
      });
    }


    if (
      !portfolio
    ) {

      candidates.push({

        type:
          "portfolio",

        priority:
          "MEDIUM",

        score:
          50,

        title:
          "Connect Portfolio",

        reason:
          "A portfolio provides evidence of practical projects.",

        action:
          "Add your portfolio URL.",

        expectedOutcome:
          "Improve project and presentation evidence.",
      });
    }


    /*
     * --------------------------------------------------
     * 5. RESUME
     * --------------------------------------------------
     */

    if (
      !resume?.exists
    ) {

      candidates.push({

        type:
          "resume",

        priority:
          "CRITICAL",

        score:
          100,

        title:
          "Add your resume",

        reason:
          "A resume is required for meaningful career analysis.",

        action:
          "Upload your latest resume.",

        expectedOutcome:
          "Enable resume, ATS and career evidence analysis.",
      });
    }


    /*
     * --------------------------------------------------
     * 6. CAREER GOAL
     * --------------------------------------------------
     */

    if (
      !careerGoal
    ) {

      candidates.push({

        type:
          "career_goal",

        priority:
          "CRITICAL",

        score:
          100,

        title:
          "Set your career goal",

        reason:
          "CareerForge needs a target role to calculate meaningful role fit and skill gaps.",

        action:
          "Choose the role you want to target.",

        expectedOutcome:
          "Enable personalized career analysis.",
      });
    }


    /*
     * --------------------------------------------------
     * 7. READINESS SIGNAL
     * --------------------------------------------------
     */

    if (
      readiness?.score != null &&
      readiness.score < 50
    ) {

      candidates.push({

        type:
          "readiness",

        priority:
          "HIGH",

        score:
          84,

        title:
          "Improve overall career readiness",

        reason:
          `Your current readiness score is ${readiness.score}.`,

        action:
          "Follow the highest-impact skill and performance recommendations.",

        expectedOutcome:
          "Increase your overall readiness for the target role.",
      });
    }

    /*
     * --------------------------------------------------
     * 8. PROFILE COMPLETENESS
     * --------------------------------------------------
     */
    if (
      profileReadiness?.percentage != null &&
      profileReadiness.percentage < 70
    ) {
      candidates.push({
        type: "profile",
        priority: "MEDIUM",
        score: 55,
        title: "Complete your career profile",
        reason: `Your profile is only ${profileReadiness.percentage}% complete. Adding skills and experience improves role matching.`,
        action: "Update your profile details, skills, and target role.",
        expectedOutcome: "Unlock more accurate role fit and job recommendations.",
      });
    }

    /*
     * --------------------------------------------------
     * 9. APPLICATIONS AWAITING APPROVAL / REVIEW
     * --------------------------------------------------
     */
    const pendingCount =
      applicationStats?.pendingReview ||
      applicationStats?.readyForReview ||
      (Array.isArray(applications)
        ? applications.filter(
            (a) =>
              a.status === "ready_for_review" ||
              a.status === "review_pending" ||
              a.reviewStatus === "ready_for_review"
          ).length
        : 0);

    if (pendingCount > 0) {
      candidates.push({
        type: "applications",
        priority: "CRITICAL",
        score: 110,
        title: `Review ${pendingCount} prepared job application${pendingCount > 1 ? "s" : ""}`,
        reason: `${pendingCount} autonomous application package${pendingCount > 1 ? "s are" : " is"} ready and awaiting your approval before submission.`,
        action: "Review tailored cover letters and resume summaries in Approvals.",
        expectedOutcome: "Submit verified applications to employers.",
      });
    }

    /*
     * --------------------------------------------------
     * SORT CANDIDATES AND SELECT BEST
     * --------------------------------------------------
     */
    candidates.sort((a, b) => b.score - a.score);

    const best = candidates[0];

    if (!best) {
      return {
        available: false,
        action: null,
        candidates: [],
        message: "There is not enough career evidence to determine the next best action.",
      };
    }

    return {
      available: true,
      action: {
        type: best.type,
        priority: best.priority,

        title:
          best.title,

        reason:
          best.reason,

        action:
          best.action,

        expectedOutcome:
          best.expectedOutcome,

        score:
          best.score,

        evidence:
          best.evidence ||
          null,
      },

      alternatives:
        candidates
          .slice(1, 4),

      candidateCount:
        candidates.length,
    };
  }
}


module.exports = {

  NextBestActionService,

  nextBestActionService:
    new NextBestActionService(),
};
