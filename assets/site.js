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

