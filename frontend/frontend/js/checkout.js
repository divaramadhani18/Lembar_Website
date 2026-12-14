// ===== Checkout Simulasi =====
// Checkout di Lembar bersifat instan: membuka halaman ini dengan keranjang
// terisi langsung membuat pesanan simulasi, mengurangi stok katalog
// (disimpan sebagai override), mencatatnya ke riwayat, lalu mengosongkan
// keranjang. Refresh halaman membaca pesanan terakhir dari sessionStorage,
// tidak membuat pesanan dobel.

const checkoutLayout = document.getElementById("checkout-layout");
const checkoutEmpty = document.getElementById("checkout-empty");
const checkoutBanner = document.getElementById("checkout-banner");
const checkoutProfile = document.getElementById("checkout-profile");

const buyerName = document.getElementById("buyer-name");
const buyerEmail = document.getElementById("buyer-email");
const buyerNote = document.getElementById("buyer-note");

const checkoutItemsTitle = document.getElementById("checkout-items-title");
const checkoutItems = document.getElementById("checkout-items");
const checkoutBonus = document.getElementById("checkout-bonus");
const checkoutBonusText = document.getElementById("checkout-bonus-text");
const checkoutBonusSub = document.getElementById("checkout-bonus-sub");
const checkoutTotal = document.getElementById("checkout-total");

const orderId = document.getElementById("order-id");
const orderDate = document.getElementById("order-date");
const orderBonus = document.getElementById("order-bonus");
const orderTotal = document.getElementById("order-total");
const orderStockNote = document.getElementById("order-stock-note");

const stockAlert = document.getElementById("stock-alert");
const stockAlertText = document.getElementById("stock-alert-text");
const stockCheckLayout = document.getElementById("stock-check-layout");
const stockProblemWrap = document.getElementById("stock-problem-wrap");
const stockProblemLabel = document.getElementById("stock-problem-label");
const stockProblemItems = document.getElementById("stock-problem-items");
const stockSafeWrap = document.getElementById("stock-safe-wrap");
const stockSafeLabel = document.getElementById("stock-safe-label");
const stockSafeItems = document.getElementById("stock-safe-items");
const stockSummaryCount = document.getElementById("stock-summary-count");
const stockSummaryProblems = document.getElementById("stock-summary-problems");
const stockSummaryTotal = document.getElementById("stock-summary-total");
const stockWarningText = document.getElementById("stock-warning-text");
const stockConfirmButton = document.getElementById("stock-confirm-button");

let currentBooks = [];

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

function bonusForTotal(totalQty) {
    if (totalQty >= 5) return "Canvas Tote Bag";
    if (totalQty >= 3) return "Bookmark Lembar";
    return "";
}

function getBuyerInfo() {
    let profile = null;
    let session = null;

    try {
        profile = JSON.parse(localStorage.getItem("lembar:profile") || "null");
    } catch (error) {
        profile = null;
    }

    if (window.LembarFavorites) {
        session = window.LembarFavorites.getSession();
    }

    const email = (profile && profile.email) || (session && session.email) || "nadia.putri@lembar.id";
    const name =
        (profile && profile.name) ||
        (session && session.name) ||
        email
            .split("@")[0]
            .split(/[._-]+/)
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

    return { name: name || "Nadia Putri", email };
}

function updateCheckoutProfile(name) {
    const nameParts = (typeof name === "string" ? name.trim() : "")
        .split(/\s+/)
        .filter(Boolean);
    const firstName = nameParts[0] || "Profil";
    const initials = nameParts
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("") || "P";
    const displayName = nameParts.join(" ") || firstName;

    checkoutProfile.textContent = `${initials} ${firstName} ▾`;
    checkoutProfile.setAttribute("aria-label", `Profil ${displayName}`);
}

