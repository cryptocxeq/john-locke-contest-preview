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

const sectionNav = document.querySelector("[data-section-nav]");
if (sectionNav) {
    const picker = sectionNav.querySelector("details");
    const summary = picker.querySelector("summary");
    const reading = sectionNav.querySelector("[data-section-current]");
    const sections = [...sectionNav.querySelectorAll('a[href^="#"]')].map((link) => ({
        link,
        target: document.getElementById(link.hash.slice(1)),
    })).filter(({ target }) => target);
    let selected;
    let frame;
    const update = () => {
        frame = undefined;
        const anchorOffset = Number.parseFloat(getComputedStyle(sections[0].target).scrollMarginTop);
        const threshold = Math.max(sectionNav.getBoundingClientRect().bottom + 12, anchorOffset + 2);
        const current = sections.findLast(({ target }) => target.getBoundingClientRect().top <= threshold) ?? sections[0];
        if (selected === current) return;
        selected?.link.removeAttribute("aria-current");
        current.link.setAttribute("aria-current", "location");
        reading.textContent = current.link.textContent;
        reading.hidden = false;
        selected = current;
    };
    const queueUpdate = () => {
        if (frame === undefined) frame = requestAnimationFrame(update);
    };
    picker.addEventListener("click", (event) => {
        const link = event.target.closest("a");
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = sections.find((section) => section.link === link)?.target;
        if (!target) return;
        picker.open = false;
        target.tabIndex = -1;
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
    });
    picker.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && picker.open) {
            picker.open = false;
            summary.focus();
        }
    });
    document.addEventListener("click", (event) => {
        if (picker.open && !sectionNav.contains(event.target)) picker.open = false;
    });
    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", queueUpdate);
    window.addEventListener("hashchange", queueUpdate);
    update();
}

const directory = document.querySelector("#subject-directory");
if (directory) {
    const count = directory.querySelector("#subject-count");
    const controls = directory.querySelector(".subject-controls");
    const subjects = [...directory.querySelectorAll("[data-subject]")];
    const subjectLinks = directory.querySelectorAll("[data-subject-link]");
    const update = (moveFocus = false) => {
        const target = subjects.find((subject) => `#${subject.id}` === location.hash);
        for (const subject of subjects) {
            subject.hidden = subject !== target;
        }
        for (const link of subjectLinks) {
            if (link.dataset.subjectLink === target?.id) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        }
        const heading = target?.querySelector("h3");
        count.textContent = heading ? `Showing ${heading.textContent}` : "";
        controls.hidden = !target;
        if (moveFocus && heading) heading.focus({ preventScroll: true });
        if (moveFocus && location.hash === "#subject-directory") directory.querySelector("h2").focus({ preventScroll: true });
        const comparison = moveFocus && location.hash === "#compare" ? document.querySelector("#compare") : null;
        (target ?? comparison)?.scrollIntoView();
    };
    window.addEventListener("hashchange", () => update(true));
    directory.querySelector(".subject-nav").addEventListener("click", (event) => {
        const current = event.target.closest('a[aria-current="location"]');
        if (current && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) update(true);
    });
    update();
}

for (const checklist of document.querySelectorAll("[data-checklist]")) {
    const items = [...checklist.querySelectorAll('input[type="checkbox"]')];
    const status = checklist.querySelector(".check-progress");
    const showProgress = () => {
        const completed = items.filter((item) => item.checked).length;
        status.textContent = `${completed} of ${items.length} steps checked`;
    };
    status.hidden = false;
    checklist.addEventListener("change", showProgress);
    window.addEventListener("pageshow", showProgress);
    showProgress();
}

if (document.querySelector(".consultation-prep") && !location.hash) {
    const params = new URLSearchParams(location.search);
    const stage = params.get("offer") ?? params.get("stage");
    const target = document.getElementById("bring-" + stage);
    if (target && target.matches(".consultation-prep article")) {
        try {
            history.replaceState(null, "", "#" + target.id);
        } catch {
            location.hash = target.id;
        }
        target.scrollIntoView();
    }
}

const enquiryCopy = document.querySelector("[data-copy-enquiry]");
if (enquiryCopy && navigator.clipboard?.writeText) {
    const template = document.querySelector("[data-enquiry-template]");
    const status = document.querySelector("[data-copy-enquiry-status]");
    enquiryCopy.hidden = false;
    enquiryCopy.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(template.textContent.trim());
            status.textContent = "Template copied.";
        } catch {
            status.textContent = "Select the message above to copy it.";
        }
    });
}

