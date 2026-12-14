// ===== Halaman Favorit (pengguna) =====
// Daftar favoritnya milik akun yang login. Untuk sekarang (belum ada backend)
// daftar itu disimpan per browser lewat js/favorites.js (localStorage),
// nanti diganti fetch ke REST API pakai token sesi pengguna.
//
// Keranjang cuma ditambah hitungannya di sini (kunci "lembar:cart").
// Halaman Keranjang nanti membaca kunci yang sama.

const favoriteList = document.getElementById("favorite-list");
const favoriteEmpty = document.getElementById("favorite-empty");
const favoriteTotal = document.getElementById("favorite-total");
const promoText = document.getElementById("favorite-promo-text");
const promoButton = document.getElementById("favorite-promo-button");
const guestNotice = document.getElementById("guest-notice");
const adminNotice = document.getElementById("admin-notice");

const CART_KEY = "lembar:cart";

let allBooks = [];

function getSession() {
    try {
        const session = JSON.parse(localStorage.getItem("lembar:session") || "null");
        return session && typeof session === "object" ? session : null;
    } catch (error) {
        return null;
    }
}

function updateRoleNotices() {
    const session = getSession();

    guestNotice.hidden = Boolean(session);
    adminNotice.hidden = !(session && session.role === "admin");
}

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
        // localStorage tidak tersedia -> abaikan, badge tetap diupdate dari memori sesi ini.
    }
}

function getCartCount() {
    return Object.values(getCart()).reduce(
        (total, qty) => total + (Number(qty) || 0),
        0
    );
}

function addToCart(id) {
    const cart = getCart();
    cart[id] = (cart[id] || 0) + 1;
    saveCart(cart);

    if (window.LembarFavorites) {
        window.LembarFavorites.updateNavbarCount();
    }
}

function formatPrice(price) {
    return `Rp ${Number(price).toLocaleString("id-ID")}`;
}

function stockPillHTML(book) {
    if (book.stock === 0) {
        return `<span class="katalog-stock empty">Stok Habis (0)</span>`;
    }

    const stokClass = book.stock <= 2 ? "low" : "available";
    return `<span class="katalog-stock ${stokClass}">Stok: ${book.stock}</span>`;
}

