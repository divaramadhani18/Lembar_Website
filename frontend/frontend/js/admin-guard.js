// ===== Guard Admin Panel =====
// Halaman di folder admin/ hanya untuk sesi dengan role "admin".
// Pengguna biasa / tamu yang membuka halaman admin diarahkan ke
// tampilan 403 di halaman itu sendiri (produksi asli: server/backend
// yang menolak, guard frontend ini cuma lapis tampilannya).

(function () {
    function getSession() {
        try {
            const session = JSON.parse(localStorage.getItem("lembar:session") || "null");
            return session && typeof session === "object" ? session : null;
        } catch (error) {
            return null;
        }
    }

    const session = getSession();
    const isAdmin = Boolean(session && session.role === "admin");

    window.LembarAdminGuard = { isAdmin, session };

    const adminUI = document.getElementById("admin-ui");
    const forbiddenUI = document.getElementById("admin-forbidden");
    const storefrontNav = document.getElementById("storefront-nav");

    function logout() {
        localStorage.removeItem("lembar:session");
        localStorage.removeItem("lembar:token");

        window.location.href = "../login.html";
    }

    if (isAdmin) {
        if (adminUI) adminUI.hidden = false;
        if (forbiddenUI) forbiddenUI.hidden = true;
        if (storefrontNav) storefrontNav.hidden = true;

        const profileButton = document.getElementById("admin-profile");

        if (profileButton) {
            const label =
                session.name ||
                (session.email ? session.email.split("@")[0] : "Admin");
            const initials = label
                .split(/[._-]+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((word) => word.charAt(0))
                .join("")
                .toUpperCase();

            profileButton.textContent = `${initials || "AD"} ${label}`;
        }
    } else {
        if (adminUI) adminUI.hidden = true;
        if (forbiddenUI) forbiddenUI.hidden = false;
        if (storefrontNav) storefrontNav.hidden = false;

        const emailElement = document.getElementById("forbidden-email");
        if (emailElement) {
            emailElement.textContent =
                (session && session.email) || "belum masuk";
        }
    }

    const logoutButton = document.getElementById("admin-logout");
    if (logoutButton) logoutButton.addEventListener("click", logout);

    const forbiddenLogout = document.getElementById("forbidden-logout");
    if (forbiddenLogout) forbiddenLogout.addEventListener("click", logout);
})();
