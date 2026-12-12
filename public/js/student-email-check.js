(() => {
    const studentEmailFormat = /^[A-Za-z0-9._+-]+-[A-Za-z]{2}[0-9]{2}@student\.xyz\.edu\.my$/i;
    const malaysianPhoneFormat = /^(?:01[02-9]\d{7}|011\d{8})$/;
    const emailInput = document.getElementById("email");
    const emailAvailability = document.getElementById("emailAvailability");
    const nameInput = document.getElementById("name");
    const addressInput = document.getElementById("address");
    const cityInput = document.getElementById("city");
    const stateInput = document.getElementById("state");
    const phoneInput = document.getElementById("phone");
    const phoneAvailability = document.getElementById("phoneAvailability");
    const form = emailInput.form;
    let emailRequestId = 0;
    let phoneRequestId = 0;
    let availableEmail = null;
    let availablePhone = null;
    let submitPending = false;

    const checkEmail = async () => {
        const email = emailInput.value.trim();
        const currentRequestId = ++emailRequestId;
        availableEmail = null;

        if (!email) {
            emailAvailability.textContent = "";
            return false;
        }

        if (!emailInput.validity.valid || !studentEmailFormat.test(email)) {
            emailAvailability.className = "form-text text-danger";
            emailAvailability.textContent = "Use format name-AB12@student.xyz.edu.my.";
            return false;
        }

        emailAvailability.className = "form-text text-muted";
        emailAvailability.textContent = "Checking email...";

        const params = new URLSearchParams({email});
        if (emailInput.dataset.studentId)
            params.set("excludeId", emailInput.dataset.studentId);

        try {
            const response = await fetch(`/students/check-email?${params}`);
            const result = await response.json();
            if (currentRequestId !== emailRequestId)
                return false;
            if (!response.ok) {
                emailAvailability.className = "form-text text-danger";
                emailAvailability.textContent = result.message || "Could not verify email availability.";
                return false;
            }

            if (result.exists) {
                emailAvailability.className = "form-text text-danger";
                emailAvailability.textContent = "A student with this email already exists.";
                return false;
            }

            availableEmail = email.toLowerCase();
            emailAvailability.className = "form-text text-success";
            emailAvailability.textContent = "Email is available.";
            return true;
        } catch (error) {
            if (currentRequestId === emailRequestId) {
                emailAvailability.className = "form-text text-danger";
                emailAvailability.textContent = "Could not verify email availability. Try again.";
            }
            return false;
        }
    };

    const checkPhone = async () => {
        const phone = phoneInput.value.trim();
        const currentRequestId = ++phoneRequestId;
        availablePhone = null;

        if (!phone) {
            phoneAvailability.textContent = "";
            return false;
        }

        if (!phoneInput.validity.valid || !malaysianPhoneFormat.test(phone)) {
            phoneAvailability.className = "form-text text-danger";
            phoneAvailability.textContent = "Enter a Malaysian mobile number as 01XXXXXXXX or 011XXXXXXXX using digits only.";
            return false;
        }

        phoneAvailability.className = "form-text text-muted";
        phoneAvailability.textContent = "Checking phone number...";

        const params = new URLSearchParams({phone});
        if (phoneInput.dataset.studentId)
            params.set("excludeId", phoneInput.dataset.studentId);

        try {
            const response = await fetch(`/students/check-phone?${params}`);
            const result = await response.json();
            if (currentRequestId !== phoneRequestId)
                return false;
            if (!response.ok) {
                phoneAvailability.className = "form-text text-danger";
                phoneAvailability.textContent = result.message || "Could not verify phone availability.";
                return false;
            }

            if (result.exists) {
                phoneAvailability.className = "form-text text-danger";
                phoneAvailability.textContent = "A student with this phone number already exists.";
                return false;
            }

            availablePhone = phone;
            phoneAvailability.className = "form-text text-success";
            phoneAvailability.textContent = "Phone number is available.";
            return true;
        } catch (error) {
            if (currentRequestId === phoneRequestId) {
                phoneAvailability.className = "form-text text-danger";
                phoneAvailability.textContent = "Could not verify phone availability. Try again.";
            }
            return false;
        }
    };

    const forceUppercase = input => {
        const uppercaseValue = input.value.toUpperCase();
        if (uppercaseValue !== input.value)
            input.value = uppercaseValue;

        input.addEventListener("input", () => {
            const cursorPosition = input.selectionStart;
            const uppercaseInputValue = input.value.toUpperCase();
            if (uppercaseInputValue !== input.value) {
                input.value = uppercaseInputValue;
                if (typeof cursorPosition === "number")
                    input.setSelectionRange(cursorPosition, cursorPosition);
            }
        });
    };

    [nameInput, addressInput, cityInput].forEach(forceUppercase);
    stateInput.value = stateInput.value.toUpperCase();
    stateInput.addEventListener("change", () => {
        stateInput.value = stateInput.value.toUpperCase();
    });

    emailInput.addEventListener("input", () => {
        const cursorPosition = emailInput.selectionStart;
        const lowercaseEmail = emailInput.value.toLowerCase();
        if (lowercaseEmail !== emailInput.value) {
            emailInput.value = lowercaseEmail;
            if (typeof cursorPosition === "number")
                emailInput.setSelectionRange(cursorPosition, cursorPosition);
        }
        emailRequestId++;
        availableEmail = null;
        emailAvailability.textContent = "";
    });
    emailInput.addEventListener("blur", checkEmail);
    phoneInput.addEventListener("input", () => {
        phoneRequestId++;
        availablePhone = null;
        phoneAvailability.textContent = "";
    });
    phoneInput.addEventListener("blur", checkPhone);
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (submitPending)
            return;
        submitPending = true;

        const email = emailInput.value.trim().toLowerCase();
        const emailIsAvailable = availableEmail === email || await checkEmail();
        if (!emailIsAvailable) {
            submitPending = false;
            return;
        }

        const phone = phoneInput.value.trim();
        const phoneIsAvailable = availablePhone === phone || await checkPhone();
        if (!phoneIsAvailable) {
            submitPending = false;
            return;
        }

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        submitButton.textContent = "Saving...";
        form.submit();
    });
})();