function favoriteCardHTML(book) {
    const habis = book.stock === 0;
    const coverHelper = window.LembarFavorites && window.LembarFavorites.coverStyleForBook;
    const coverStyle = typeof coverHelper === "function"
        ? coverHelper(book)
        : { bg: "#801B35", fg: "#FFFFFF" };

    return `
        <article class="favorite-card${habis ? " is-out" : ""}">
            <div class="favorite-cover-area">
                <button
                    type="button"
                    class="favorite-btn favorite-heart active"
                    data-remove-favorite="${escapeHTML(book.id)}"
                    aria-pressed="true"
                    aria-label="Hapus ${escapeHTML(book.title)} dari Favorit"
                >♥</button>

                <a
                    class="book-cover favorite-cover"
                    href="pages/detail-buku.html?id=${escapeHTML(book.id)}"
                    style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                    aria-label="Lihat detail ${escapeHTML(book.title)}"
                >
                    ${
                        book.cover_url
                            ? `<img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">`
                            : `
                            <span>${escapeHTML(book.title)}</span>
                            <small>${escapeHTML(book.author)}</small>
                            `
                    }
                </a>
            </div>

            <div class="favorite-info">
                <div class="favorite-labels">
                    <span class="book-genre">${escapeHTML(book.genre)}</span>
                    ${stockPillHTML(book)}
                </div>

                <h3>
                    <a href="pages/detail-buku.html?id=${escapeHTML(book.id)}">${escapeHTML(book.title)}</a>
                </h3>
                <p class="favorite-author">${escapeHTML(book.author)}</p>
                <p class="favorite-price">${formatPrice(book.price)}</p>

                <div class="favorite-actions">
                    <button
                        type="button"
                        class="add-cart-btn"
                        data-move-cart="${escapeHTML(book.id)}"
                        ${habis ? "disabled" : ""}
                    >
                        ${habis ? "Stok Sedang Habis" : "+ Pindah ke Keranjang"}
                    </button>

                    <button
                        type="button"
                        class="favorite-remove"
                        data-remove-favorite="${escapeHTML(book.id)}"
                    >
                        Hapus
                    </button>
                </div>
            </div>
        </article>
    `;
}

function renderPromo() {
    const cartCount = getCartCount();

    let text;

    if (cartCount >= 5) {
        text =
            `Keranjangmu berisi ${cartCount} buku — kamu sudah mencapai ` +
            "tier tertinggi Canvas Tote Bag.";
    } else if (cartCount >= 3) {
        text =
            `Keranjangmu berisi ${cartCount} buku (Tier 1 Bookmark Aktif). ` +
            `Tambah ${5 - cartCount} buku lagi untuk otomatis upgrade ke Canvas Tote Bag.`;
    } else {
        text =
            `Keranjangmu berisi ${cartCount} buku. ` +
            `Tambah ${3 - cartCount} buku lagi untuk mendapatkan Bookmark gratis.`;
    }

    promoText.textContent = text;
    promoButton.textContent = `Buka Keranjang (${cartCount}) →`;
}

function getFavoriteBooks() {
    if (!window.LembarFavorites) return [];

    return window.LembarFavorites
        .getIds()
        .map((id) => allBooks.find((book) => book.id === id))
        .filter(Boolean);
}

function renderFavorites() {
    const favoriteBooks = getFavoriteBooks();

    favoriteTotal.textContent = `${favoriteBooks.length} Buku Disimpan`;
    favoriteList.innerHTML = favoriteBooks.map(favoriteCardHTML).join("");
    favoriteEmpty.hidden = favoriteBooks.length !== 0;

    updateRoleNotices();
    renderPromo();
}

// Satu listener untuk semua tombol di dalam grid.
// "Pindah ke Keranjang" = tambah ke cart storage, lalu lepas dari favorit.
// "Hapus" dan ikon hati = lepas dari favorit saja.
favoriteList.addEventListener("click", (event) => {
    const moveButton = event.target.closest("[data-move-cart]");

    if (moveButton) {
        if (moveButton.disabled || !window.LembarFavorites) return;

        if (window.LembarFavorites.requireLogin()) return;

        const id = Number(moveButton.dataset.moveCart);
        addToCart(id);
        window.LembarFavorites.toggle(id);
        renderFavorites();
        return;
    }

    const removeButton = event.target.closest("[data-remove-favorite]");

    if (removeButton && window.LembarFavorites) {
        window.LembarFavorites.toggle(Number(removeButton.dataset.removeFavorite));
        renderFavorites();
    }
});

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

    return fetchedBooks.map((book) => ({
        ...book,
        price: Number(book.price),
        stock: Number(book.stock),
    }));
}

async function muatFavorit() {
    try {
        const fetchedBooks = await fetchAllBooks();
        allBooks = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
            : fetchedBooks;
        renderFavorites();
    } catch (error) {
        console.error("Terjadi kesalahan:", error);
        favoriteList.innerHTML = "<p>Maaf, data novel favorit gagal ditampilkan.</p>";
        favoriteEmpty.hidden = true;
        updateRoleNotices();
        renderPromo();
    }
}

// ===== Update Nama Pengguna pada Navbar =====
// Pola yang sama dengan Beranda (main.js) dan Katalog (katalog.js):
// tampilkan nama akun yang sedang login, atau "Masuk" bila belum login.
function updateNavbarProfile() {
    const profileButton = document.querySelector(".profile-button");

    if (!profileButton) return;

    const session = getSession();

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
        profileButton.href = "login.html";
    }
}

updateNavbarProfile();
muatFavorit();
