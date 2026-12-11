// ===== Favorit: satu sumber kebenaran untuk semua halaman =====
// ID buku yang difavoritkan disimpan di localStorage,
// jadi angka di navbar tetap sama saat pindah halaman.

(function () {
    const STORAGE_KEY = "lembar:favorites";
    const CART_KEY = "lembar:cart";
    const ORDERS_KEY = "lembar:orders";
    const STOCK_KEY = "lembar:stock-overrides";
    const SESSION_KEY = "lembar:session";

    // Palet cover fallback (cover_url backend null) — sama dengan
    // Beranda/Katalog: dipilih berdasarkan ID, kontras bg/fg >= 4.5:1.
    const COVER_PALETTE = [
        { bg: "#801B35", fg: "#FFFFFF" },
        { bg: "#C98A9B", fg: "#302329" },
        { bg: "#BC5A32", fg: "#FFFFFF" },
        { bg: "#D9A441", fg: "#302329" },
        { bg: "#7FA07A", fg: "#302329" },
        { bg: "#1F3A5F", fg: "#FFFFFF" },
        { bg: "#5B2A86", fg: "#FFFFFF" },
        { bg: "#7A4A21", fg: "#FFFFFF" },
    ];

    function coverStyleForBook(book) {
        const id = Number(book && book.id);

        if (!Number.isInteger(id) || id <= 0) {
            return COVER_PALETTE[0];
        }

        return COVER_PALETTE[(id - 1) % COVER_PALETTE.length];
    }

    // Reset data demo: buka halaman mana pun dengan ?reset=1, semua data
    // simulasi (favorit, keranjang, pesanan, stok, sesi, profil) dihapus,
    // lalu parameternya dibuang dari URL supaya tidak terulang.
    try {
        if (new URLSearchParams(window.location.search).has("reset")) {
            [
                "lembar:favorites",
                "lembar:cart",
                "lembar:orders",
                "lembar:stock-overrides",
                "lembar:session",
                "lembar:profile",
                "lembar:admin-edits",
            ].forEach((key) => localStorage.removeItem(key));

            try {
                sessionStorage.removeItem("lembar:last-order");
            } catch (error) {}

            const url = new URL(window.location.href);
            url.searchParams.delete("reset");
            window.history.replaceState(
                null,
                "",
                url.pathname + url.search + url.hash
            );
        }
    } catch (error) {}

    function getIds() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            if (!Array.isArray(parsed)) return [];
            return parsed.map(Number).filter((id) => Number.isFinite(id));
        } catch (error) {
            return [];
        }
    }

    function saveIds(ids) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
        } catch (error) {
            // localStorage tidak tersedia (mode privat dsb.) -> abaikan,
            // toggle tetap jalan untuk sesi halaman ini lewat return value.
        }
    }

    function has(id) {
        return getIds().includes(Number(id));
    }

    // Mengembalikan true kalau setelah toggle buku ini jadi favorit.
    // Sekalian mengupdate angka "Favorit (n)" di navbar halaman ini.
    function toggle(id) {
        const bookId = Number(id);
        let ids = getIds();

        if (ids.includes(bookId)) {
            ids = ids.filter((item) => item !== bookId);
        } else {
            ids.push(bookId);
        }

        saveIds(ids);
        updateNavbarCount();
        return ids.includes(bookId);
    }

    // ===== Keranjang (kunci "lembar:cart": { idBuku: jumlah }) =====

    function getCart() {
        try {
            const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "{}");

            if (Array.isArray(parsed)) {
                const cart = {};
                parsed.forEach((id) => {
                    cart[id] = (cart[id] || 0) + 1;
                });
                return cart;
            }

            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function saveCart(cart) {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            // abaikan, badge tetap diupdate dari perhitungan sesi ini
        }
    }

    function getCartCount() {
        return Object.values(getCart()).reduce(
            (total, qty) => total + (Number(qty) || 0),
            0
        );
    }

    function addToCartItem(id, qty = 1) {
        const cart = getCart();
        cart[id] = (cart[id] || 0) + (Number(qty) || 0);
        saveCart(cart);
        updateNavbarCount();
    }

    function setCartQty(id, qty) {
        const cart = getCart();

        if (Number(qty) <= 0) {
            delete cart[id];
        } else {
            cart[id] = Number(qty);
        }

        saveCart(cart);
        updateNavbarCount();
    }

    function removeFromCart(id) {
        setCartQty(id, 0);
    }

    function clearCart() {
        saveCart({});
        updateNavbarCount();
    }

    // ===== Pesanan simulasi (kunci "lembar:orders") =====

    function getOrders() {
        try {
            const parsed = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function saveOrders(orders) {
        try {
            localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
        } catch (error) {
            // abaikan
        }
    }

    // ===== Stok hasil checkout (kunci "lembar:stock-overrides") =====
    // books.json tidak bisa diubah frontend, jadi stok terbaru disimpan
    // sebagai pengganti: { idBuku: stokTerbaru }.

    function getStockOverrides() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STOCK_KEY) || "{}");
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function setStockOverride(id, stock) {
        const overrides = getStockOverrides();
        overrides[id] = Math.max(0, Number(stock) || 0);

        try {
            localStorage.setItem(STOCK_KEY, JSON.stringify(overrides));
        } catch (error) {
            // abaikan
        }
    }

    // ===== Edit buku dari Admin Panel (kunci "lembar:admin-edits") =====

    function getBookEdits() {
        try {
            const parsed = JSON.parse(localStorage.getItem("lembar:admin-edits") || "{}");
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function saveBookEdit(id, fields) {
        const edits = getBookEdits();
        edits[id] = { ...(edits[id] || {}), ...fields };

        try {
            localStorage.setItem("lembar:admin-edits", JSON.stringify(edits));
        } catch (error) {
            // abaikan
        }
    }

    function applyStockOverrides(books) {
        const overrides = getStockOverrides();
        const edits = getBookEdits();

        return books.map((book) => {
            const edited = edits[book.id] ? { ...book, ...edits[book.id] } : book;

            return overrides[book.id] !== undefined
                ? { ...edited, stock: Number(overrides[book.id]) }
                : edited;
        });
    }

    // ===== Sesi login simulasi (kunci "lembar:session") =====

    function getSession() {
        try {
            const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
            return session && typeof session === "object" ? session : null;
        } catch (error) {
            return null;
        }
    }

    function updateCartCount() {
        const count = getCartCount();
        document.querySelectorAll("#keranjang-count").forEach((element) => {
            element.textContent = count ? `(${count})` : "";
        });
    }

    function updateNavbarCount() {
        const count = getIds().length;
        document.querySelectorAll("#favorite-count").forEach((element) => {
            element.textContent = count ? `(${count})` : "";
        });

        updateCartCount();
        updateAuthNavbar();
    }

    // ===== Mode tamu di navbar =====
    // Belum login: tombol profil disembunyikan, diganti pill "Mode Tamu"
    // + tombol Daftar/Masuk. Sudah login: tampilan profil seperti biasa.

    function getBasePrefix() {
        return window.location.pathname.includes("/pages/") ? "../" : "";
    }

    function updateAuthNavbar() {
        const actions = document.querySelector(".nav-actions");
        if (!actions) return;

        const profileButton = actions.querySelector(".profile-button");
        const guestUI = actions.querySelector(".guest-auth");
        const session = getSession();

        if (session) {
            if (guestUI) guestUI.remove();
            if (profileButton) profileButton.style.display = "";
            return;
        }

        if (profileButton) profileButton.style.display = "none";
        if (guestUI) return;

        const prefix = getBasePrefix();
        const wrap = document.createElement("span");
        wrap.className = "guest-auth";
        wrap.innerHTML =
            `<span class="guest-mode-pill">Mode Tamu</span>` +
            `<a class="guest-auth-btn outline" href="${prefix}register.html">Daftar</a>` +
            `<a class="guest-auth-btn primary" href="${prefix}login.html">Masuk</a>`;

        actions.appendChild(wrap);
    }

    // ===== Modal ajakan login buat tamu =====

    let guestModalElement = null;

    function ensureGuestModal() {
        if (guestModalElement) return guestModalElement;

        const prefix = getBasePrefix();
        const overlay = document.createElement("div");
        overlay.className = "guest-modal-overlay";
        overlay.id = "guest-modal";
        overlay.hidden = true;
        overlay.innerHTML = `
            <div class="guest-modal" role="dialog" aria-modal="true" aria-labelledby="guest-modal-title">
                <div class="state-icon guest-modal-icon" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-3.6 0-9 1.8-9 5v1h18v-1c0-3.2-5.4-5-9-5z"/></svg>
                </div>

                <h2 id="guest-modal-title">Masuk untuk Simpan Favorit &amp; Keranjang</h2>
                <p>
                    Kamu sedang menjelajah katalog sebagai Tamu.
                    Masuk atau daftar akun Pengguna gratis untuk fitur lengkap.
                </p>

                <div class="guest-modal-info">
                    <p>Simpan novel ke Daftar Favorit (sinkron Web &amp; Android)</p>
                    <p>Keranjang Belanja &amp; Checkout Simulasi</p>
                    <p>Raih Bonus Bookmark (≥ 3 Buku) &amp; Tote Bag (≥ 5 Buku)</p>
                </div>

                <a class="guest-modal-primary" href="${prefix}login.html">
                    Masuk / Daftar Akun Pengguna
                </a>
                <button type="button" class="guest-modal-secondary">
                    Lanjut sebagai Tamu (Hanya Lihat &amp; Cari Buku)
                </button>
            </div>
        `;

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) hideGuestModal();
        });

        const continueButton = overlay.querySelector(".guest-modal-secondary");
        if (continueButton) {
            continueButton.addEventListener("click", hideGuestModal);
        }

        document.body.appendChild(overlay);
        guestModalElement = overlay;
        return guestModalElement;
    }

    function showGuestModal() {
        ensureGuestModal().hidden = false;
    }

    function hideGuestModal() {
        if (guestModalElement) guestModalElement.hidden = true;
    }

    // Return true kalau masih tamu (modal ditampilkan), false kalau sudah login.
    function requireLogin() {
        if (getSession()) return false;
        showGuestModal();
        return true;
    }

    window.LembarFavorites = {
        getIds,
        has,
        toggle,
        updateNavbarCount,
        updateAuthNavbar,
        showGuestModal,
        hideGuestModal,
        requireLogin,
        getCart,
        saveCart,
        getCartCount,
        addToCartItem,
        setCartQty,
        removeFromCart,
        clearCart,
        updateCartCount,
        getOrders,
        saveOrders,
        getStockOverrides,
        setStockOverride,
        getBookEdits,
        saveBookEdit,
        applyStockOverrides,
        getSession,
        coverStyleForBook,
    };

    document.addEventListener("DOMContentLoaded", updateNavbarCount);
    updateNavbarCount();
})();