// Warna cover item pesanan: pakai coverColor lama kalau ada
// (pesanan simulasi lama), selain itu palet per-ID yang sama
// dengan Beranda/Katalog lewat helper favorites.js.
function coverStyleForCheckoutItem(item) {
    if (typeof item.coverColor === "string" && /^#[\da-f]{6}$/i.test(item.coverColor)) {
        return { bg: item.coverColor, fg: "#FFFFFF" };
    }

    const helper = window.LembarFavorites && window.LembarFavorites.coverStyleForBook;

    return typeof helper === "function"
        ? helper({ id: item.bookId ?? item.id })
        : { bg: "#801B35", fg: "#FFFFFF" };
}

function checkoutItemHTML(item) {
    const coverStyle = coverStyleForCheckoutItem(item);

    return `
        <div class="checkout-item">
            <div
                class="book-cover checkout-cover"
                style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                aria-hidden="true"
            >
                ${
                    item.cover_url
                        ? `<img src="${escapeHTML(item.cover_url)}" alt="">`
                        : `<span>${escapeHTML(item.title)}</span>`
                }
            </div>

            <div class="checkout-item-info">
                <h3>${escapeHTML(item.title)}</h3>
                <p>${escapeHTML(item.author)} • ${escapeHTML(item.qty)} × ${formatPrice(item.price)}</p>
            </div>

            <strong>${formatPrice(item.price * item.qty)}</strong>
        </div>
    `;
}

function renderOrder(order) {
    const buyer = getBuyerInfo();

    updateCheckoutProfile(buyer.name);
    buyerName.textContent = buyer.name;
    buyerEmail.textContent = buyer.email;
    buyerNote.textContent = order.bonusName
        ? `Simulasi pembelian novel fiksi & klaim bonus ${order.bonusName}.`
        : "Simulasi pembelian novel fiksi.";

    checkoutItemsTitle.textContent = `Rincian Item & Bonus (${order.totalQty} Buku)`;
    checkoutItems.innerHTML = order.items.map(checkoutItemHTML).join("");

    if (order.bonusName) {
        checkoutBonus.hidden = false;
        checkoutBonusText.textContent =
            order.bonusName === "Canvas Tote Bag"
                ? "Bonus Merchandise: Canvas Tote Bag Eksklusif"
                : "Bonus Merchandise: Bookmark Eksklusif Lembar";
        checkoutBonusSub.textContent =
            order.bonusName === "Canvas Tote Bag"
                ? "Otomatis aktif untuk total ≥ 5 buku (Tier 2)"
                : "Otomatis aktif untuk total ≥ 3 buku (Tier 1)";
    } else {
        checkoutBonus.hidden = true;
    }

    checkoutTotal.textContent = formatPrice(order.totalPrice);

    orderId.textContent = `ID Pesanan: #${order.id}`;
    orderDate.textContent = formatOrderDate(order.dateISO);
    orderBonus.textContent = order.bonusName || "—";
    orderTotal.textContent = formatPrice(order.totalPrice);
    orderStockNote.textContent =
        "Stok katalog otomatis diperbarui setelah pesanan dibuat. " +
        `(${order.items.map((item) => `${item.title}: ${item.stockAfter}`).join(", ")})`;
}

function createOrderFromCart(books) {
    if (!window.LembarFavorites) return null;

    const cart = window.LembarFavorites.getCart();

    const items = Object.entries(cart)
        .map(([id, qty]) => {
            const book = books.find((item) => item.id === Number(id));
            const jumlah = Number(qty) || 0;

            if (!book || jumlah <= 0) return null;

            return {
                bookId: book.id,
                title: book.title,
                author: book.author,
                price: book.price,
                coverColor: book.coverColor || null,
                cover_url: book.cover_url || null,
                qty: jumlah,
                stockAfter: Math.max(0, book.stock - jumlah),
            };
        })
        .filter(Boolean);

    if (!items.length) return null;

    const totalQty = items.reduce((total, item) => total + item.qty, 0);
    const totalPrice = items.reduce(
        (total, item) => total + item.price * item.qty,
        0
    );
    const now = new Date();
    const orders = window.LembarFavorites.getOrders();

    const buyer = getBuyerInfo();

    const order = {
        id: `LMB-${now.getFullYear()}-${String(orders.length + 1).padStart(3, "0")}`,
        dateISO: now.toISOString(),
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        items,
        totalQty,
        totalPrice,
        bonusName: bonusForTotal(totalQty),
    };

    orders.push(order);
    window.LembarFavorites.saveOrders(orders);

    items.forEach((item) => {
        window.LembarFavorites.setStockOverride(item.bookId, item.stockAfter);
    });

    window.LembarFavorites.clearCart();

    try {
        sessionStorage.setItem("lembar:last-order", order.id);
    } catch (error) {
        // abaikan, refresh tetap aman karena keranjang sudah kosong
    }

    return order;
}

