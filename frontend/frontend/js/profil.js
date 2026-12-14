
// ===== Halaman Profil (pengguna) =====
// Profil, favorit, keranjang, dan riwayat pesanan simulasi dibaca dari
// localStorage yang sama dengan halaman lain.

const PROFILE_KEY = "lembar:profile";

const displayName = document.getElementById("profile-display-name");
const displayEmail = document.getElementById("profile-display-email");
const profileAvatar = document.getElementById("profile-avatar");
const statFavorites = document.getElementById("stat-favorites");
const statOrders = document.getElementById("stat-orders");
const logoutButton = document.getElementById("logout-button");

const profileForm = document.getElementById("profile-form");
const nameInput = document.getElementById("profile-name");
const emailInput = document.getElementById("profile-email");
const genresInput = document.getElementById("profile-genres");
const phoneInput = document.getElementById("profile-phone");
const savedPill = document.getElementById("profile-saved-pill");
const logoutModal = document.getElementById("logout-modal");
const logoutConfirmText = document.getElementById("logout-confirm-text");
const logoutCancel = document.getElementById("logout-cancel");
const logoutConfirm = document.getElementById("logout-confirm");
const resetDemoButton = document.getElementById("reset-demo-button");

const ordersList = document.getElementById("orders-list");
const ordersCountTitle = document.getElementById("orders-count-title");

const DEFAULT_PROFILE = {
    name: "Nadia Putri",
    email: "nadia.putri@lembar.id",
    genres: "Fiksi Sejarah, Fantasi",
    phone: "0812-3456-7890",
};

function getStoredProfile() {
    try {
        const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
        return profile && typeof profile === "object" ? profile : {};
    } catch (error) {
        return {};
    }
}

function getSession() {
    return window.LembarFavorites
        ? window.LembarFavorites.getSession()
        : null;
}

function formatPrice(price) {
    return `Rp ${Number(price).toLocaleString("id-ID")}`;
}

function formatOrderDate(isoDate) {
    const date = new Date(isoDate);
    const text = date.toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
    return `${text} WIB`;
}

function initialsOf(name) {
    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join("")
        .toUpperCase();

    return initials || "NP";
}

function setFieldError(input, message) {
    const field = input.closest(".auth-field");
    const errorText = field.querySelector(".field-error");

    field.classList.toggle("has-error", Boolean(message));
    errorText.textContent = message || "";
}

function currentProfile() {
    const stored = getStoredProfile();
    const session = getSession();

    return {
        name: stored.name || (session && session.name) || DEFAULT_PROFILE.name,
        email: stored.email || (session && session.email) || DEFAULT_PROFILE.email,
        genres: stored.genres ?? DEFAULT_PROFILE.genres,
        phone: stored.phone ?? DEFAULT_PROFILE.phone,
    };
}

function updateHeader(profile) {
    displayName.textContent = profile.name;
    displayEmail.textContent = profile.email;
    profileAvatar.textContent = initialsOf(profile.name);
}

function orderCardHTML(order) {
    const itemsSummary =
        order.items
            .map((item) => `${escapeHTML(item.title)} (×${escapeHTML(item.qty)})`)
            .join(", ") + ` - ${order.totalQty} Buku`;

    let bonusHTML = "";

    if (order.bonusName === "Canvas Tote Bag") {
        bonusHTML = `<span class="order-bonus tier2">Bonus: Canvas Tote Bag (Tier 2)</span>`;
    } else if (order.bonusName) {
        bonusHTML = `<span class="order-bonus tier1">Bonus: ${escapeHTML(order.bonusName)}</span>`;
    }

    return `
        <article class="order-card">
            <div class="order-card-head">
                <p>
                    <strong>#${escapeHTML(order.id)}</strong>
                    <span>• ${formatOrderDate(order.dateISO)}</span>
                </p>
                <span class="order-status-pill">Selesai (Simulasi)</span>
            </div>

            <p class="order-items-summary">${itemsSummary}</p>

            ${bonusHTML}

            <div class="order-card-foot">
                <strong>${formatPrice(order.totalPrice)}</strong>
                <a href="pages/riwayat-pesanan.html?id=${encodeURIComponent(order.id)}">
                    Lihat Detail Pesanan →
                </a>
            </div>
        </article>
    `;
}

