// ===== Halaman Keranjang =====
// Isi keranjang dibaca dari localStorage kunci "lembar:cart"
// ({ idBuku: jumlah }) yang ditulis halaman Favorit/Katalog/Detail.

const cartLayout = document.getElementById("cart-layout");
const cartEmpty = document.getElementById("cart-empty");
const cartSubtitle = document.getElementById("cart-subtitle");
const cartItems = document.getElementById("cart-items");

const bonusTitle = document.getElementById("cart-bonus-title");
const bonusTier = document.getElementById("cart-bonus-tier");
const bonusFill = document.getElementById("cart-bonus-fill");
const bonusText = document.getElementById("cart-bonus-text");

const summaryCountLabel = document.getElementById("summary-count-label");
const summaryTotalPrice = document.getElementById("summary-total-price");
const summaryBonusPill = document.getElementById("summary-bonus-pill");
const summaryBonusName = document.getElementById("summary-bonus-name");
const summaryBonusRequirement = document.getElementById("summary-bonus-requirement");
const summaryEstimate = document.getElementById("summary-estimate");
const checkoutButton = document.getElementById("checkout-button");
const cartRecommendations = document.getElementById("cart-recommendations");
const emptyFavoriteCount = document.getElementById("empty-favorite-count");

const removeCartModal = document.getElementById("remove-cart-modal");
const removeItemCover = document.getElementById("remove-item-cover");
const removeItemCoverTitle = document.getElementById("remove-item-cover-title");
const removeItemTitle = document.getElementById("remove-item-title");
const removeItemMeta = document.getElementById("remove-item-meta");
const removeBonusNote = document.getElementById("remove-bonus-note");
const removeCancel = document.getElementById("remove-cancel");
const removeConfirm = document.getElementById("remove-confirm");

let pendingRemoveId = null;

let allBooks = [];

// Akses helper warna cover dengan aman: kalau favorites.js yang
// termuat adalah versi lama (cache browser) tanpa helper ini,
// pakai fallback burgundy daripada melempar error yang
// mematikan render item dan modal hapus.
function coverStyleForBook(book) {
    const helper = window.LembarFavorites && window.LembarFavorites.coverStyleForBook;

    return typeof helper === "function"
        ? helper(book)
        : { bg: "#801B35", fg: "#FFFFFF" };
}

function formatPrice(price) {
    return `Rp ${Number(price).toLocaleString("id-ID")}`;
}

function getCartItems() {
    if (!window.LembarFavorites) return [];

    return Object.entries(window.LembarFavorites.getCart())
        .map(([id, qty]) => ({
            book: allBooks.find((book) => book.id === Number(id)),
            qty: Number(qty) || 0,
        }))
        .filter((item) => item.book && item.qty > 0);
}

function stockPillHTML(book) {
    if (book.stock === 0) {
        return `<span class="katalog-stock empty">Stok Habis (0)</span>`;
    }

    const stokClass = book.stock <= 2 ? "low" : "available";
    return `<span class="katalog-stock ${stokClass}">Stok: ${book.stock}</span>`;
}

function cartItemHTML(item) {
    const { book, qty } = item;
    const subtotal = book.price * qty;
    const coverStyle = coverStyleForBook(book);

    return `
        <article class="cart-item">
            <a
                class="book-cover cart-cover"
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

            <div class="cart-item-info">
                <div class="favorite-labels cart-labels">
                    <span class="book-genre">${escapeHTML(book.genre)}</span>
                    ${stockPillHTML(book)}
                </div>

                <h3>
                    <a href="pages/detail-buku.html?id=${escapeHTML(book.id)}">${escapeHTML(book.title)}</a>
                </h3>
                <p class="favorite-author">${escapeHTML(book.author)}</p>
                <p class="cart-price-per">${formatPrice(book.price)} / buku</p>
            </div>

            <div class="cart-item-controls">
                <div>
                    <p class="cart-subtotal-label">Subtotal</p>
                    <p class="cart-subtotal-value">${formatPrice(subtotal)}</p>
                </div>

                <div class="cart-control-row">
                    <div class="qty-pill" aria-label="Jumlah ${escapeHTML(book.title)}">
                        <button
                            type="button"
                            data-qty-minus="${escapeHTML(book.id)}"
                            aria-label="Kurangi jumlah ${escapeHTML(book.title)}"
                            ${qty <= 1 ? "disabled" : ""}
                        >−</button>
                        <span>${qty}</span>
                        <button
                            type="button"
                            data-qty-plus="${escapeHTML(book.id)}"
                            aria-label="Tambah jumlah ${escapeHTML(book.title)}"
                            ${qty >= book.stock ? "disabled" : ""}
                        >+</button>
                    </div>

                    <button
                        type="button"
                        class="favorite-remove"
                        data-remove-cart="${escapeHTML(book.id)}"
                    >
                        Hapus
                    </button>
                </div>
            </div>
        </article>
    `;
}