function getLastOrder() {
    if (!window.LembarFavorites) return null;

    let lastOrderId = null;

    try {
        lastOrderId = sessionStorage.getItem("lembar:last-order");
    } catch (error) {
        lastOrderId = null;
    }

    if (!lastOrderId) return null;

    return (
        window.LembarFavorites
            .getOrders()
            .find((order) => order.id === lastOrderId) || null
    );
}

function getCartItemsWithBooks(books) {
    if (!window.LembarFavorites) return [];

    return Object.entries(window.LembarFavorites.getCart())
        .map(([id, qty]) => ({
            book: books.find((book) => book.id === Number(id)),
            qty: Number(qty) || 0,
        }))
        .filter((item) => item.book && item.qty > 0);
}

function stockProblemHTML(item) {
    const { book, qty } = item;
    const coverStyle = coverStyleForCheckoutItem(book);

    return `
        <div class="stock-item is-problem">
            <div
                class="book-cover checkout-cover"
                style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                aria-hidden="true"
            >
                ${
                    book.cover_url
                        ? `<img src="${escapeHTML(book.cover_url)}" alt="">`
                        : `<span>${escapeHTML(book.title)}</span>`
                }
            </div>

            <div class="checkout-item-info">
                <span class="detail-pill stock-empty">
                    Dipesan: ${escapeHTML(qty)} • Tersedia: ${escapeHTML(book.stock)}
                </span>
                <h3>${escapeHTML(book.title)}</h3>
                <p>${escapeHTML(book.author)} • ${escapeHTML(book.genre)} • ${formatPrice(book.price)} / buku</p>

                <div class="stock-item-actions">
                    ${
                        book.stock > 0
                            ? `<button
                                type="button"
                                class="add-cart-btn stock-adjust-btn"
                                data-adjust-stock="${escapeHTML(book.id)}"
                            >
                                Sesuaikan Otomatis ke ${escapeHTML(book.stock)} Buku
                            </button>`
                            : ""
                    }
                    <button
                        type="button"
                        class="favorite-remove"
                        data-remove-stock-item="${escapeHTML(book.id)}"
                    >
                        Hapus Item
                    </button>
                </div>
            </div>

            <div class="stock-item-total">
                <strong>${formatPrice(book.price * qty)}</strong>
                <p>Memesan ${qty}</p>
            </div>
        </div>
    `;
}

function stockSafeHTML(item) {
    const { book, qty } = item;
    const coverStyle = coverStyleForCheckoutItem(book);

    return `
        <div class="stock-item is-safe">
            <div
                class="book-cover checkout-cover"
                style="background-color: ${coverStyle.bg}; color: ${coverStyle.fg}"
                aria-hidden="true"
            >
                ${
                    book.cover_url
                        ? `<img src="${escapeHTML(book.cover_url)}" alt="">`
                        : `<span>${escapeHTML(book.title)}</span>`
                }
            </div>

            <div class="checkout-item-info">
                <span class="detail-pill stock-available">
                    Stok aman (tersedia ${escapeHTML(book.stock)})
                </span>
                <h3>${escapeHTML(book.title)}</h3>
                <p>${escapeHTML(book.author)} • ${escapeHTML(qty)} buku • ${formatPrice(book.price)} / buku</p>
            </div>

            <strong class="stock-safe-total">${formatPrice(book.price * qty)}</strong>
        </div>
    `;
}