function renderOrders() {
    const orders = window.LembarFavorites
        ? window.LembarFavorites.getOrders().slice().reverse()
        : [];

    statOrders.textContent = orders.length;
    ordersCountTitle.textContent = `${orders.length} Transaksi Selesai`;

    if (!orders.length) {
        ordersList.innerHTML =
            `
            <div class="orders-empty-card">
                <div class="state-icon" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v2H7zm0 4h10v2H7z"/></svg>
                </div>

                <h3>Belum Ada Riwayat Pesanan</h3>
                <p>
                    Riwayat transaksi checkout simulasi &amp; klaim bonus
                    merchandise kamu akan muncul di sini.
                </p>

                <p class="empty-bonus-pill">
                    Pesan ≥ 3 Buku = Gratis Bookmark Lembar<br>
                    Pesan ≥ 5 Buku = Gratis Canvas Tote Bag Eksklusif
                </p>

                <a class="cart-checkout-btn orders-empty-cta" href="pages/katalog.html">
                    Mulai Belanja &amp; Checkout Simulasi →
                </a>
            </div>
            `;
        return;
    }

    ordersList.innerHTML = orders.map(orderCardHTML).join("");
}

function updateStats() {
    statFavorites.textContent = window.LembarFavorites
        ? window.LembarFavorites.getIds().length
        : 0;
}

function fillForm(profile) {
    nameInput.value = profile.name || "";
    emailInput.value = profile.email || "";
    genresInput.value = profile.genres || "";
    phoneInput.value = profile.phone || "";
}

[nameInput, emailInput, genresInput, phoneInput].forEach((input) => {
    input.addEventListener("input", () => {
        setFieldError(input, "");
        savedPill.hidden = true;
    });
});

profileForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const genres = genresInput.value.trim();
    const phone = phoneInput.value.trim();

    let firstInvalid = null;

    function check(input, isValid, message) {
        setFieldError(input, isValid ? "" : message);
        if (!isValid && !firstInvalid) firstInvalid = input;
        return isValid;
    }

    const phoneDigits = phone.replace(/\D/g, "");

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

    const phoneValid = check(
        phoneInput,
        phone === "" || phoneDigits.length >= 9,
        "Nomor ponsel belum valid."
    );

    if (!nameValid || !emailValid || !phoneValid) {
        if (firstInvalid) firstInvalid.focus();
        return;
    }

    const profile = { name, email, genres, phone };

    try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));

        const session = getSession() || {};

        localStorage.setItem(
            "lembar:session",
            JSON.stringify({
                ...session,
                name,
                email,
                role: session.role || "user",
            })
        );
    } catch (error) {
        // Abaikan jika penyimpanan gagal.
    }

    updateHeader(profile);

    // Perbarui nama pada tombol navbar setelah profil disimpan.
    updateNavProfile(profile);

    savedPill.hidden = false;
});

// Memperbarui nama dan inisial pada tombol profil navbar.
function updateNavProfile(profile) {
    const navProfileButton = document.querySelector(".profile-button");

    if (navProfileButton) {
        navProfileButton.textContent =
            `${initialsOf(profile.name)} ${profile.name}`;
    }
}

resetDemoButton.addEventListener("click", () => {
    const yakin = window.confirm(
        "Reset semua data demo (favorit, keranjang, pesanan, stok & sesi)?"
    );

    if (!yakin) return;

    window.location.href = "profil.html?reset=1";
});

logoutButton.addEventListener("click", () => {
    logoutConfirmText.textContent =
        `Sesi akun ${currentProfile().name} akan diakhiri di browser ini. ` +
        "Favorit & keranjangmu tetap tersimpan di akunmu.";

    logoutModal.hidden = false;
});

logoutCancel.addEventListener("click", () => {
    logoutModal.hidden = true;
});

logoutModal.addEventListener("click", (event) => {
    if (event.target === logoutModal) {
        logoutModal.hidden = true;
    }
});

logoutConfirm.addEventListener("click", () => {
    // Hapus sesi dan token login.
    localStorage.removeItem("lembar:session");
    localStorage.removeItem("lembar:token");

    // Kembali ke halaman login.
    window.location.href = "login.html";
});

// Isi awal halaman dari profil tersimpan / sesi / bawaan demo.
const initialProfile = currentProfile();

fillForm(initialProfile);
updateHeader(initialProfile);
updateStats();
renderOrders();

// Perbarui tombol navbar sesuai nama pengguna yang sedang login.
updateNavProfile(initialProfile);
