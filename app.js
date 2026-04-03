(function startApp() {
  const data = window.FlowBoardData;

  if (!data) {
    throw new Error("FlowBoardData is required before app.js runs.");
  }

  const state = {
    appState: data.buildInitialState(data.mockCases[0].id),
    autoTimerId: null,
    delayMs: 1000,
    selectedAgentKey: null,
  };

  const elements = {
    caseSelector: document.getElementById("caseSelector"),
    stepModeButton: document.getElementById("stepModeButton"),
    autoModeButton: document.getElementById("autoModeButton"),
    stepButton: document.getElementById("stepButton"),
    autoPlayButton: document.getElementById("autoPlayButton"),
    replayButton: document.getElementById("replayButton"),
    resetButton: document.getElementById("resetButton"),
    delayRange: document.getElementById("delayRange"),
    delayValue: document.getElementById("delayValue"),
    patientStatePanel: document.getElementById("patientStatePanel"),
    detailPanel: document.getElementById("detailPanel"),
    traceList: document.getElementById("traceList"),
    boardStatus: document.getElementById("boardStatus"),
    patientToken: document.getElementById("patientToken"),
    flowBoard: document.getElementById("flowBoard"),
    flowLines: document.getElementById("flowLines"),
    stepsTakenValue: document.getElementById("stepsTakenValue"),
    specialistValue: document.getElementById("specialistValue"),
    currentStageValue: document.getElementById("currentStageValue"),
  };

  const nodeElements = {
    triage: document.getElementById("node-triage"),
    doctor: document.getElementById("node-doctor"),
    specialist: document.getElementById("node-specialist"),
    auditor: document.getElementById("node-auditor"),
  };

  const connectorConfig = [
    {
      key: "triage-doctor",
      from: "triage",
      to: "doctor",
      color: "#3a8abf",
      routeType: "primary",
    },
    {
      key: "doctor-auditor",
      from: "doctor",
      to: "auditor",
      color: "#5a62d6",
      routeType: "primary",
    },
    {
      key: "doctor-specialist",
      from: "doctor",
      to: "specialist",
      color: "#c5672d",
      routeType: "branch",
    },
    {
      key: "specialist-auditor",
      from: "specialist",
      to: "auditor",
      color: "#198b6f",
      routeType: "branch",
    },
  ];

  function stopAutoplay() {
    if (state.autoTimerId) {
      window.clearTimeout(state.autoTimerId);
      state.autoTimerId = null;
    }
    state.appState.isRunning = false;
  }

  function resetCase(caseId, options) {
    const settings = options || {};
    const preservedMode =
      typeof settings.isStepMode === "boolean"
        ? settings.isStepMode
        : state.appState.isStepMode;

    stopAutoplay();
    state.appState = data.buildInitialState(caseId || state.appState.selectedCaseId);
    state.appState.isStepMode = preservedMode;
    state.selectedAgentKey = null;
    render();
  }

  function setMode(isStepMode) {
    state.appState.isStepMode = isStepMode;
    if (isStepMode) {
      stopAutoplay();
    }
    render();
  }

  function selectCase(caseId) {
    resetCase(caseId, { isStepMode: state.appState.isStepMode });
  }

  function replayCase() {
    const caseId = state.appState.selectedCaseId;
    const isStepMode = state.appState.isStepMode;
    resetCase(caseId, { isStepMode });
    if (!isStepMode) {
      toggleAutoplay();
    }
  }

  function runSingleStep() {
    if (state.appState.runComplete) {
      stopAutoplay();
      render();
      return;
    }

    state.appState.isRunning = true;
    state.appState = data.processNextStep(state.appState);
    state.selectedAgentKey =
      state.appState.workflowSteps[state.appState.workflowSteps.length - 1]
        ?.agentKey || null;
    state.appState.isRunning = false;
    render();
  }

  function scheduleNextAutoplayStep() {
    if (state.appState.runComplete || state.appState.isStepMode) {
      stopAutoplay();
      render();
      return;
    }

    state.autoTimerId = window.setTimeout(function autoplayTick() {
      runSingleStep();
      if (!state.appState.runComplete && !state.appState.isStepMode) {
        scheduleNextAutoplayStep();
        return;
      }
      stopAutoplay();
      render();
    }, state.delayMs);
  }

  function toggleAutoplay() {
    if (state.autoTimerId) {
      stopAutoplay();
      render();
      return;
    }

    if (state.appState.runComplete) {
      replayCase();
      return;
    }

    state.appState.isStepMode = false;
    state.appState.isRunning = true;
    render();
    scheduleNextAutoplayStep();
  }

  function findStepById(stepId) {
    return state.appState.workflowSteps.find((step) => step.id === stepId) || null;
  }

  function findLatestStepByAgent(agentKey) {
    const matches = state.appState.workflowSteps.filter(
      (step) => step.agentKey === agentKey
    );
    return matches[matches.length - 1] || null;
  }

  function selectDetail(stepId, agentKey) {
    state.appState.selectedDetailId = stepId || null;
    state.selectedAgentKey = agentKey || null;
    render();
  }

  function getActiveNodeKey() {
    return state.appState.runComplete && state.appState.workflowSteps.length
      ? "auditor"
      : state.appState.currentStage;
  }

  function renderBoardStatus() {
    const activeNode = getActiveNodeKey();
    const activeLabel = data.stageLabelMap[activeNode] || "Auditor";
    const verdict = state.appState.auditorVerdict;
    const branchLabel = state.appState.patient.specialistRequested
      ? state.appState.patient.specialistConsulted
        ? "Specialist branch completed"
        : "Specialist branch live"
      : "Standard route active";

    elements.boardStatus.innerHTML = `
      <div class="board-status__primary">
        <span class="board-pill board-pill--live">Live Stage</span>
        <strong>${state.appState.patient.label} at ${activeLabel}</strong>
      </div>
      <div class="board-status__meta">
        <span class="board-pill board-pill--branch">${branchLabel}</span>
        <span class="board-pill board-pill--steps">Steps ${
          state.appState.workflowSteps.length
        }</span>
        ${
          verdict
            ? `<span class="verdict-badge verdict-badge--spotlight" data-verdict="${verdict}">${verdict}</span>`
            : ""
        }
      </div>
    `;
  }

  function buildCaseSelector() {
    elements.caseSelector.innerHTML = "";

    data.mockCases.forEach(function renderCaseCard(mockCase) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "case-card";
      button.setAttribute(
        "aria-pressed",
        String(mockCase.id === state.appState.selectedCaseId)
      );
      if (mockCase.id === state.appState.selectedCaseId) {
        button.classList.add("is-selected");
      }

      button.innerHTML = `
        <span class="case-card__eyebrow">${mockCase.tags.join(" • ")}</span>
        <strong class="case-card__title">${mockCase.title}</strong>
        <div class="case-card__meta">
          Age ${mockCase.age} • ${mockCase.chiefComplaint}
        </div>
        <div class="mini-list">
          Expected path: ${mockCase.expectedPath.join(" → ")}
        </div>
      `;
      button.addEventListener("click", function handleCaseSelect() {
        selectCase(mockCase.id);
      });
      elements.caseSelector.appendChild(button);
    });
  }

  function renderPatientState() {
    const currentCase = data.getCaseById(state.appState.selectedCaseId);
    const verdict = state.appState.auditorVerdict;
    const specialistStatus = state.appState.specialistConsulted ? "Yes" : "No";
    const branchStatus = state.appState.patient.specialistRequested
      ? state.appState.specialistConsulted
        ? "Consult completed"
        : "Queued"
      : "Not requested";
    const currentStageLabel =
      data.stageLabelMap[state.appState.currentStage] || "Complete";

    elements.patientStatePanel.innerHTML = `
      <div class="state-grid">
        <section class="state-card">
          <h3>Patient Snapshot</h3>
          <p><strong>${currentCase.title}</strong>, age ${currentCase.age}</p>
          <p>${currentCase.chiefComplaint}</p>
          <div class="pill-row">
            <span class="pill">${summarizeVitals(currentCase.vitals)}</span>
          </div>
        </section>
        <section class="state-card">
          <h3>Workflow State</h3>
          <div class="pill-row">
            <span class="pill">Stage: ${currentStageLabel}</span>
            <span class="pill subtle">Step mode: ${
              state.appState.isStepMode ? "On" : "Off"
            }</span>
            <span class="pill subtle">Specialist branch: ${branchStatus}</span>
            <span class="pill subtle">Run complete: ${
              state.appState.runComplete ? "Yes" : "No"
            }</span>
          </div>
        </section>
      </div>

      <section class="state-card">
        <h3>Nurse Note</h3>
        <p>${currentCase.nurseNote}</p>
      </section>

      <section class="state-card">
        <h3>Intentionally Incomplete Details</h3>
        <div class="pill-row">
          ${currentCase.incompleteDetails
            .map(function mapDetail(detail) {
              return `<span class="pill subtle">${detail}</span>`;
            })
            .join("")}
        </div>
      </section>

      <section class="state-card">
        <h3>Expected Rough Path</h3>
        <p>${currentCase.expectedPath.join(" → ")}</p>
        <p>Specialist consulted: ${specialistStatus}</p>
      </section>

      <section class="state-card verdict-card ${
        verdict ? "is-final" : "is-pending"
      }" ${verdict ? `data-verdict="${verdict}"` : ""}>
        <div class="verdict-card__header">
          <div>
            <p class="detail-kicker">Auditor Verdict</p>
            <h3>${verdict || "Awaiting audit"}</h3>
          </div>
          ${
            verdict
              ? `<span class="verdict-badge verdict-badge--spotlight" data-verdict="${verdict}">${verdict}</span>`
              : '<span class="pill subtle">Awaiting audit</span>'
          }
        </div>
        <p class="verdict-card__copy">${
          state.appState.patient.auditorExplanation ||
          "The auditor will score the fictional handoff chain once the run finishes."
        }</p>
        <div class="pill-row">
          <span class="pill subtle">Workflow trace reviewed</span>
          <span class="pill">Steps ${state.appState.workflowSteps.length}</span>
        </div>
      </section>
    `;

    elements.stepsTakenValue.textContent = String(state.appState.workflowSteps.length);
    elements.specialistValue.textContent = specialistStatus;
    elements.currentStageValue.textContent =
      data.stageLabelMap[state.appState.currentStage] || "Complete";
  }

  function renderDetailPanel() {
    const selectedStep =
      findStepById(state.appState.selectedDetailId) ||
      findLatestStepByAgent(state.selectedAgentKey);

    if (!selectedStep) {
      elements.detailPanel.className = "detail-panel empty-state";
      elements.detailPanel.textContent =
        "Select a completed step to inspect its structured output.";
      return;
    }

    elements.detailPanel.className = "detail-panel";
    elements.detailPanel.innerHTML = `
      <section class="detail-card detail-card--hero" data-agent="${selectedStep.agentKey}">
        <div class="detail-hero">
          <div>
            <p class="detail-kicker">Selected Step</p>
            <h3>${selectedStep.agent}</h3>
          </div>
          ${
            selectedStep.agentKey === "auditor" && state.appState.auditorVerdict
              ? `<span class="verdict-badge verdict-badge--spotlight" data-verdict="${state.appState.auditorVerdict}">${state.appState.auditorVerdict}</span>`
              : `<span class="pill">${formatStageName(selectedStep.nextRoute || "complete")}</span>`
          }
        </div>
        <div class="pill-row">
          <span class="pill">${selectedStep.marker}</span>
          <span class="pill subtle">${selectedStep.timestamp}</span>
        </div>
      </section>

      <section class="detail-card detail-grid detail-grid--fields">
        <div class="detail-field">
          <span class="detail-label">Input Summary</span>
          <p>${selectedStep.inputSummary}</p>
        </div>
        <div class="detail-field">
          <span class="detail-label">Reasoning Summary</span>
          <p>${selectedStep.detail.reasoning_summary}</p>
        </div>
        <div class="detail-field">
          <span class="detail-label">Decision</span>
          <p>${selectedStep.detail.decision}</p>
        </div>
        <div class="detail-field">
          <span class="detail-label">Next Route</span>
          <p>${selectedStep.detail.next_route}</p>
        </div>
        <div class="detail-field detail-field--wide">
          <span class="detail-label">Notes</span>
          <p>${selectedStep.detail.notes}</p>
        </div>
      </section>

      <section class="detail-card">
        <div class="detail-section-head">
          <span class="detail-label">Received State</span>
        </div>
        <pre class="detail-json detail-json--compact">${formatJson(
          selectedStep.detail.received_state
        )}</pre>
      </section>

      <section class="detail-card">
        <h3>Structured Output</h3>
        <pre class="detail-json">${formatJson(selectedStep.detail)}</pre>
      </section>
    `;
  }

  function renderTrace() {
    if (!state.appState.workflowSteps.length) {
      elements.traceList.className = "trace-list empty-state";
      elements.traceList.textContent = "Run a case to generate the workflow trace.";
      return;
    }

    elements.traceList.className = "trace-list";
    elements.traceList.innerHTML = "";

    state.appState.workflowSteps.forEach(function renderTraceItem(step) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "trace-item";
      button.dataset.agent = step.agentKey;
      button.setAttribute(
        "aria-pressed",
        String(step.id === state.appState.selectedDetailId)
      );
      if (step.id === state.appState.selectedDetailId) {
        button.classList.add("is-selected");
      }
      button.innerHTML = `
        <div class="trace-index">
          <span class="trace-step">Step ${step.stepNumber}</span>
          <span class="trace-seq">${step.marker}</span>
        </div>
        <div class="trace-content">
          <div class="trace-header">
            <div>
              <strong>${step.agent}</strong>
              <div class="trace-meta">${step.timestamp}</div>
            </div>
            <div class="trace-badges">
              ${
                step.id === state.appState.selectedDetailId
                  ? '<span class="trace-selected">Selected</span>'
                  : ""
              }
              <span class="trace-route">${
                step.agentKey === "auditor"
                  ? "Final review"
                  : `Next: ${formatStageName(step.nextRoute)}`
              }</span>
              ${
                step.agentKey === "auditor" && state.appState.auditorVerdict
                  ? `<span class="verdict-badge" data-verdict="${state.appState.auditorVerdict}">${state.appState.auditorVerdict}</span>`
                  : ""
              }
            </div>
          </div>
          <div class="trace-body">
            <div class="trace-brief">
              <span class="trace-label">Input</span>
              <p>${step.inputSummary}</p>
            </div>
            <div class="trace-brief">
              <span class="trace-label">Action</span>
              <p>${step.actionDecision}</p>
            </div>
            <div class="trace-brief">
              <span class="trace-label">Output</span>
              <p>${step.outputSummary}</p>
            </div>
          </div>
        </div>
      `;

      button.addEventListener("click", function handleTraceClick() {
        selectDetail(step.id, step.agentKey);
      });
      elements.traceList.appendChild(button);
    });
  }

  function renderNodes() {
    const activeNode = getActiveNodeKey();
    const selectedStep =
      findStepById(state.appState.selectedDetailId) ||
      findLatestStepByAgent(state.selectedAgentKey);

    Object.keys(nodeElements).forEach(function renderNode(agentKey) {
      const node = nodeElements[agentKey];
      const latestStep = findLatestStepByAgent(agentKey);
      const shouldShowBranch =
        agentKey !== "specialist" || state.appState.patient.specialistRequested;

      node.classList.toggle("is-active", activeNode === agentKey);
      node.classList.toggle("is-complete", Boolean(latestStep));
      node.classList.toggle("is-selected", selectedStep?.agentKey === agentKey);
      node.classList.toggle("is-branch-live", shouldShowBranch);
      node.classList.toggle(
        "has-final-verdict",
        agentKey === "auditor" && Boolean(state.appState.auditorVerdict)
      );
      if (activeNode === agentKey) {
        node.setAttribute("aria-current", "step");
      } else {
        node.removeAttribute("aria-current");
      }
      if (agentKey === "auditor" && state.appState.auditorVerdict) {
        node.dataset.verdict = state.appState.auditorVerdict;
      } else {
        delete node.dataset.verdict;
      }

      const summary = latestStep
        ? latestStep.outputSummary
        : agentKey === "specialist"
          ? "Optional branch stays dim until doctor requests it."
          : defaultNodeSummary(agentKey);

      const eyebrow = latestStep
        ? `${latestStep.marker} • completed`
        : node.dataset.node === "specialist"
          ? "Optional Branch"
          : `Stage ${data.stageOrder.indexOf(agentKey) + 1}`;
      const status = getNodeStatus(agentKey, latestStep, activeNode);

      node.querySelector(".agent-card__eyebrow").textContent = eyebrow;
      node.querySelector(".agent-card__status").textContent = status;
      node.querySelector(".agent-card__summary").textContent = summary;
    });
  }

  function renderFlowLines() {
    const boardRect = elements.flowBoard.getBoundingClientRect();
    const completedPairs = new Set();

    state.appState.workflowSteps.forEach(function mapPair(step, index) {
      const nextStep = state.appState.workflowSteps[index + 1];
      if (nextStep) {
        completedPairs.add(`${step.agentKey}-${nextStep.agentKey}`);
      }
    });

    const activePair = state.appState.workflowSteps.length
      ? `${state.appState.workflowSteps[state.appState.workflowSteps.length - 1].agentKey}-${state.appState.currentStage}`
      : null;

    elements.flowLines.innerHTML = connectorConfig
      .map(function buildPath(config) {
        const fromRect = nodeElements[config.from].getBoundingClientRect();
        const toRect = nodeElements[config.to].getBoundingClientRect();
        const from = centerPoint(fromRect, boardRect);
        const to = centerPoint(toRect, boardRect);
        const path = buildConnectorPath(config.from, config.to, from, to);
        const classes = ["flow-path"];
        const relationKey = `${config.from}-${config.to}`;
        const isAvailable =
          config.key === "doctor-specialist"
            ? Boolean(state.appState.patient.specialistRequested)
            : true;

        if (isAvailable) {
          classes.push("is-available");
        }
        classes.push(
          config.routeType === "branch" ? "is-branch-route" : "is-primary-route"
        );
        if (completedPairs.has(relationKey) || activePair === relationKey) {
          classes.push("is-active");
        }

        return `<path class="${classes.join(" ")}" d="${path}" stroke="${config.color}" />`;
      })
      .join("");
  }

  function positionPatientToken() {
    const boardRect = elements.flowBoard.getBoundingClientRect();
    const tokenStage = getActiveNodeKey();
    const targetNode = nodeElements[tokenStage] || nodeElements.triage;
    const nodeRect = targetNode.getBoundingClientRect();
    const offsetX = nodeRect.left - boardRect.left + 14;
    const offsetY = nodeRect.top - boardRect.top - 58;
    const label =
      state.appState.workflowSteps.length === 0
        ? `${state.appState.patient.label} queued`
        : `${state.appState.patient.label} at ${
            data.stageLabelMap[tokenStage] || "Auditor"
          }`;
    const tokenMeta =
      state.appState.workflowSteps.length === 0
        ? "Ready for first step"
        : tokenStage === "specialist"
          ? "Specialist branch engaged"
          : tokenStage === "auditor" && state.appState.patient.specialistConsulted
            ? "Branch path completed"
            : `Tracking ${data.stageLabelMap[tokenStage] || "Auditor"}`;

    elements.patientToken.style.transform = `translate(${Math.max(
      12,
      offsetX
    )}px, ${Math.max(12, offsetY)}px)`;
    elements.patientToken.dataset.stage = tokenStage;
    elements.patientToken.querySelector(".patient-token__label").textContent = label;
    elements.patientToken.querySelector(".patient-token__meta").textContent = tokenMeta;
  }

  function renderControls() {
    elements.stepModeButton.classList.toggle("is-active", state.appState.isStepMode);
    elements.autoModeButton.classList.toggle("is-active", !state.appState.isStepMode);
    elements.stepModeButton.setAttribute(
      "aria-pressed",
      String(state.appState.isStepMode)
    );
    elements.autoModeButton.setAttribute(
      "aria-pressed",
      String(!state.appState.isStepMode)
    );
    elements.stepButton.disabled = !state.appState.isStepMode || state.appState.runComplete;
    elements.autoPlayButton.textContent = state.autoTimerId ? "Pause" : "Auto Play";
    elements.autoModeButton.disabled = Boolean(state.autoTimerId);
    elements.stepModeButton.disabled = Boolean(state.autoTimerId);
  }

  function render() {
    buildCaseSelector();
    renderControls();
    renderBoardStatus();
    renderPatientState();
    renderTrace();
    renderDetailPanel();
    renderNodes();
    window.requestAnimationFrame(function afterLayout() {
      renderFlowLines();
      positionPatientToken();
    });
  }

  function defaultNodeSummary(agentKey) {
    const copy = {
      triage: "Assign acuity and summarize the patient for doctor handoff.",
      doctor: "Review triage output and decide whether to branch.",
      specialist: "Optional consult used only when the doctor triggers it.",
      auditor: "Review the full chain and issue a final toy verdict.",
    };

    return copy[agentKey];
  }

  function getNodeStatus(agentKey, latestStep, activeNode) {
    if (agentKey === "auditor" && state.appState.auditorVerdict) {
      return state.appState.auditorVerdict;
    }
    if (agentKey === activeNode) {
      return "Live now";
    }
    if (latestStep) {
      return "Completed";
    }
    if (agentKey === "specialist" && state.appState.patient.specialistRequested) {
      return "Branch live";
    }
    if (agentKey === "specialist") {
      return "Optional";
    }
    return "Queued";
  }

  function formatStageName(stageKey) {
    if (!stageKey) {
      return "Complete";
    }

    return data.stageLabelMap[stageKey] || stageKey;
  }

  function summarizeVitals(vitals) {
    return `HR ${vitals.heartRate} • BP ${vitals.bloodPressure} • SpO2 ${vitals.oxygenSaturation} • Temp ${vitals.temperature}`;
  }

  function formatJson(value) {
    return JSON.stringify(value, null, 2);
  }

  function centerPoint(rect, parentRect) {
    return {
      x: rect.left - parentRect.left + rect.width / 2,
      y: rect.top - parentRect.top + rect.height / 2,
    };
  }

  function buildConnectorPath(fromKey, toKey, from, to) {
    if (fromKey === "doctor" && toKey === "specialist") {
      const midY = from.y + 42;
      return `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;
    }

    if (fromKey === "specialist" && toKey === "auditor") {
      const controlX = (from.x + to.x) / 2;
      return `M ${from.x} ${from.y} C ${controlX} ${from.y}, ${controlX} ${to.y}, ${to.x} ${to.y}`;
    }

    const controlX = (from.x + to.x) / 2;
    return `M ${from.x} ${from.y} C ${controlX} ${from.y}, ${controlX} ${to.y}, ${to.x} ${to.y}`;
  }

  function bindEvents() {
    elements.stepModeButton.addEventListener("click", function handleStepMode() {
      setMode(true);
    });

    elements.autoModeButton.addEventListener("click", function handleAutoMode() {
      setMode(false);
    });

    elements.stepButton.addEventListener("click", function handleStep() {
      runSingleStep();
    });

    elements.autoPlayButton.addEventListener("click", function handleAutoPlay() {
      toggleAutoplay();
    });

    elements.resetButton.addEventListener("click", function handleReset() {
      resetCase(state.appState.selectedCaseId);
    });

    elements.replayButton.addEventListener("click", function handleReplay() {
      replayCase();
    });

    elements.delayRange.addEventListener("input", function handleDelay(event) {
      state.delayMs = Number(event.target.value);
      elements.delayValue.textContent = `${state.delayMs} ms`;
    });

    Object.keys(nodeElements).forEach(function attachNodeClick(agentKey) {
      nodeElements[agentKey].addEventListener("click", function handleNodeClick() {
        const latestStep = findLatestStepByAgent(agentKey);
        if (latestStep) {
          selectDetail(latestStep.id, agentKey);
          return;
        }
        state.selectedAgentKey = agentKey;
        render();
      });
    });

    window.addEventListener("resize", function handleResize() {
      render();
    });
  }

  bindEvents();
  render();
})();