function bonusNameForCount(count) {
    if (count >= 5) return "Canvas Tote Bag";
    if (count >= 3) return "Bookmark Lembar";
    return "";
}

function renderBonusRules(totalQty) {
    const rule0 = document.getElementById("bonus-rule-0");
    const rule1 = document.getElementById("bonus-rule-1");
    const rule2 = document.getElementById("bonus-rule-2");
    const status0 = document.getElementById("rule-status-0");
    const status1 = document.getElementById("rule-status-1");
    const status2 = document.getElementById("rule-status-2");

    if (!rule0 || !rule1 || !rule2) return;

    rule0.classList.toggle("is-current", totalQty < 3);
    rule1.classList.toggle("is-current", totalQty >= 3 && totalQty < 5);
    rule2.classList.toggle("is-current", totalQty >= 5);
    rule2.classList.toggle("is-tier2", totalQty >= 5);

    if (status0) status0.textContent = totalQty < 3 ? "Aktif" : "Terlewati";
    if (status1) {
        status1.textContent =
            totalQty >= 5 ? "Terlewati" : totalQty >= 3 ? "Aktif" : "Belum Aktif";
    }
    if (status2) {
        status2.textContent = totalQty >= 5 ? "Aktif" : "Belum Aktif";
    }
}

function renderPromo(totalQty) {
    bonusTitle.textContent = `Bonus Merchandise Keranjang (${totalQty} / 5 Buku)`;
    bonusFill.style.width = `${Math.min(totalQty / 5, 1) * 100}%`;

    if (totalQty >= 5) {
        bonusTier.textContent = "Tier 2: Tote Bag Aktif";
        bonusText.textContent =
            "Kamu sudah mencapai tier tertinggi Canvas Tote Bag. " +
            "Hanya hadiah tier tertinggi yang berlaku (tidak digabung).";
        summaryBonusPill.textContent = "GRATIS";
        summaryBonusName.textContent = "Canvas Tote Bag Eksklusif";
        summaryBonusRequirement.textContent = "Syarat Tier 2 terpenuhi (≥ 5 buku)";
    } else if (totalQty >= 3) {
        bonusTier.textContent = "Tier 1: Bookmark Aktif";
        bonusText.textContent =
            `Tambah ${5 - totalQty} buku lagi untuk upgrade ke Canvas Tote Bag eksklusif ` +
            "(hanya hadiah tertinggi).";
        summaryBonusPill.textContent = "GRATIS";
        summaryBonusName.textContent = "Bookmark Eksklusif Lembar";
        summaryBonusRequirement.textContent = "Syarat Tier 1 terpenuhi (≥ 3 buku)";
    } else {
        bonusTier.textContent = "Belum Ada Bonus";
        bonusText.textContent =
            `Tambah ${3 - totalQty} buku lagi untuk mendapatkan Bookmark gratis.`;
        summaryBonusPill.textContent = "—";
        summaryBonusName.textContent = "Belum ada bonus";
        summaryBonusRequirement.textContent =
            `Tambah ${3 - totalQty} buku lagi untuk Tier 1 (≥ 3 buku)`;
    }
    renderBonusRules(totalQty);
}

