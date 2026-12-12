(() => {
    const themeToggle = document.getElementById("theme-toggle");
    const root = document.documentElement;

    const updateThemeButton = () => {
        const dark = root.dataset.theme === "dark";
        themeToggle.setAttribute("aria-pressed", String(dark));
        themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`);
        themeToggle.querySelector(".theme-label").textContent = `${dark ? "Light" : "Dark"} theme`;
    };

    updateThemeButton();
    themeToggle.addEventListener("click", () => {
        const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = nextTheme;
        try {
            localStorage.setItem("student-theme", nextTheme);
        } catch (error) {
            // The chosen theme remains active for the current page.
        }
        updateThemeButton();
    });

    const modal = document.getElementById("confirmSelectedDeleteModal");
    const deleteTrigger = document.getElementById("delete-selected-trigger");
    if (modal && deleteTrigger) {
        const selectedNames = modal.querySelector("#selected-student-names");
        const selectedCount = modal.querySelector("#selected-student-count");
        const selectedCheckboxes = () =>
            Array.from(document.querySelectorAll('#delete-students-form input[name="ids"]:checked'));

        deleteTrigger.addEventListener("click", () => {
            const selected = selectedCheckboxes();
            selectedCount.textContent = String(selected.length);
            selectedNames.textContent = selected.map(checkbox => checkbox.dataset.studentName).join(", ");
        });
    }

    const deleteForm = document.getElementById("delete-students-form");
    if (deleteForm) {
        const deleteButton = document.getElementById("delete-selected-trigger");
        const checkboxes = deleteForm.querySelectorAll('input[name="ids"]');
        const refreshDeleteButton = () => {
            deleteButton.hidden = !deleteForm.querySelector('input[name="ids"]:checked');
        };
        checkboxes.forEach(checkbox => checkbox.addEventListener("change", refreshDeleteButton));
        deleteForm.addEventListener("submit", event => {
            if (!deleteForm.querySelector('input[name="ids"]:checked'))
                event.preventDefault();
        });
    }
})();
