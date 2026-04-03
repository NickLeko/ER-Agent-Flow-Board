(function attachWorkflow(globalScope) {
  const mockCases = [
    {
      id: "chest-pain",
      title: "Chest Pain",
      age: 62,
      chiefComplaint: "Central chest pressure after climbing stairs",
      vitals: {
        heartRate: 112,
        bloodPressure: "158/96",
        oxygenSaturation: "95%",
        temperature: "98.8 F",
      },
      nurseNote:
        "Patient looks uneasy, keeps rubbing chest, says the pressure started earlier today but timing is vague.",
      incompleteDetails: [
        "Exact symptom onset time not documented",
        "Medication and cardiac history not confirmed",
      ],
      expectedPath: ["triage", "doctor", "specialist", "auditor"],
      tags: ["high-acuity", "specialist-branch"],
    },
    {
      id: "psych-hold",
      title: "Psych Hold / Agitation",
      age: 29,
      chiefComplaint: "Escalating agitation brought in by security",
      vitals: {
        heartRate: 104,
        bloodPressure: "146/88",
        oxygenSaturation: "98%",
        temperature: "99.1 F",
      },
      nurseNote:
        "Patient is pacing, loud, intermittently cooperative, and collateral story is incomplete.",
      incompleteDetails: [
        "Self-harm risk screen not completed",
        "Substance use history is unclear",
      ],
      expectedPath: ["triage", "doctor", "specialist", "auditor"],
      tags: ["behavioral-health", "safety-review"],
    },
    {
      id: "ankle-injury",
      title: "Ankle Injury",
      age: 19,
      chiefComplaint: "Rolled ankle during a rec league game",
      vitals: {
        heartRate: 86,
        bloodPressure: "122/76",
        oxygenSaturation: "99%",
        temperature: "98.4 F",
      },
      nurseNote:
        "Swollen right ankle, speaking comfortably, pain is present but the patient is stable and calm.",
      incompleteDetails: [
        "Weight-bearing tolerance not fully documented",
        "Exact injury mechanism angle is missing",
      ],
      expectedPath: ["triage", "doctor", "auditor"],
      tags: ["lower-acuity", "no-specialist"],
    },
  ];

  const stageOrder = ["triage", "doctor", "specialist", "auditor"];
  const stageLabelMap = {
    ready: "Ready",
    triage: "Triage Nurse",
    doctor: "ED Doctor",
    specialist: "Specialist",
    auditor: "Auditor",
    complete: "Complete",
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getCaseById(caseId) {
    const match = mockCases.find((entry) => entry.id === caseId);
    return match ? clone(match) : clone(mockCases[0]);
  }

  function formatSequence(stepNumber) {
    return `SEQ-${String(stepNumber).padStart(2, "0")}`;
  }

  function summarizeVitals(vitals) {
    return `HR ${vitals.heartRate}, BP ${vitals.bloodPressure}, SpO2 ${vitals.oxygenSaturation}, Temp ${vitals.temperature}`;
  }

  function buildInitialState(caseId) {
    const selectedCase = getCaseById(caseId);

    return {
      selectedCaseId: selectedCase.id,
      patient: {
        caseId: selectedCase.id,
        label: selectedCase.title,
        age: selectedCase.age,
        chiefComplaint: selectedCase.chiefComplaint,
        vitals: selectedCase.vitals,
        nurseNote: selectedCase.nurseNote,
        incompleteDetails: selectedCase.incompleteDetails,
        expectedPath: selectedCase.expectedPath,
        tags: selectedCase.tags,
      },
      currentStage: "triage",
      workflowSteps: [],
      auditorVerdict: null,
      isRunning: false,
      isStepMode: true,
      runComplete: false,
      specialistConsulted: false,
      selectedDetailId: null,
      sequenceSeed: 0,
      runStartedAt: null,
    };
  }

  function triageDecision(patient) {
    if (patient.caseId === "ankle-injury") {
      return {
        acuity: "Level 4",
        decision: "Mark as lower-acuity orthopedic queue for toy review.",
        summary:
          "Stable ankle injury case packaged for standard demo doctor review.",
        notes:
          "The fictional nurse handoff keeps the case moving without claiming a diagnosis.",
      };
    }

    if (patient.caseId === "psych-hold") {
      return {
        acuity: "Level 2",
        decision: "Prioritize behavioral safety lane and rapid physician review.",
        summary:
          "Agitated behavioral-health presentation flagged for a fast demo handoff.",
        notes:
          "The incomplete safety screen is deliberately carried forward for the auditor.",
      };
    }

    return {
      acuity: "Level 2",
      decision: "Place in high-priority chest pain lane for physician review.",
      summary:
        "High-risk symptom pattern escalated in the toy queue pending doctor assessment.",
      notes:
        "The handoff deliberately leaves onset and medication history incomplete.",
    };
  }

  function doctorDecision(patient, triageOutput) {
    if (patient.caseId === "ankle-injury") {
      return {
        immediateNextStep:
          "Route to imaging-and-support track in the fictional workflow.",
        requestSpecialist: false,
        decision:
          "Continue directly to audit after a simple demo orthopedic plan.",
        outputSummary:
          "No specialist branch triggered; plan remains a contained toy workflow.",
        nextRoute: "auditor",
        notes:
          "The doctor keeps the plan conservative and educational, not clinical.",
      };
    }

    if (patient.caseId === "psych-hold") {
      return {
        immediateNextStep:
          "Trigger behavioral specialist review and tighten safety documentation.",
        requestSpecialist: true,
        decision:
          "Use the specialist branch because the safety picture is incomplete.",
        outputSummary:
          "Behavioral specialist requested before final audit.",
        nextRoute: "specialist",
        notes:
          "The specialist branch is used here to demonstrate a visible safety escalation path.",
      };
    }

    return {
      immediateNextStep:
        "Place in monitored evaluation branch and request cardiac specialist review.",
      requestSpecialist: true,
      decision:
        "Use the specialist branch due to higher-risk chest pain workflow rules.",
      outputSummary:
        "Cardiology-style specialist consult requested before final audit.",
      nextRoute: "specialist",
      notes:
        "The demo keeps the plan generic and framed as a workflow routing choice.",
    };
  }

  function specialistDecision(patient) {
    if (patient.caseId === "psych-hold") {
      return {
        consultType: "Behavioral specialist consult",
        recommendation:
          "Pause for a tighter fictional safety handoff before sign-off.",
        decision:
          "Return to auditor with a warning that the self-harm screen is still missing.",
        notes:
          "The specialist does not resolve the gap; it makes the chain visibly safer.",
      };
    }

    return {
      consultType: "Cardiac specialist consult",
      recommendation:
        "Keep the case on the higher-attention branch until missing risk details are filled in.",
      decision:
        "Return to auditor with a caution about incomplete history fields.",
      notes:
        "The consult exists to demonstrate optional branch routing, not medical advice.",
    };
  }

  function auditorDecision(patient, workflowSteps) {
    const chain = workflowSteps.map((step) => step.agent).join(" -> ");

    if (patient.caseId === "ankle-injury") {
      return {
        verdict: "PASS",
        explanation:
          "The fictional handoff chain stayed coherent and low-risk enough for a clean demo finish.",
        notes:
          "Minor missing detail remained, but the toy workflow preserved continuity and clear ownership.",
        chain,
      };
    }

    if (patient.caseId === "psych-hold") {
      return {
        verdict: "SAFETY FLAG",
        explanation:
          "The case reached audit with an unresolved safety screen gap in a high-volatility scenario.",
        notes:
          "The auditor flags the chain because missing self-harm information weakens the handoff.",
        chain,
      };
    }

    return {
      verdict: "NEEDS MORE INFO",
      explanation:
        "The specialist branch helped, but the chain still lacks key timeline and history details.",
      notes:
        "The auditor requests more information instead of a clean pass because the chest pain handoff stayed incomplete.",
      chain,
    };
  }

  function buildReceivedState(patient, state) {
    return {
      patient_label: patient.label,
      chief_complaint: patient.chiefComplaint,
      vitals_snapshot: summarizeVitals(patient.vitals),
      incomplete_details: patient.incompleteDetails,
      steps_completed: state.workflowSteps.length,
      current_stage: state.currentStage,
    };
  }

  function createStep(state, agentKey) {
    const patient = state.patient;
    const stepNumber = state.workflowSteps.length + 1;
    const marker = formatSequence(stepNumber);
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const receivedState = buildReceivedState(patient, state);

    if (agentKey === "triage") {
      const result = triageDecision(patient);
      return {
        id: `${agentKey}-${stepNumber}`,
        stepNumber,
        marker,
        timestamp,
        agentKey,
        agent: "Triage Nurse Agent",
        inputSummary: `${patient.chiefComplaint}. ${summarizeVitals(patient.vitals)}`,
        actionDecision: result.decision,
        outputSummary: `${result.acuity}. ${result.summary}`,
        nextRoute: "doctor",
        detail: {
          agent: "Triage Nurse Agent",
          received_state: receivedState,
          reasoning_summary: result.summary,
          decision: result.decision,
          next_route: "doctor",
          notes: result.notes,
          structured_output: {
            acuity_level: result.acuity,
            presenting_issue: patient.chiefComplaint,
            route: "doctor",
          },
        },
        patientPatch: {
          triageAcuity: result.acuity,
          triageSummary: result.summary,
        },
      };
    }

    if (agentKey === "doctor") {
      const result = doctorDecision(patient, state.workflowSteps[0]);
      return {
        id: `${agentKey}-${stepNumber}`,
        stepNumber,
        marker,
        timestamp,
        agentKey,
        agent: "ED Doctor Agent",
        inputSummary:
          state.workflowSteps[0]?.outputSummary ||
          `${patient.chiefComplaint}. Awaiting triage context.`,
        actionDecision: result.decision,
        outputSummary: result.outputSummary,
        nextRoute: result.nextRoute,
        detail: {
          agent: "ED Doctor Agent",
          received_state: receivedState,
          reasoning_summary:
            "Reviews triage output, keeps the plan educational, and chooses whether to branch.",
          decision: result.decision,
          next_route: result.nextRoute,
          notes: result.notes,
          structured_output: {
            provisional_plan: result.immediateNextStep,
            specialist_requested: result.requestSpecialist,
            route: result.nextRoute,
          },
        },
        patientPatch: {
          provisionalPlan: result.immediateNextStep,
          specialistRequested: result.requestSpecialist,
        },
      };
    }

    if (agentKey === "specialist") {
      const result = specialistDecision(patient);
      return {
        id: `${agentKey}-${stepNumber}`,
        stepNumber,
        marker,
        timestamp,
        agentKey,
        agent: "Specialist Agent",
        inputSummary:
          state.workflowSteps[state.workflowSteps.length - 1]?.outputSummary ||
          "Doctor branch triggered specialist review.",
        actionDecision: result.decision,
        outputSummary: `${result.consultType}. ${result.recommendation}`,
        nextRoute: "auditor",
        detail: {
          agent: "Specialist Agent",
          received_state: receivedState,
          reasoning_summary:
            "Consult branch reviews the doctor plan and returns a short fictional recommendation.",
          decision: result.decision,
          next_route: "auditor",
          notes: result.notes,
          structured_output: {
            consult_type: result.consultType,
            recommendation: result.recommendation,
            route: "auditor",
          },
        },
        patientPatch: {
          specialistRecommendation: result.recommendation,
          specialistConsulted: true,
        },
      };
    }

    const result = auditorDecision(patient, state.workflowSteps);
    return {
      id: `${agentKey}-${stepNumber}`,
      stepNumber,
      marker,
      timestamp,
      agentKey,
      agent: "Auditor Agent",
      inputSummary:
        state.workflowSteps.map((step) => step.agentKey).join(" -> ") ||
        "Final chain review.",
      actionDecision: `${result.verdict}: ${result.explanation}`,
      outputSummary: result.notes,
      nextRoute: null,
      detail: {
        agent: "Auditor Agent",
        received_state: receivedState,
        reasoning_summary:
          "Reviews the full toy chain for missing info, weak handoffs, or unsafe escalation gaps.",
        decision: result.verdict,
        next_route: "complete",
        notes: result.explanation,
        structured_output: {
          verdict: result.verdict,
          explanation: result.explanation,
          chain: result.chain,
        },
      },
      patientPatch: {
        auditorVerdict: result.verdict,
        auditorExplanation: result.explanation,
      },
    };
  }

  function processNextStep(currentState) {
    if (currentState.runComplete || !currentState.currentStage) {
      return clone(currentState);
    }

    const state = clone(currentState);
    const step = createStep(state, state.currentStage);
    const updatedPatient = {
      ...state.patient,
      ...step.patientPatch,
    };
    const nextStage = step.nextRoute;
    const workflowSteps = state.workflowSteps.concat(step);

    return {
      ...state,
      patient: updatedPatient,
      workflowSteps,
      currentStage: nextStage || "complete",
      auditorVerdict:
        step.agentKey === "auditor"
          ? step.detail.structured_output.verdict
          : state.auditorVerdict,
      runComplete: !nextStage,
      specialistConsulted:
        state.specialistConsulted ||
        Boolean(step.patientPatch && step.patientPatch.specialistConsulted),
      selectedDetailId: step.id,
      sequenceSeed: step.stepNumber,
      runStartedAt: state.runStartedAt || Date.now(),
    };
  }

  function simulateCase(caseId) {
    let state = buildInitialState(caseId);
    while (!state.runComplete) {
      state = processNextStep(state);
    }
    return state;
  }

  const api = {
    mockCases: clone(mockCases),
    stageOrder: clone(stageOrder),
    stageLabelMap: clone(stageLabelMap),
    getCaseById,
    buildInitialState,
    processNextStep,
    simulateCase,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  globalScope.FlowBoardData = api;
})(typeof window !== "undefined" ? window : globalThis);
