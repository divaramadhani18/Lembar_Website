// ===== Auth: login & register =====
// Proses register dan login terhubung ke REST API backend menggunakan fetch.

// Tombol "Tampilkan/Sembunyikan" di semua field kata sandi.
// Atribut data-toggle-password berisi id input yang mau diganti tipenya.
document.querySelectorAll("[data-toggle-password]").forEach((button) => {
    button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.togglePassword);
        if (!input) return;

        const showing = input.type === "text";
        input.type = showing ? "password" : "text";
        button.textContent = showing ? "Tampilkan" : "Sembunyikan";
        button.setAttribute("aria-pressed", !showing);
    });
});

// Dipakai register & login: tandai field error + isi pesan di bawahnya.
function setFieldError(input, message) {
    const field = input.closest(".auth-field");
    const errorText = field.querySelector(".field-error");

    field.classList.toggle("has-error", Boolean(message));
    errorText.textContent = message || "";
}

const registerForm = document.getElementById("register-form");

if (registerForm) {
    const nameInput = document.getElementById("register-name");
    const emailInput = document.getElementById("register-email");
    const passwordInput = document.getElementById("register-password");
    const confirmInput = document.getElementById("register-confirm");
    const matchIndicator = document.getElementById("password-match");
    const successBox = document.getElementById("auth-success");

    function updateMatchIndicator() {
        if (!confirmInput.value) {
            matchIndicator.textContent = "";
            matchIndicator.className = "match-indicator";
            return;
        }

        const match = passwordInput.value === confirmInput.value;

        matchIndicator.textContent = match ? "Cocok" : "Tidak cocok";
        matchIndicator.className = `match-indicator ${match ? "is-match" : "is-not-match"}`;
    }

    [nameInput, emailInput, passwordInput, confirmInput].forEach((input) => {
        input.addEventListener("input", () => {
            setFieldError(input, "");
            successBox.hidden = true;

            if (input === passwordInput || input === confirmInput) {
                updateMatchIndicator();
            }
        });
    });

    
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirm = confirmInput.value;

        let firstInvalid = null;

        function check(input, isValid, message) {
            setFieldError(input, isValid ? "" : message);
            if (!isValid && !firstInvalid) firstInvalid = input;
            return isValid;
        }

        const nameValid = check(
            nameInput,
            name.length >= 3,
            "Nama lengkap wajib diisi (minimal 3 karakter)."
        );

        const emailValid = check(
            emailInput,
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
            "Alamat email belum valid."
        );

        const passwordValid = check(
            passwordInput,
            password.length >= 8,
            "Kata sandi minimal 8 karakter."
        );

        const confirmValid = check(
            confirmInput,
            confirm !== "" && confirm === password,
            "Konfirmasi kata sandi belum cocok."
        );

        updateMatchIndicator();

        if (!nameValid || !emailValid || !passwordValid || !confirmValid) {
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        try {
            // Kirim data pendaftaran ke backend
            const result = await apiRequest("/auth/register", {
                method: "POST",
                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })
            });

            successBox.textContent =
                result.message || "Pendaftaran berhasil! Silakan masuk.";
            successBox.hidden = false;

            registerForm.reset();
            updateMatchIndicator();

        } catch (error) {
            successBox.textContent = error.message;
            successBox.hidden = false;
        }
    });

}

const loginForm = document.getElementById("login-form");

if (loginForm) {
    const emailInput = document.getElementById("login-email");
    const passwordInput = document.getElementById("login-password");
    const successBox = document.getElementById("auth-success");
    const errorBanner = document.getElementById("login-error-banner");
    const emailValidIndicator = document.getElementById("login-email-valid");

    function updateEmailValidIndicator() {
        if (!emailValidIndicator) return;

        const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim());

        emailValidIndicator.textContent = valid ? "Valid" : "";
        emailValidIndicator.className = valid ? "match-indicator is-match" : "match-indicator";
    }

    [emailInput, passwordInput].forEach((input) => {
        input.addEventListener("input", () => {
            setFieldError(input, "");
            successBox.hidden = true;
            if (errorBanner) errorBanner.hidden = true;
            if (input === emailInput) updateEmailValidIndicator();
        });
    });

    updateEmailValidIndicator();

    
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        let firstInvalid = null;

        function check(input, isValid, message) {
            setFieldError(input, isValid ? "" : message);
            if (!isValid && !firstInvalid) firstInvalid = input;
            return isValid;
        }

        const emailValid = check(
            emailInput,
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
            "Alamat email belum valid."
        );

        const passwordValid = check(
            passwordInput,
            password !== "",
            "Kata sandi wajib diisi."
        );

        if (!emailValid || !passwordValid) {
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        try {
            // Kirim data login ke backend
            const result = await apiRequest("/auth/login", {
                method: "POST",
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            // Ambil token dan data pengguna dari backend
            const token = result.data.token;
            const user = result.data.user;

            // Simpan sesi login
            saveSession(token, user);

            successBox.textContent = "Login berhasil!";
            successBox.hidden = false;

            // Arahkan berdasarkan role dari backend
            if (user.role === "admin") {
                window.location.href = "admin/index.html";
            } else {
                window.location.href = "index.html";
            }

        } catch (error) {
            if (error.status === 401) {
                // Kredensial salah dari backend: tampilkan banner khusus
                // + pesan di field kata sandi, seperti di desain.
                if (errorBanner) errorBanner.hidden = false;
                setFieldError(passwordInput, "Email atau kata sandi tidak sesuai");
                successBox.hidden = true;
            } else {
                if (errorBanner) errorBanner.hidden = true;
                successBox.textContent = error.message;
                successBox.hidden = false;
            }
        }
    });

}
