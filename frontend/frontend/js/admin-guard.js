// ===== Guard Admin Panel (divalidasi ke backend) =====
// Halaman di folder admin/ hanya untuk role "admin" yang DIVERIFIKASI
// backend lewat GET /api/auth/me dengan JWT dari localStorage
// (kunci "lembar:token"). Pemeriksaan localStorage saja tidak cukup:
//   - belum ada token / token ditolak (401) -> sesi dibersihkan,
//     diarahkan ke halaman login.
//   - token valid tapi role bukan admin    -> tampilan 403.
//   - role admin terverifikasi backend     -> UI admin ditampilkan.
// Skrip halaman admin menunggu window.LembarAdminGuardReady
// sebelum berjalan. Mutasi data (POST/PUT/DELETE) tetap dijaga
// requireAdmin di backend, guard ini lapis tampilannya.

(function () {
    const TOKEN_KEY = "lembar:token";
    const SESSION_KEY = "lembar:session";

    const adminUI = document.getElementById("admin-ui");
    const forbiddenUI = document.getElementById("admin-forbidden");
    const storefrontNav = document.getElementById("storefront-nav");

    // Nilai awal sinkron (untuk kompatibilitas pembaca lama) —
    // keputusan akhir selalu dari hasil /auth/me di bawah.
    window.LembarAdminGuard = { isAdmin: false, session: null };

    function getStoredSession() {
        try {
            const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
            return session && typeof session === "object" ? session : null;
        } catch (error) {
            return null;
        }
    }

    function clearLocalSession() {
        if (typeof window.clearSession === "function") {
            window.clearSession();
        } else {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(SESSION_KEY);
        }
    }

    function showForbidden(sessionForEmail) {
        if (adminUI) adminUI.hidden = true;
        if (forbiddenUI) forbiddenUI.hidden = false;
        if (storefrontNav) storefrontNav.hidden = false;

        const emailElement = document.getElementById("forbidden-email");
        if (emailElement) {
            emailElement.textContent =
                (sessionForEmail && sessionForEmail.email) || "belum masuk";
        }
    }

    function showAdmin(user) {
        if (adminUI) adminUI.hidden = false;
        if (forbiddenUI) forbiddenUI.hidden = true;
        if (storefrontNav) storefrontNav.hidden = true;

        const profileButton = document.getElementById("admin-profile");

        if (profileButton) {
            const label =
                user.name ||
                (user.email ? user.email.split("@")[0] : "Admin");
            const initials = label
                .split(/[\s._-]+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((word) => word.charAt(0))
                .join("")
                .toUpperCase();

            profileButton.textContent = `${initials || "AD"} ${label}`;
        }
    }

    async function logout() {
        try {
            // Beri tahu backend dulu (JWT stateless: backend membalas
            // sukses, token wajib dihapus dari penyimpanan klien).
            if (typeof window.apiRequest === "function" && localStorage.getItem(TOKEN_KEY)) {
                await window.apiRequest("/auth/logout", { method: "POST" });
            }
        } catch (error) {
            // Token sudah kedaluwarsa / jaringan bermasalah tetap
            // harus mengakhiri sesi lokal di browser.
            console.error("Logout backend gagal, sesi lokal tetap dibersihkan:", error);
        } finally {
            clearLocalSession();
            window.location.href = "../login.html";
        }
    }

    const logoutButton = document.getElementById("admin-logout");
    if (logoutButton) logoutButton.addEventListener("click", logout);

    const forbiddenLogout = document.getElementById("forbidden-logout");
    if (forbiddenLogout) forbiddenLogout.addEventListener("click", logout);

    async function validateAccess() {
        const token = localStorage.getItem(TOKEN_KEY);

        // Belum login sama sekali -> halaman login.
        if (!token || typeof window.apiRequest !== "function") {
            window.LembarAdminGuard = { isAdmin: false, session: null };
            window.location.replace("../login.html");
            return window.LembarAdminGuard;
        }

        try {
            const result = await window.apiRequest("/auth/me");
            const user = result.data;

            if (!user || typeof user !== "object" || Array.isArray(user)) {
                throw new Error("Format respons /auth/me tidak sesuai: result.data harus objek user.");
            }

            // Perbarui sesi tersimpan dengan data user terbaru dari backend.
            if (typeof window.saveSession === "function") {
                window.saveSession(token, user);
            } else {
                localStorage.setItem(SESSION_KEY, JSON.stringify(user));
            }

            if (user.role !== "admin") {
                showForbidden(user);
                window.LembarAdminGuard = { isAdmin: false, session: user };
                return window.LembarAdminGuard;
            }

            showAdmin(user);
            window.LembarAdminGuard = { isAdmin: true, session: user };
            return window.LembarAdminGuard;
        } catch (error) {
            console.error("Validasi akses admin gagal:", error);

            if (error.status === 401) {
                // Token tidak valid / kedaluwarsa -> bersihkan sesi, ke login.
                clearLocalSession();
                window.LembarAdminGuard = { isAdmin: false, session: null };
                window.location.replace("../login.html");
                return window.LembarAdminGuard;
            }

            // Gagal jaringan / error lain: gagal secara tertutup (403),
            // UI admin tidak pernah ditampilkan tanpa verifikasi.
            const storedSession = getStoredSession();
            showForbidden(storedSession);
            window.LembarAdminGuard = { isAdmin: false, session: storedSession };
            return window.LembarAdminGuard;
        }
    }

    window.LembarAdminGuardReady = validateAccess();
})();
