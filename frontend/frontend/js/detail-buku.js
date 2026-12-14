// ===== Halaman Detail Buku =====
// Buku yang dibuka ditentukan dari URL: detail-buku.html?id=8
// ID itu yang dipakai memanggil GET /api/books/:id di backend.
// (Dulu halaman ini mencari ID di data/books.json lokal, jadi
//  ID yang sama membuka buku yang berbeda dari backend.)

const detailLayout = document.getElementById("detail-layout");
const similarSection = document.getElementById("similar-section");
const notFound = document.getElementById("detail-not-found");

const breadcrumbGenre = document.getElementById("breadcrumb-genre");
const breadcrumbTitle = document.getElementById("breadcrumb-title");

const detailCover = document.getElementById("detail-cover");
const coverTitle = document.getElementById("cover-title");
const coverAuthor = document.getElementById("cover-author");
const detailMeta = document.getElementById("detail-meta");

const detailPills = document.getElementById("detail-pills");
const detailTitle = document.getElementById("detail-title");
const detailByline = document.getElementById("detail-byline");
const detailPrice = document.getElementById("detail-price");
const detailSynopsis = document.getElementById("detail-synopsis");
const detailStockAlert = document.getElementById("detail-stock-alert");
const similarTitle = document.getElementById("similar-title");

const qtyValue = document.getElementById("qty-value");
const qtyMinus = document.getElementById("qty-minus");
const qtyPlus = document.getElementById("qty-plus");
const addToCart = document.getElementById("add-to-cart");
const favoriteToggle = document.getElementById("favorite-toggle");

const similarList = document.getElementById("similar-list");

let currentBook = null;
let qty = 1;

// Warna cover fallback (cover_url null) — palet yang sama dengan
// Beranda dan Katalog, dipilih berdasarkan ID buku lewat helper
// bersama di favorites.js, supaya buku yang sama berwarna sama
// di semua halaman.
function coverStyleForBook(book) {
    const helper = window.LembarFavorites && window.LembarFavorites.coverStyleForBook;

    return typeof helper === "function"
        ? helper(book)
        : { bg: "#801B35", fg: "#FFFFFF" };
}

function formatPrice(price) {
    return `Rp ${Number(price).toLocaleString("id-ID")}`;
}

// Samakan tipe properti backend dengan yang dipakai halaman detail:
// price dari MySQL bisa datang sebagai string "68000.00", dan
// deskripsi backend bernama synopsis.
function normalizeBook(book) {
    return {
        ...book,
        id: Number(book.id),
        price: Number(book.price),
        stock: Number(book.stock),
        description: book.description ?? book.synopsis ?? "",
    };
}

function withStockOverrides(books) {
    return window.LembarFavorites
        ? window.LembarFavorites.applyStockOverrides(books)
        : books;
}

// Ambil semua buku untuk bagian rekomendasi. Backend /books
// berpaginasi (default 1 halaman = 10 buku), jadi ikuti
// pagination.total_page seperti di halaman Katalog.
async function fetchAllBooks() {
    let fetchedBooks = [];
    let page = 1;

    while (true) {
        const result = await apiRequest(
            page === 1 ? "/books" : `/books?page=${page}`
        );

        if (!Array.isArray(result.data)) {
            throw new Error(
                `Format respons /books tidak sesuai: result.data harus array, ` +
                `diterima ${result.data === null ? "null" : typeof result.data}.`
            );
        }

        fetchedBooks = fetchedBooks.concat(result.data);

        const totalPage = Number(result.pagination?.total_page) || 1;
        if (page >= totalPage) break;
        page++;
    }

    return withStockOverrides(fetchedBooks.map(normalizeBook));
}

function metaChip(label, value) {
    if (value === undefined || value === null || value === "") return "";

    return `
        <div class="meta-chip">
            <small>${escapeHTML(label)}</small>
            <strong>${escapeHTML(value)}</strong>
        </div>
    `;
}

function syncQtyUI() {
    const habis = !currentBook || currentBook.stock === 0;

    qtyValue.textContent = qty;
    qtyMinus.disabled = habis || qty <= 1;
    qtyPlus.disabled = habis || qty >= currentBook.stock;
}

function syncFavoriteButton() {
    if (!currentBook || !window.LembarFavorites) return;

    const saved = window.LembarFavorites.has(currentBook.id);

    favoriteToggle.classList.toggle("active", saved);
    favoriteToggle.textContent = saved ? "Tersimpan di Favorit" : "Simpan di Favorit";
    favoriteToggle.setAttribute("aria-pressed", saved);
}

