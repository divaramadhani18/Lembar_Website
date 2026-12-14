// ===== Halaman Katalog: search, filter, urutkan, paginasi =====

const bookList = document.getElementById("book-list");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("search-input");
const searchQuery = document.getElementById("search-query");
const resultCount = document.getElementById("result-count");
const resultInfo = document.getElementById("result-info");
const categoryFilter = document.getElementById("category-filter");
const priceFilter = document.getElementById("price-filter");
const stockFilter = document.getElementById("stock-filter");
const sortFilter = document.getElementById("sort-filter");
const resetFilter = document.getElementById("reset-filter");
const pagination = document.querySelector(".pagination");

const PER_PAGE = 8;

let allBooks = [];
let currentPage = 1;

// Kata pencarian dibaca dari URL, contoh: katalog.html?q=Tere+Liye
const params = new URLSearchParams(window.location.search);
let query = (params.get("q") || "").trim();
const genreParam = (params.get("genre") || "").trim();

// Palet fallback cover saat cover_url dari backend bernilai null.
// Sama persis dengan Beranda (main.js): dipilih berdasarkan ID buku,
// jadi buku yang sama berwarna sama di Beranda dan Katalog.
// Tiap pasangan bg/fg sudah dicek kontrasnya >= 4.5:1.
const COVER_PALETTE = [
    { bg: "#801B35", fg: "#FFFFFF" }, // burgundy (warna utama LEMBAR)
    { bg: "#C98A9B", fg: "#302329" }, // dusty pink
    { bg: "#BC5A32", fg: "#FFFFFF" }, // terracotta
    { bg: "#D9A441", fg: "#302329" }, // mustard
    { bg: "#7FA07A", fg: "#302329" }, // sage green
    { bg: "#1F3A5F", fg: "#FFFFFF" }, // navy blue
    { bg: "#5B2A86", fg: "#FFFFFF" }, // ungu
    { bg: "#7A4A21", fg: "#FFFFFF" }, // cokelat hangat
];

function coverStyleForBook(book) {
    const id = Number(book.id);

    if (!Number.isInteger(id) || id <= 0) {
        return COVER_PALETTE[0];
    }

    return COVER_PALETTE[(id - 1) % COVER_PALETTE.length];
}

