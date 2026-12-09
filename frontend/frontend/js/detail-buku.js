// ===== Halaman Detail Buku =====
// Buku yang dibuka ditentukan dari URL:
//   detail-buku.html?id=1            (dipakai kartu di katalog)
//   detail-buku.html?slug=laut-bercerita
// Kalau tidak ada parameter sama sekali, tampilkan buku pertama.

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

const qtyValue = document.getElementById("qty-value");
const qtyMinus = document.getElementById("qty-minus");
const qtyPlus = document.getElementById("qty-plus");
const addToCart = document.getElementById("add-to-cart");
const favoriteToggle = document.getElementById("favorite-toggle");

const similarList = document.getElementById("similar-list");

let currentBook = null;
let qty = 1;

function slugify(text) {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

function formatPrice(price) {
    return `Rp ${Number(price).toLocaleString("id-ID")}`;
}

function findBook(books) {
    const params = new URLSearchParams(window.location.search);
    const hasParam = params.has("id") || params.has("slug");
    const id = Number(params.get("id"));
    const slug = params.get("slug");

    const found = books.find((book) =>
        (Number.isFinite(id) && book.id === id) ||
        (slug && slugify(book.title) === slug)
    );

    if (hasParam && !found) return null;
    return found || books[0] || null;
}

function metaChip(label, value) {
    if (value === undefined || value === null || value === "") return "";

    return `
        <div class="meta-chip">
            <small>${label}</small>
            <strong>${value}</strong>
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

    return `
        <article class="similar-card">
            <a
                class="book-cover similar-cover"
                href="detail-buku.html?id=${book.id}"
                style="background-color: ${book.coverColor}"
                aria-label="Lihat detail ${book.title}"
            >
                <span>${book.title}</span>
            </a>

            <div class="similar-info">
                <h3>
                    <a href="detail-buku.html?id=${book.id}">${book.title}</a>
                </h3>
                <p class="similar-author">${book.author}</p>
                <p class="similar-price">${formatPrice(book.price)}</p>

                <button
                    type="button"
                    class="add-cart-btn similar-cart-btn"
                    data-add-cart="${book.id}"
                    ${habis ? "disabled" : ""}
                >
                    ${habis ? "Stok Habis" : "+ Keranjang"}
                </button>
            </div>
        </article>
    `;
}

function renderSimilar(book, books) {
    // Prioritas: genre yang sama dulu, sisanya buku lain, total 3 kartu.
    const sameGenre = books.filter(
        (item) => item.id !== book.id && item.genre === book.genre
    );
    const others = books.filter(
        (item) => item.id !== book.id && item.genre !== book.genre
    );

    const similar = [...sameGenre, ...others].slice(0, 3);
    similarList.innerHTML = similar.map(similarCardHTML).join("");
    similarSection.hidden = similar.length === 0;
}

function renderDetail(book) {
    document.title = `${book.title} | Lembar`;

    breadcrumbGenre.textContent = book.genre;
    breadcrumbGenre.href = `katalog.html?genre=${encodeURIComponent(book.genre)}`;
    breadcrumbTitle.textContent = book.title;

    detailCover.style.backgroundColor = book.coverColor;
    coverTitle.textContent = book.title;
    coverAuthor.textContent = book.author;

    detailMeta.innerHTML = [
        metaChip("Halaman", book.pages ? `${book.pages} hlm` : ""),
        metaChip("Format", book.format),
        metaChip("Bahasa", book.language),
    ].join("");

    const habis = book.stock === 0;
    const pills = [
        `<span class="detail-pill genre">${book.genre}</span>`,
        habis
            ? `<span class="detail-pill stock-empty">Stok Habis</span>`
            : `<span class="detail-pill stock-available">Stok Tersedia: ${book.stock}</span>`,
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
    addToCart.textContent = habis ? "Stok Habis" : "+ Tambah ke Keranjang";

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

async function muatDetail() {
    try {
        const response = await fetch("../data/books.json", { cache: "no-store" });
        if (!response.ok) {
            throw new Error("Gagal mengambil data buku");
        }

        const fetchedBooks = await response.json();
        const books = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
            : fetchedBooks;
        const book = findBook(books);

        if (!book) {
            detailLayout.hidden = true;
            similarSection.hidden = true;
            notFound.hidden = false;
            return;
        }

        currentBook = book;
        renderDetail(book);
        renderSimilar(book, books);
    } catch (error) {
        console.error("Terjadi kesalahan:", error);
        detailLayout.hidden = true;
        similarSection.hidden = true;
        notFound.hidden = false;
    }
}

muatDetail();
