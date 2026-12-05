"use strict";

const menu = document.querySelector(".menu-button");
if (menu) {
    const navigation = document.querySelector("#site-navigation");
    const compact = window.matchMedia("(max-width: 780px)");
    const toggle = (open) => menu.setAttribute("aria-expanded", String(open));
    const sync = () => {
        menu.hidden = !compact.matches;
        toggle(false);
    };
    menu.addEventListener("click", () => toggle(menu.getAttribute("aria-expanded") !== "true"));
    navigation.addEventListener("click", (event) => {
        if (compact.matches && event.target.closest("a")) toggle(false);
    });
    document.querySelector(".masthead").addEventListener("keydown", (event) => {
        if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
            toggle(false);
            menu.focus();
        }
    });
    compact.addEventListener("change", sync);
    sync();
}

const directory = document.querySelector("#subject-filter");
if (directory) {
    const filter = directory.querySelector("select");
    const count = directory.querySelector("#subject-count");
    const subjects = [...document.querySelectorAll("[data-subject]")];
    const update = () => {
        for (const subject of subjects) subject.hidden = Boolean(filter.value && subject.dataset.subject !== filter.value);
        count.textContent = filter.value ? "1 subject" : `${subjects.length} subjects`;
    };
    const matchAnchor = () => {
        const anchor = window.location.hash.slice(1);
        if (subjects.some((subject) => subject.id === anchor)) {
            filter.value = anchor;
            update();
            document.getElementById(anchor).scrollIntoView();
        }
    };
    directory.hidden = false;
    filter.addEventListener("change", () => {
        update();
        const base = window.location.href.split("#")[0];
        try {
            window.history.replaceState(null, "", filter.value ? `${base}#${filter.value}` : base);
        } catch {
            // The filter still works in offline browsers that restrict History on file URLs.
        }
    });
    window.addEventListener("hashchange", matchAnchor);
    matchAnchor();
}