function renderStockCheck(problemItems, safeItems, totalQty, totalPrice) {
    const firstProblem = problemItems[0];

    checkoutLayout.hidden = true;
    checkoutBanner.hidden = true;
    checkoutEmpty.hidden = true;
    stockAlert.hidden = false;
    stockCheckLayout.hidden = false;

    stockAlertText.textContent =
        `Stok buku "${firstProblem.book.title}" saat ini tinggal ` +
        `${firstProblem.book.stock} eksemplar, sementara pesananmu ` +
        `${firstProblem.qty} eksemplar. Kurangi jumlah agar bisa lanjut.`;

    stockProblemWrap.hidden = problemItems.length === 0;
    stockSafeWrap.hidden = safeItems.length === 0;
    stockProblemLabel.textContent =
        `Perlu Penyesuaian Jumlah (${problemItems.length} Item)`;
    stockSafeLabel.textContent =
        `Stok Tersedia & Aman (${safeItems.length} Item)`;

    stockProblemItems.innerHTML = problemItems.map(stockProblemHTML).join("");
    stockSafeItems.innerHTML = safeItems.map(stockSafeHTML).join("");

    stockSummaryCount.textContent = `${totalQty} Buku`;
    stockSummaryProblems.textContent = `(${problemItems.length} Bermasalah)`;
    stockSummaryTotal.textContent = formatPrice(totalPrice);
    stockWarningText.textContent =
        `Sesuaikan stok buku "${firstProblem.book.title}" terlebih dahulu.`;
    stockConfirmButton.disabled = true;
}

function processCheckout(books) {
    currentBooks = books;

    const cartItems = getCartItemsWithBooks(books);

    if (cartItems.length) {
        const problemItems = cartItems.filter(
            (item) => item.qty > item.book.stock
        );

        if (problemItems.length) {
            const safeItems = cartItems.filter(
                (item) => item.qty <= item.book.stock
            );
            const totalQty = cartItems.reduce(
                (total, item) => total + item.qty,
                0
            );
            const totalPrice = cartItems.reduce(
                (total, item) => total + item.book.price * item.qty,
                0
            );

            renderStockCheck(problemItems, safeItems, totalQty, totalPrice);
            return;
        }
    }

    const order = createOrderFromCart(books) || getLastOrder();

    stockAlert.hidden = true;
    stockCheckLayout.hidden = true;

    if (!order) {
        checkoutLayout.hidden = true;
        checkoutBanner.hidden = true;
        checkoutEmpty.hidden = false;
        return;
    }

    checkoutBanner.hidden = false;
    checkoutLayout.hidden = false;
    checkoutEmpty.hidden = true;
    renderOrder(order);
}

stockCheckLayout.addEventListener("click", (event) => {
    const adjustButton = event.target.closest("[data-adjust-stock]");

    if (adjustButton) {
        const id = Number(adjustButton.dataset.adjustStock);
        const book = currentBooks.find((item) => item.id === id);

        if (book && window.LembarFavorites) {
            window.LembarFavorites.setCartQty(id, book.stock);
            processCheckout(currentBooks);
        }
        return;
    }

    const removeButton = event.target.closest("[data-remove-stock-item]");

    if (removeButton && window.LembarFavorites) {
        window.LembarFavorites.removeFromCart(
            Number(removeButton.dataset.removeStockItem)
        );
        processCheckout(currentBooks);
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

async function muatCheckout() {
    try {
        const fetchedBooks = await fetchAllBooks();
        const books = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
            : fetchedBooks;

        processCheckout(books);
    } catch (error) {
        console.error("Terjadi kesalahan:", error);
        checkoutLayout.hidden = true;
        checkoutBanner.hidden = true;
        stockAlert.hidden = true;
        stockCheckLayout.hidden = true;
        checkoutEmpty.hidden = false;
        checkoutEmpty.querySelector("p").textContent =
            "Maaf, checkout simulasi gagal ditampilkan.";
    }
}

updateCheckoutProfile(getBuyerInfo().name);
muatCheckout();
