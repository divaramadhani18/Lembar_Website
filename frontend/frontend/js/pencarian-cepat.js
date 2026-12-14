// ===== Pencarian Cepat (Ctrl+K) =====
// Overlay navigasi cepat: cari buku dari backend secara instan,
// filter cepat berdasarkan genre, dan lompat ke halaman utama.
// Dipicu dengan Ctrl/Cmd+K, ditutup dengan ESC atau klik latar.

(function () {
    if (!window.apiRequest) return;

    const isInPages = window.location.pathname.includes("/pages/");
    const base = isInPages ? "../" : "";

    const detailHref = (id) =>
        isInPages ? `detail-buku.html?id=${id}` : `pages/detail-buku.html?id=${id}`;

    let allBooks = [];
    let loaded = false;
    let results = [];
    let activeIndex = 0;
    let overlay = null;
    let input = null;
    let resultsBox = null;
    let genreChipsBox = null;
    let countLabel = null;

    function formatPrice(price) {
        return `Rp ${Number(price).toLocaleString("id-ID")}`;
    }

    function coverStyle(book) {
        return window.LembarFavorites
            ? window.LembarFavorites.coverStyleForBook(book)
            : { bg: "#801B35", fg: "#FFFFFF" };
    }

    function ensureOverlay() {
        if (overlay) return overlay;

        overlay = document.createElement("div");
        overlay.className = "quick-search-overlay";
        overlay.hidden = true;
        overlay.innerHTML = `
            <div class="quick-search-panel" role="dialog" aria-modal="true" aria-label="Pencarian cepat katalog">
                <div class="quick-search-head">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="7"></circle>
                        <path d="M20 20l-3.8-3.8"></path>
                    </svg>
                    <input
                        type="search"
                        class="quick-search-input"
                        placeholder="Cari judul novel, penulis, atau genre..."
                        aria-label="Cari buku dengan cepat"
                    >
                    <span class="quick-search-esc">ESC</span>
                </div>

                <p class="quick-search-count" aria-live="polite"></p>

                <div class="quick-search-results"></div>

                <p class="quick-search-section-label">Filter Cepat Berdasarkan Genre</p>
                <div class="quick-search-genres"></div>

                <p class="quick-search-section-label">Lompat ke Halaman</p>
                <nav class="quick-search-jumps" aria-label="Navigasi cepat">
                    <a href="${base}keranjang.html">
                        <span>Buka Keranjang Belanja <span class="quick-search-cart-count"></span></span>
                        <span>/keranjang</span>
                    </a>
                    <a href="${base}favorit.html">
                        <span>Buka Daftar Novel Favorit <span class="quick-search-favorite-count"></span></span>
                        <span>/favorit</span>
                    </a>
                    <a href="${base}profil.html">
                        <span>Kelola Profil &amp; Riwayat Pesanan Simulasi</span>
                        <span>/profil</span>
                    </a>
                </nav>

                <p class="quick-search-hints">
                    ↑↓ Navigasi • Enter Buka • ESC Tutup • Pencarian cepat katalog
                </p>
            </div>
        `;

        input = overlay.querySelector(".quick-search-input");
        resultsBox = overlay.querySelector(".quick-search-results");
        genreChipsBox = overlay.querySelector(".quick-search-genres");
        countLabel = overlay.querySelector(".quick-search-count");

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) closeQuickSearch();
        });

        resultsBox.addEventListener("click", (event) => {
            const item = event.target.closest("[data-book-id]");
            if (item) window.location.href = detailHref(item.dataset.bookId);
        });

        genreChipsBox.addEventListener("click", (event) => {
            const chip = event.target.closest("[data-genre]");
            if (!chip) return;

            input.value = chip.dataset.genre;
            activeIndex = 0;
            renderResults();
            input.focus();
        });

        input.addEventListener("input", () => {
            activeIndex = 0;
            renderResults();
        });

        input.addEventListener("keydown", (event) => {
            if (event.key === "ArrowDown") {
                event.preventDefault();
                if (results.length) {
                    activeIndex = (activeIndex + 1) % results.length;
                    renderResults();
                }
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (results.length) {
                    activeIndex = (activeIndex - 1 + results.length) % results.length;
                    renderResults();
                }
            } else if (event.key === "Enter") {
                event.preventDefault();
                const target = results[activeIndex] || results[0];
                if (target) window.location.href = detailHref(target.id);
            } else if (event.key === "Escape") {
                closeQuickSearch();
            }
        });

        document.body.appendChild(overlay);
        return overlay;
    }

    function resultHTML(book, index) {
        const style = coverStyle(book);

        return `
            <button
                type="button"
                class="quick-result${index === activeIndex ? " is-active" : ""}"
                data-book-id="${escapeHTML(book.id)}"
            >
                <span
                    class="book-cover quick-result-cover"
                    style="background-color:${style.bg};color:${style.fg}"
                    aria-hidden="true"
                >
                    ${
                        book.cover_url
                            ? `<img src="${escapeHTML(book.cover_url)}" alt="">`
                            : `<span>${escapeHTML(book.title)}</span>`
                    }
                </span>

                <span class="quick-result-info">
                    <strong>${escapeHTML(book.title)}</strong>
                    <small>${escapeHTML(book.author)} • ${escapeHTML(book.genre)} • Stok ${escapeHTML(book.stock)}</small>
                </span>

                <span class="quick-result-price">${formatPrice(book.price)}</span>
                <span class="quick-result-open">Buka</span>
            </button>
        `;
    }

    function renderResults() {
        const query = input.value.trim().toLowerCase();

        results = query
            ? allBooks.filter((book) =>
                  `${book.title} ${book.author} ${book.genre}`
                      .toLowerCase()
                      .includes(query)
              )
            : [...allBooks];

        if (activeIndex >= results.length) activeIndex = 0;

        countLabel.textContent = query
            ? `Hasil Novel Instan (${results.length} ditemukan)`
            : `Semua Novel (${results.length} buku)`;

        resultsBox.innerHTML = results.length
            ? results.slice(0, 8).map(resultHTML).join("")
            : '<p class="quick-search-empty">Tidak ada novel yang cocok. Coba kata kunci atau genre lain.</p>';
    }

    function renderGenreChips() {
        const genres = [...new Set(allBooks.map((book) => book.genre).filter(Boolean))].sort();

        genreChipsBox.innerHTML = genres
            .map((genre) => `<button type="button" class="category" data-genre="${escapeHTML(genre)}">${escapeHTML(genre)}</button>`)
            .join("");
    }

    function renderJumpCounts() {
        const cartCount = window.LembarFavorites
            ? window.LembarFavorites.getCartCount()
            : 0;
        const favoriteCount = window.LembarFavorites
            ? window.LembarFavorites.getIds().length
            : 0;

        const cartLabel = overlay.querySelector(".quick-search-cart-count");
        const favoriteLabel = overlay.querySelector(".quick-search-favorite-count");

        if (cartLabel) {
            cartLabel.textContent = cartCount
                ? `(${cartCount} buku${cartCount >= 5 ? " • Tote Bag Aktif" : cartCount >= 3 ? " • Bookmark Aktif" : ""})`
                : "";
        }

        if (favoriteLabel) {
            favoriteLabel.textContent = favoriteCount ? `(${favoriteCount} buku)` : "";
        }
    }

    async function loadBooks() {
        if (loaded) return;

        const result = await apiRequest("/books?limit=50");
        const fetched = Array.isArray(result.data) ? result.data : [];

        allBooks = fetched.map((book) => ({
            ...book,
            price: Number(book.price),
            stock: Number(book.stock),
        }));

        loaded = true;
        renderGenreChips();
    }

    async function openQuickSearch() {
        ensureOverlay();
        overlay.hidden = false;
        renderJumpCounts();

        if (!loaded) {
            countLabel.textContent = "Memuat katalog…";
            resultsBox.innerHTML = '<p class="quick-search-empty">Memuat katalog dari backend…</p>';

            try {
                await loadBooks();
            } catch (error) {
                console.error("Pencarian cepat gagal memuat buku:", error);
                countLabel.textContent = "Gagal memuat katalog";
                resultsBox.innerHTML =
                    '<p class="quick-search-empty">Koneksi ke backend terputus. Periksa server lalu coba lagi.</p>';
                input.focus();
                return;
            }
        }

        activeIndex = 0;
        renderResults();
        input.focus();
        input.select();
    }

    function closeQuickSearch() {
        if (overlay) overlay.hidden = true;
    }

    document.addEventListener("keydown", (event) => {
        const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";

        if (isShortcut) {
            event.preventDefault();
            if (overlay && !overlay.hidden) closeQuickSearch();
            else openQuickSearch();
        }
    });
})();
