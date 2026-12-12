document.addEventListener("click", (event) => {
    for (const menu of document.querySelectorAll(".module-menu[open]")) {
        if (!menu.contains(event.target) || event.target.closest('a[href]'))
            menu.open = false;
    }
});
document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape")
        return;
    for (const menu of document.querySelectorAll(".module-menu[open]")) {
        menu.open = false;
        menu.querySelector("summary").focus();
    }
});