const intake = document.querySelector("#intake");
if (intake) {
    const field = (name) => intake.elements.namedItem(name);
    const { role, stage, goal, deadline, details, delivery, email, message } = Object.fromEntries(
        ["role", "stage", "goal", "deadline", "details", "delivery", "email", "message"].map((name) => [name, field(name)])
    );
    const replyPanel = document.querySelector("#reply-panel");
    const copyPanel = document.querySelector("#copy-panel");
    const status = document.querySelector("#form-status");
    const recommendation = document.querySelector("#recommendation");
    const example = document.querySelector("#recommendation-link");
    const deadlineField = document.querySelector("#deadline-field");
    const detailsLabel = document.querySelector("#details-label");
    const displayLabel = (select) => select.selectedOptions[0]?.textContent ?? "";

    const offers = {
        practice: ["Try a practice question", "../subjects/index.html#compare", "See a worked comparison"],
        planning: ["Essay Coaching Programme", "../services/index.html#coaching", "See the programme scope"],
        schedule: ["Essay Coaching Programme", "../services/index.html#coaching", "See the proposed meeting and review schedule"],
        teaching: ["Essay preparation resources", "../resources/index.html", "View the pilot guides"],
        question: ["Question and Argument Clinic", "../services/index.html#question-clinic", "See how the clinic works"],
        evidence: ["Question and Argument Clinic", "../subjects/index.html#compare", "See how to test your evidence"],
        argument: ["Student Draft Review", "../services/index.html#draft-review", "See the review scope"],
        written: ["Student Draft Review", "../services/index.html#feedback", "See a sample written review"],
        checks: ["Entry checklist", "../dates-and-entry/index.html#checklist", "Check the submission steps"],
        timing: ["Entry rules", "../dates-and-entry/index.html#rules", "Open the rules summary"],
        interview: ["Invitation-specific practice", "../index.html#faq", "Read about interviews"],
    };
    const stages = {
        exploring: {
            goals: [["practice", "Try a practice exercise"], ["planning", "Plan the writing schedule"]],
            prompt: "Which subject interests you?",
        },
        question: {
            goals: [["question", "Choose between questions"], ["evidence", "Test an idea against the evidence"], ["planning", "Build an ongoing coaching plan"]],
            prompt: "Which questions or sources have you considered?",
        },
        draft: {
            goals: [["argument", "Discuss the argument in a live review"], ["written", "Get written feedback on my draft"], ["planning", "Plan ongoing coaching"]],
            prompt: "What have you drafted, and what would you like feedback on?",
        },
        submission: {
            goals: [["checks", "Check the entry steps"], ["timing", "Check word count, citations or format"]],
            prompt: "Which part of the submission is unclear?",
        },
        interview: {
            goals: [["interview", "Practise explaining my research and reasoning"], ["timing", "Understand the instructions in the invitation"]],
            prompt: "What does the invitation ask you to prepare?",
        },
    };
    let editedMessage = false;

    const updateMessage = (force = false) => {
        if (editedMessage && !force) return;
        const lines = [
            "Hello, I’m interested in a free first consultation for John Locke essay preparation.",
            "",
            `Enquiring as: ${displayLabel(role)}`,
            `Stage: ${displayLabel(stage)}`,
            `Goal: ${displayLabel(goal)}`,
        ];
        if (!deadline.disabled && deadline.value) lines.push(`Deadline or interview date: ${deadline.value}`);
        if (details.value.trim()) lines.push("", details.value.trim());
        message.value = lines.join("\n");
        editedMessage = false;
    };
    const updateRecommendation = () => {
        const [name, url, label] = offers[goal.value];
        recommendation.textContent = name;
        example.href = url;
        example.textContent = label;
        updateMessage();
    };
    const updateStage = (preferred = goal.value) => {
        const config = stages[stage.value];
        const choices = [...config.goals];
        if (role.value === "parent" && stage.value === "exploring") {
            choices.unshift(["schedule", "Check whether the schedule is realistic"]);
        }
        if (role.value === "teacher" && stage.value === "exploring") {
            choices.unshift(["teaching", "Find preparation material to share"]);
        }
        const goals = choices.map(([value, label]) => {
            if (role.value === "parent" && value === "planning") label = "Discuss schedule and coaching options";
            if (role.value === "parent" && value === "written") label = "Compare written feedback and turnaround";
            if (role.value === "teacher" && value === "practice") label = "Find a practice exercise to share";
            return new Option(label, value);
        });
        goal.replaceChildren(...goals);
        if (goals.some((option) => option.value === preferred)) goal.value = preferred;
        detailsLabel.firstChild.textContent = `${config.prompt} `;
        deadline.disabled = !["draft", "submission", "interview"].includes(stage.value);
        deadlineField.hidden = deadline.disabled;
        updateRecommendation();
    };
    const updateDelivery = () => {
        const copying = delivery.value === "copy";
        replyPanel.hidden = copying;
        copyPanel.hidden = !copying;
        email.disabled = copying;
        status.textContent = "";
        if (copying) updateMessage();
    };

    const params = new URLSearchParams(window.location.search);
    const prefill = {
        question: ["question", "question"],
        draft: ["draft", "written"],
        coaching: ["exploring", "planning"],
    };
    const queryOffer = params.get("offer");
    const incoming = Object.hasOwn(prefill, queryOffer) ? prefill[queryOffer] : null;
    if (incoming) stage.value = incoming[0];
    else if (Object.hasOwn(stages, params.get("stage"))) stage.value = params.get("stage");
    updateStage(incoming?.[1]);
    updateDelivery();
    intake.hidden = false;

    role.addEventListener("change", () => updateStage());
    stage.addEventListener("change", () => updateStage());
    goal.addEventListener("change", updateRecommendation);
    deadline.addEventListener("change", () => updateMessage());
    details.addEventListener("input", () => updateMessage());
    message.addEventListener("input", () => { editedMessage = true; });
    for (const option of delivery) option.addEventListener("change", updateDelivery);
    intake.addEventListener("submit", (event) => {
        event.preventDefault();
        if (delivery.value === "reply") status.textContent = "Your preview request passed validation. No enquiry was sent or saved.";
    });
    document.querySelector("#refresh-message").addEventListener("click", () => {
        updateMessage(true);
        status.textContent = "Message refreshed from your answers.";
    });
    document.querySelector("#copy-message").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(message.value);
            status.textContent = "Message copied.";
        } catch {
            message.focus();
            message.select();
            status.textContent = "Message selected. Use your device’s Copy command.";
        }
    });
}