function katalogCardHTML(book) {
    const harga = Number(book.price).toLocaleString("id-ID");
    const habis = book.stock === 0;
    const stokRendah = !habis && book.stock <= 2;

    const stokLabel = habis ? "Stok Habis" : `Stok: ${book.stock}`;
    const stokClass = habis ? "empty" : stokRendah ? "low" : "available";
    const isFavorite = window.LembarFavorites && window.LembarFavorites.has(book.id);
    const coverStyle = coverStyleForBook(book);

    return `
        <article class="katalog-card${habis ? " is-out" : ""}">
            <div class="katalog-main">
                <a
                    class="katalog-cover-area"
                    href="detail-buku.html?id=${escapeHTML(book.id)}"
                    aria-label="Lihat detail ${escapeHTML(book.title)}"
                >
                    <div
                        class="book-cover katalog-cover"
                        style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                    >
                        ${
                            book.cover_url
                                ? `<img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">`
                                : `
                                    <span>${escapeHTML(book.title)}</span>
                                    <small>${escapeHTML(book.author)}</small>
                                `
                        }
                        ${habis ? '<em class="cover-out-label">Stok Habis</em>' : ""}
                    </div>
                </a>

                <div class="katalog-info">
                    <span class="katalog-genre">${escapeHTML(book.genre)}</span>
                    <h3>
                        <a href="detail-buku.html?id=${escapeHTML(book.id)}">${escapeHTML(book.title)}</a>
                    </h3>
                    <p class="katalog-author">${escapeHTML(book.author)}</p>
                    <p class="katalog-price">Rp ${harga}</p>
                    <span class="katalog-stock ${stokClass}">${stokLabel}</span>
                </div>
            </div>

            <p class="katalog-desc">${escapeHTML(book.description || "")}</p>

            <div class="katalog-actions">
                <button
                    type="button"
                    class="add-cart-btn"
                    data-add-cart="${escapeHTML(book.id)}"
                    ${habis ? "disabled" : ""}
                >
                    ${habis ? "Stok Habis" : "+ Keranjang"}
                </button>

                <button
                    type="button"
                    class="favorite-btn${isFavorite ? " active" : ""}"
                    data-favorite="${escapeHTML(book.id)}"
                    aria-pressed="${isFavorite ? "true" : "false"}"
                    aria-label="Simpan ${escapeHTML(book.title)} ke Favorit"
                >${isFavorite ? "♥" : "♡"}</button>
            </div>
        </article>
    `;
}

function getFilteredBooks() {
    let books = [...allBooks];

    // 1. Kata pencarian: cari di judul, penulis, dan genre
    if (query) {
        const q = query.toLowerCase();
        books = books.filter((book) =>
            `${book.title} ${book.author} ${book.genre}`
                .toLowerCase()
                .includes(q)
        );
    }

    // 2. Kategori (bisa multi-select). "Semua" artinya tidak menyaring genre.
    const activeCategories = [...categoryFilter.querySelectorAll(".category.active")]
        .map((button) => button.dataset.category);

    if (activeCategories.length && !activeCategories.includes("Semua")) {
        // Label tombol di HTML berbahasa Indonesia, genre dari backend
        // berbahasa Inggris. Petakan supaya filter tetap berfungsi
        // tanpa mengubah teks/desain tombolnya.
        const genreMap = {
            "Fantasi": "Fantasy",
            "Sci-Fi": "Science Fiction",
            "Romansa": "Romance",
            "Fiksi Aksi": "Action",
            "Misteri": "Mystery",
        };

        const backendGenres = activeCategories.map(
            (category) => genreMap[category] || category
        );

        books = books.filter((book) => backendGenres.includes(book.genre));
    }

    // 3. Harga: value select bentuknya "80000-120000"
    if (priceFilter.value !== "all") {
        const [min, max] = priceFilter.value.split("-").map(Number);
        books = books.filter((book) => book.price >= min && book.price <= max);
    }

    // 4. Stok
    if (stockFilter.value === "available") {
        books = books.filter((book) => book.stock > 0);
    } else if (stockFilter.value === "empty") {
        books = books.filter((book) => book.stock === 0);
    }

    // 5. Urutan. "Terpopuler" sementara pakai urutan data asli,
    //    karena data belum punya field rating/terjual.
    if (sortFilter.value === "cheapest") {
        books.sort((a, b) => a.price - b.price);
    } else if (sortFilter.value === "expensive") {
        books.sort((a, b) => b.price - a.price);
    }

    return books;
}

function renderPagination(totalPages) {
    if (totalPages <= 1) {
        pagination.hidden = true;
        pagination.innerHTML = "";
        return;
    }

    pagination.hidden = false;

    let buttons = `
        <button
            type="button"
            data-page="prev"
            aria-label="Halaman sebelumnya"
            ${currentPage === 1 ? "disabled" : ""}
        >‹</button>
    `;

    for (let page = 1; page <= totalPages; page++) {
        buttons += `
            <button
                type="button"
                data-page="${page}"
                class="${page === currentPage ? "active" : ""}"
            >${page}</button>
        `;
    }

    buttons += `
        <button
            type="button"
            data-page="next"
            aria-label="Halaman berikutnya"
            ${currentPage === totalPages ? "disabled" : ""}
        >›</button>
    `;

    pagination.innerHTML = buttons;
}

function skeletonHTML() {
    const satuKartu = `
        <div class="skeleton-card" aria-hidden="true">
            <div class="skeleton-block skeleton-cover"></div>
            <div class="skeleton-block skeleton-line short"></div>
            <div class="skeleton-block skeleton-line med"></div>
            <div class="skeleton-block skeleton-line short"></div>
        </div>
    `;

    return satuKartu.repeat(4);
}

function renderBooks() {
    const filtered = getFilteredBooks();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));

    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const start = (currentPage - 1) * PER_PAGE;
    const pageBooks = filtered.slice(start, start + PER_PAGE);

    bookList.innerHTML = pageBooks.map(katalogCardHTML).join("");
    emptyState.hidden = filtered.length !== 0;

    const emptyTitle = document.getElementById("katalog-empty-title");
    if (emptyTitle) {
        emptyTitle.textContent = query
            ? `Novel "${query}" Tidak Ditemukan`
            : "Tidak ada novel yang cocok";
    }

    // Judul mengikuti kata pencarian dari URL
    const heading = searchQuery.closest("h1");
    heading.firstChild.textContent = query ? "Hasil Pencarian " : "Semua Novel ";
    searchQuery.textContent = query ? `"${query}"` : "";
    resultCount.textContent = `${filtered.length} Novel`;

    resultInfo.textContent = filtered.length
        ? `Menampilkan ${start + 1}–${start + pageBooks.length} dari ${filtered.length} novel`
        : "Menampilkan 0 dari 0 novel";

    renderPagination(totalPages);
}

// Klik kategori: "Semua" membersihkan pilihan genre lain,
// genre tertentu bisa dipilih lebih dari satu.
categoryFilter.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;

    const buttons = [...categoryFilter.querySelectorAll(".category")];
    const allButton = buttons.find((item) => item.dataset.category === "Semua");

    if (button.dataset.category === "Semua") {
        buttons.forEach((item) =>
            item.classList.toggle("active", item === button)
        );
    } else {
        button.classList.toggle("active");

        const specificActive = buttons.some(
            (item) => item.dataset.category !== "Semua" && item.classList.contains("active")
        );
        allButton.classList.toggle("active", !specificActive);
    }

    currentPage = 1;
    renderBooks();
});

// Ganti dropdown harga/stok/urutan -> render ulang dari halaman 1
[priceFilter, stockFilter, sortFilter].forEach((element) => {
    element.addEventListener("change", () => {
        currentPage = 1;
        renderBooks();
    });
});

// Reset: bersihkan pencarian + semua filter, dan hapus ?q= dari URL
const katalogEmptyReset = document.getElementById("katalog-empty-reset");

if (katalogEmptyReset) {
    katalogEmptyReset.addEventListener("click", () => {
        resetFilter.click();
    });
}

resetFilter.addEventListener("click", () => {
    query = "";
    searchInput.value = "";

    priceFilter.value = "all";
    stockFilter.value = "all";
    sortFilter.value = "cheapest";

    categoryFilter.querySelectorAll(".category").forEach((button) => {
        button.classList.toggle("active", button.dataset.category === "Semua");
    });

    currentPage = 1;
    history.replaceState(null, "", window.location.pathname);
    renderBooks();
});

// Paginasi: satu listener untuk semua tombol (prev, angka, next)
pagination.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-page]");
    if (!button || button.disabled) return;

    const target = button.dataset.page;

    if (target === "prev") {
        currentPage--;
    } else if (target === "next") {
        currentPage++;
    } else {
        currentPage = Number(target);
    }

    renderBooks();
});

// Tombol hati: simpan/ubah favorit di localStorage lewat favorites.js.
// Angka "Favorit (n)" di navbar ikut keupdate dari sana,
// jadi statusnya kebaca juga di halaman detail.
bookList.addEventListener("click", (event) => {
    const cartButton = event.target.closest("[data-add-cart]");

    if (cartButton) {
        if (cartButton.disabled || !window.LembarFavorites) return;
        if (window.LembarFavorites.requireLogin()) return;

        window.LembarFavorites.addToCartItem(Number(cartButton.dataset.addCart), 1);

        const originalText = cartButton.textContent;
        cartButton.textContent = "Ditambahkan ✓";
        setTimeout(() => {
            cartButton.textContent = originalText;
        }, 1200);
        return;
    }

    const favoriteButton = event.target.closest("[data-favorite]");
    if (!favoriteButton || !window.LembarFavorites) return;

    if (window.LembarFavorites.requireLogin()) return;

    const active = window.LembarFavorites.toggle(favoriteButton.dataset.favorite);

    favoriteButton.classList.toggle("active", active);
    favoriteButton.textContent = active ? "♥" : "♡";
    favoriteButton.setAttribute("aria-pressed", active);
});

async function muatKatalog() {
    searchInput.value = query;

    // State filter di HTML adalah state "habis difilter" seperti di Figma.
    // Kalau lagi nyari (ada ?q=), state itu dipertahankan.
    // Kalau katalog dibuka polos, kembalikan ke Semua/Semua Harga dulu.
    // Datang dari breadcrumb detail (?genre=...): aktifkan genre itu saja.
    if (genreParam) {
        const buttons = [...categoryFilter.querySelectorAll(".category")];
        const target = buttons.find((button) => button.dataset.category === genreParam);

        if (target) {
            buttons.forEach((button) =>
                button.classList.toggle("active", button === target)
            );
        }
    } else if (!query) {
        priceFilter.value = "all";
        stockFilter.value = "all";
        sortFilter.value = "cheapest";

        categoryFilter.querySelectorAll(".category").forEach((button) => {
            button.classList.toggle("active", button.dataset.category === "Semua");
        });
    }

    // Tampilkan skeleton dulu selagi data diambil.
    bookList.innerHTML = skeletonHTML();
    emptyState.hidden = true;
    resultCount.textContent = "Memuat katalog buku...";

    try {
        // Ambil SEMUA halaman dari backend. /books default hanya
        // mengembalikan 1 halaman (pagination.limit backend), jadi
        // ikuti pagination.total_page agar fitur katalog lama
        // (search, filter, urutkan, pagination 8 per halaman)
        // tetap bekerja atas kumpulan buku yang lengkap.
        let fetchedBooks = [];
        let page = 1;

        while (true) {
            const result = await apiRequest(
                page === 1 ? "/books" : `/books?page=${page}`
            );

            if (!Array.isArray(result.data)) {
                throw new Error(
                    `Format respons /books tidak sesuai: result.data harus array, ` +
                    `diterima ${result.data === null ? "null" : typeof result.data}. ` +
                    `Keys respons: ${Object.keys(result).join(", ")}`
                );
            }

            fetchedBooks = fetchedBooks.concat(result.data);

            const totalPage = Number(result.pagination?.total_page) || 1;
            if (page >= totalPage) break;
            page++;
        }

        // Samakan tipe & nama properti dengan yang dipakai kartu katalog:
        // - price dari MySQL bisa datang sebagai string "84000.00"
        // - deskripsi backend bernama synopsis, kartu membaca description
        const normalizedBooks = fetchedBooks.map((book) => ({
            ...book,
            price: Number(book.price),
            stock: Number(book.stock),
            description: book.description ?? book.synopsis ?? "",
        }));

        allBooks = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(normalizedBooks)
            : normalizedBooks;
        renderBooks();
    } catch (error) {
        console.error("Terjadi kesalahan:", error);

        bookList.innerHTML = `
            <div class="connection-error">
                <div class="state-icon" aria-hidden="true">!</div>
                <h2>Gagal Memuat Katalog Buku</h2>
                <p>
                    Koneksi ke layanan Lembar terputus.
                    Periksa jaringan stabil lalu coba muat ulang.
                </p>
                <button type="button" class="empty-primary-btn" id="retry-load">
                    ↻ Coba Muat Ulang
                </button>
            </div>
        `;

        const retryButton = bookList.querySelector("#retry-load");
        if (retryButton) {
            retryButton.addEventListener("click", () => {
                window.location.reload();
            });
        }

        emptyState.hidden = true;
        resultInfo.textContent = "Menampilkan 0 dari 0 novel";
    }
}
// ===== Update Nama Pengguna pada Navbar =====
function updateNavbarProfile() {
    const profileButton = document.querySelector(".profile-button");

    if (!profileButton) return;

    let session = null;

    try {
        session = JSON.parse(
            localStorage.getItem("lembar:session") || "null"
        );
    } catch (error) {
        session = null;
    }

    if (session && session.name) {
        const initials = session.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word.charAt(0))
            .join("")
            .toUpperCase();

        profileButton.textContent = `${initials} ${session.name}`;
    } else {
        profileButton.textContent = "Masuk";
        profileButton.href = "../login.html";
    }
}

updateNavbarProfile();

muatKatalog();