function renderRecommendations() {
    emptyFavoriteCount.textContent = window.LembarFavorites
        ? window.LembarFavorites.getIds().length
        : 0;

    const inCartIds = new Set(
        Object.keys(window.LembarFavorites ? window.LembarFavorites.getCart() : {})
            .map(Number)
    );

    const recommendations = allBooks
        .filter((book) => !inCartIds.has(book.id))
        .slice(0, 3);

    cartRecommendations.innerHTML = recommendations
        .map((book) => `
            <article class="cart-rec-card">
                <a
                    class="book-cover cart-rec-cover"
                    href="pages/detail-buku.html?id=${escapeHTML(book.id)}"
                    style="background-color: ${coverStyleForBook(book).bg}; color: ${coverStyleForBook(book).fg}"
                    aria-label="Lihat detail ${escapeHTML(book.title)}"
                >
                    ${
                        book.cover_url
                            ? `<img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">`
                            : `<span>${escapeHTML(book.title)}</span>`
                    }
                </a>

                <div class="cart-rec-info">
                    <h3>
                        <a href="pages/detail-buku.html?id=${escapeHTML(book.id)}">${escapeHTML(book.title)}</a>
                    </h3>
                    <p class="cart-rec-author">${escapeHTML(book.author)}</p>
                    <p class="cart-rec-price">${formatPrice(book.price)}</p>

                    <button
                        type="button"
                        class="add-cart-btn cart-rec-add"
                        data-quick-add="${escapeHTML(book.id)}"
                        ${book.stock === 0 ? "disabled" : ""}
                    >
                        ${book.stock === 0 ? "Stok Habis" : "+ Keranjang"}
                    </button>
                </div>
            </article>
        `)
        .join("");
}

function renderCart() {
    const items = getCartItems();
    const totalQty = items.reduce((total, item) => total + item.qty, 0);
    const subtotal = items.reduce(
        (total, item) => total + item.book.price * item.qty,
        0
    );

    cartSubtitle.textContent =
        `${totalQty} eksemplar novel fiksi dari ${items.length} judul • ` +
        "Ubah jumlah atau hapus item sebelum checkout simulasi";

    cartLayout.hidden = items.length === 0;
    cartEmpty.hidden = items.length !== 0;

    if (!items.length) renderRecommendations();

    cartItems.innerHTML = items.map(cartItemHTML).join("");

    summaryCountLabel.textContent = `Total Harga (${totalQty} Buku)`;
    summaryTotalPrice.textContent = formatPrice(subtotal);
    summaryEstimate.textContent = formatPrice(subtotal);
    checkoutButton.classList.toggle("is-disabled", items.length === 0);

    renderPromo(totalQty);
}

cartItems.addEventListener("click", (event) => {
    if (!window.LembarFavorites) return;

    const minusButton = event.target.closest("[data-qty-minus]");
    if (minusButton) {
        const id = Number(minusButton.dataset.qtyMinus);
        const qty = Number(window.LembarFavorites.getCart()[id] || 0);
        if (qty > 1) window.LembarFavorites.setCartQty(id, qty - 1);
        renderCart();
        return;
    }

    const plusButton = event.target.closest("[data-qty-plus]");
    if (plusButton) {
        const id = Number(plusButton.dataset.qtyPlus);
        const book = allBooks.find((item) => item.id === id);
        const qty = Number(window.LembarFavorites.getCart()[id] || 0);

        if (book && qty < book.stock) {
            window.LembarFavorites.setCartQty(id, qty + 1);
        }
        renderCart();
        return;
    }

    const removeButton = event.target.closest("[data-remove-cart]");
    if (removeButton) {
        openRemoveModal(Number(removeButton.dataset.removeCart));
    }
});

function openRemoveModal(id) {
    const item = getCartItems().find((entry) => entry.book.id === id);
    if (!item) return;

    pendingRemoveId = id;

    const modalCoverStyle = coverStyleForBook(item.book);
    removeItemCover.style.backgroundColor = modalCoverStyle.bg;
    removeItemCover.style.color = modalCoverStyle.fg;
    removeItemCoverTitle.textContent = item.book.title;
    removeItemTitle.textContent = item.book.title;
    removeItemMeta.textContent =
        `${item.book.author} • ${item.qty} buku × ${formatPrice(item.book.price)}`;

    const beforeCount = window.LembarFavorites.getCartCount();
    const afterCount = beforeCount - item.qty;
    const beforeBonus = bonusNameForCount(beforeCount);
    const afterBonus = bonusNameForCount(afterCount);

    if (beforeBonus && beforeBonus !== afterBonus) {
        removeBonusNote.hidden = false;
        removeBonusNote.textContent = afterBonus
            ? `Bonus ${beforeBonus} akan berubah menjadi ${afterBonus} sementara. ` +
              `Total buku menjadi ${afterCount} eksemplar.`
            : `Bonus ${beforeBonus} akan nonaktif sementara. ` +
              `Total buku menjadi ${afterCount} eksemplar (syarat Tier 1 minimal 3 buku).`;
    } else {
        removeBonusNote.hidden = true;
    }

    removeCartModal.hidden = false;
}

function closeRemoveModal() {
    pendingRemoveId = null;
    removeCartModal.hidden = true;
}

removeCancel.addEventListener("click", closeRemoveModal);

removeCartModal.addEventListener("click", (event) => {
    if (event.target === removeCartModal) closeRemoveModal();
});

removeConfirm.addEventListener("click", () => {
    if (pendingRemoveId === null || !window.LembarFavorites) return;

    window.LembarFavorites.removeFromCart(pendingRemoveId);
    closeRemoveModal();
    renderCart();
});

cartRecommendations.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-quick-add]");
    if (!addButton || addButton.disabled || !window.LembarFavorites) return;

    window.LembarFavorites.addToCartItem(Number(addButton.dataset.quickAdd), 1);
    renderCart();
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

async function muatKeranjang() {
    try {
        const fetchedBooks = await fetchAllBooks();
        allBooks = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
            : fetchedBooks;

        renderCart();
    } catch (error) {
        console.error("Terjadi kesalahan:", error);
        cartLayout.hidden = true;
        cartEmpty.hidden = false;
        cartEmpty.querySelector("p").textContent =
            "Maaf, data keranjang gagal ditampilkan.";
    }
}

// ===== Update Nama Pengguna pada Navbar =====
// Pola yang sama dengan Beranda (main.js), Katalog (katalog.js),
// dan Favorit (favorit.js): tampilkan nama akun yang sedang login,
// atau "Masuk" bila belum login.
function updateNavbarProfile() {
    const profileButton = document.querySelector(".profile-button");

    if (!profileButton) return;

    const session = window.LembarFavorites
        ? window.LembarFavorites.getSession()
        : null;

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
muatKeranjang();
