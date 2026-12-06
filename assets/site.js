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

const directory = document.querySelector("#subject-directory");
if (directory) {
    const count = directory.querySelector("#subject-count");
    const reset = directory.querySelector("#all-subjects");
    const subjects = [...directory.querySelectorAll("[data-subject]")];
    const subjectLinks = directory.querySelectorAll("[data-subject-link]");
    const update = (moveFocus = false) => {
        const target = subjects.find((subject) => `#${subject.id}` === location.hash);
        for (const subject of subjects) {
            subject.hidden = Boolean(target && subject !== target);
        }
        for (const link of subjectLinks) {
            if (link.dataset.subjectLink === target?.id) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        }
        const heading = target?.querySelector("h3");
        count.textContent = heading ? `Showing ${heading.textContent}` : `${subjects.length} subjects`;
        reset.hidden = !target;
        if (moveFocus && heading) heading.focus({ preventScroll: true });
        if (moveFocus && location.hash === "#subject-directory") directory.querySelector("h2").focus({ preventScroll: true });
        const comparison = moveFocus && location.hash === "#compare" ? document.querySelector("#compare") : null;
        (target ?? comparison)?.scrollIntoView();
    };
    count.hidden = false;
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