function similarCardHTML(book) {
    const habis = book.stock === 0;
    const coverStyle = coverStyleForBook(book);

    return `
        <article class="similar-card">
            <a
                class="book-cover similar-cover"
                href="detail-buku.html?id=${escapeHTML(book.id)}"
                style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                aria-label="Lihat detail ${escapeHTML(book.title)}"
            >
                ${
                    book.cover_url
                        ? `<img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">`
                        : `<span>${escapeHTML(book.title)}</span>`
                }
            </a>

            <div class="similar-info">
                <h3>
                    <a href="detail-buku.html?id=${escapeHTML(book.id)}">${escapeHTML(book.title)}</a>
                </h3>
                <p class="similar-author">${escapeHTML(book.author)}</p>
                <p class="similar-price">${formatPrice(book.price)}</p>

                <button
                    type="button"
                    class="add-cart-btn similar-cart-btn"
                    data-add-cart="${escapeHTML(book.id)}"
                    ${habis ? "disabled" : ""}
                >
                    ${habis ? "Stok Habis" : "+ Keranjang"}
                </button>
            </div>
        </article>
    `;
}

function renderSimilar(book, books) {
    let similar;

    if (book.stock === 0) {
        // Stok habis: rekomendasikan buku penulis yang sama yang masih
        // tersedia, sesuai state di desain. Judul bagian ikut berubah.
        if (similarTitle) {
            similarTitle.textContent = `Novel ${book.author} Lainnya yang Stoknya Tersedia`;
        }

        const sameAuthorAvailable = books.filter(
            (item) =>
                item.id !== book.id &&
                item.author === book.author &&
                item.stock > 0
        );
        const othersAvailable = books.filter(
            (item) =>
                item.id !== book.id &&
                item.author !== book.author &&
                item.stock > 0
        );

        similar = [...sameAuthorAvailable, ...othersAvailable].slice(0, 3);
    } else {
        if (similarTitle) {
            similarTitle.textContent = "Novel Serupa untuk Kamu";
        }

        // Prioritas: genre yang sama dulu, sisanya buku lain, total 3 kartu.
        const sameGenre = books.filter(
            (item) => item.id !== book.id && item.genre === book.genre
        );
        const others = books.filter(
            (item) => item.id !== book.id && item.genre !== book.genre
        );

        similar = [...sameGenre, ...others].slice(0, 3);
    }

    similarList.innerHTML = similar.map(similarCardHTML).join("");
    similarSection.hidden = similar.length === 0;
}

function renderDetail(book) {
    document.title = `${book.title} | Lembar`;

    breadcrumbGenre.textContent = book.genre;

    // Katalog membaca ?genre= dari label tombolnya (bahasa Indonesia),
    // sedangkan genre backend berbahasa Inggris. Petakan supaya
    // klik breadcrumb mendarat di filter yang benar.
    const katalogGenreLabels = {
        "Fantasy": "Fantasi",
        "Science Fiction": "Sci-Fi",
        "Romance": "Romansa",
        "Action": "Fiksi Aksi",
        "Mystery": "Misteri",
    };
    const katalogGenre = katalogGenreLabels[book.genre];

    // Genre backend tanpa tombol padanan di katalog (Comedy, Horror,
    // Thriller, dst.) tidak dipaksakan sebagai parameter filter —
    // kembali ke katalog polos saja.
    breadcrumbGenre.href = katalogGenre
        ? `katalog.html?genre=${encodeURIComponent(katalogGenre)}`
        : "katalog.html";
    breadcrumbTitle.textContent = book.title;

    const coverStyle = coverStyleForBook(book);
    detailCover.style.backgroundColor = coverStyle.bg;
    detailCover.style.color = coverStyle.fg;
    coverTitle.textContent = book.title;
    coverAuthor.textContent = book.author;

    // Cover dari backend (cover_url) menggantikan cover teks.
    const existingCoverImage = detailCover.querySelector("img.detail-cover-img");
    if (existingCoverImage) existingCoverImage.remove();

    if (book.cover_url) {
        const coverImage = document.createElement("img");
        coverImage.className = "detail-cover-img";
        coverImage.src = book.cover_url;
        coverImage.alt = `Sampul ${book.title}`;
        detailCover.appendChild(coverImage);
    }

    detailMeta.innerHTML = [
        metaChip("Halaman", book.pages ? `${book.pages} hlm` : ""),
        metaChip("Format", book.format),
        metaChip("Bahasa", book.language),
    ].join("");

    const habis = book.stock === 0;
    const pills = [
        `<span class="detail-pill genre">${escapeHTML(book.genre)}</span>`,
        habis
            ? `<span class="detail-pill stock-empty">Stok Habis</span>`
            : `<span class="detail-pill stock-available">Stok Tersedia: ${escapeHTML(book.stock)}</span>`,
    ];

    if (book.editorPick) {
        pills.push(`<span class="detail-pill editor">Pilihan Editor</span>`);
    }

    detailPills.innerHTML = pills.join("");

    detailTitle.textContent = book.title;

    const bylineParts = [
        `oleh ${book.author}`,
        book.publisher,
        book.isbn ? `ISBN ${book.isbn}` : "",
    ].filter(Boolean);

    detailByline.textContent = bylineParts.join(" • ");
    detailPrice.textContent = formatPrice(book.price);
    detailSynopsis.textContent =
        book.synopsis || book.description || "Sinopsis belum tersedia untuk buku ini.";

    qty = 1;
    syncQtyUI();

    addToCart.disabled = habis;
    if (detailStockAlert) detailStockAlert.hidden = !habis;

    addToCart.textContent = habis ? "Stok Tidak Tersedia" : "+ Tambah ke Keranjang";

    syncFavoriteButton();
}

qtyMinus.addEventListener("click", () => {
    if (qty > 1) {
        qty--;
        syncQtyUI();
    }
});

qtyPlus.addEventListener("click", () => {
    if (currentBook && qty < currentBook.stock) {
        qty++;
        syncQtyUI();
    }
});

addToCart.addEventListener("click", () => {
    if (!currentBook || !window.LembarFavorites || addToCart.disabled) return;

    if (window.LembarFavorites.requireLogin()) return;

    window.LembarFavorites.addToCartItem(currentBook.id, qty);

    const originalText = addToCart.textContent;
    addToCart.textContent = "Ditambahkan ✓";
    setTimeout(() => {
        addToCart.textContent = originalText;
    }, 1200);
});

// Klik favorit: simpan/ubah di localStorage lewat favorites.js.
// Angka "Favorit (n)" di navbar ikut keupdate dari sana.
favoriteToggle.addEventListener("click", () => {
    if (!currentBook || !window.LembarFavorites) return;

    if (window.LembarFavorites.requireLogin()) return;

    window.LembarFavorites.toggle(currentBook.id);
    syncFavoriteButton();
});

// Tombol keranjang di kartu rekomendasi: perilaku sama seperti
// tombol keranjang utama (cek login, lalu tambahkan 1 eksemplar).
similarList.addEventListener("click", (event) => {
    const cartButton = event.target.closest("[data-add-cart]");
    if (!cartButton || cartButton.disabled || !window.LembarFavorites) return;

    if (window.LembarFavorites.requireLogin()) return;

    window.LembarFavorites.addToCartItem(Number(cartButton.dataset.addCart), 1);

    const originalText = cartButton.textContent;
    cartButton.textContent = "Ditambahkan ✓";
    setTimeout(() => {
        cartButton.textContent = originalText;
    }, 1200);
});

// ===== Update Nama Pengguna pada Navbar =====
// Pola yang sama dengan Beranda (main.js) dan Katalog (katalog.js):
// tampilkan nama akun yang login, atau "Masuk" kalau belum login.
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

function showNotFound() {
    detailLayout.hidden = true;
    similarSection.hidden = true;
    notFound.hidden = false;
}

async function muatDetail() {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("id"));

    // Tanpa ID yang valid tidak ada buku yang bisa diminta ke backend.
    // (Dulu: diam-diam jatuh ke buku pertama di data lokal.)
    if (!params.has("id") || !Number.isInteger(id) || id <= 0) {
        showNotFound();
        return;
    }

    try {
        const result = await apiRequest("/books/" + id);
        const fetchedBook = result.data;

        if (
            !fetchedBook ||
            typeof fetchedBook !== "object" ||
            Array.isArray(fetchedBook)
        ) {
            throw new Error(
                `Format respons /books/${id} tidak sesuai: ` +
                `result.data harus objek buku tunggal.`
            );
        }

        const normalizedBook = normalizeBook(fetchedBook);
        const books = withStockOverrides([normalizedBook]);
        const book = books[0];

        // Pengaman terakhir: halaman hanya boleh menampilkan buku
        // dengan ID yang sama persis dengan yang diminta dari URL.
        if (!book || Number(book.id) !== id) {
            showNotFound();
            return;
        }

        currentBook = book;
        renderDetail(book);

        // Rekomendasi gagal tidak boleh menggagalkan detail utamanya.
        try {
            const allBooks = await fetchAllBooks();
            renderSimilar(book, allBooks);
        } catch (error) {
            console.error("Rekomendasi gagal dimuat:", error);
            similarSection.hidden = true;
        }
    } catch (error) {
        console.error("Terjadi kesalahan:", error);
        showNotFound();
    }
}

updateNavbarProfile();
muatDetail();
