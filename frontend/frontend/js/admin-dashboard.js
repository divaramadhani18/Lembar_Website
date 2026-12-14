// ===== Admin: Dashboard Katalog =====
// Statistik buku dihitung dari data backend (GET /books, semua halaman).
// Kartu pesanan tetap memakai pesanan SIMULASI dari localStorage:
// backend GET /orders hanya mengembalikan pesanan milik user yang
// login (routes/orders.js memfilter user_id, tidak ada mode admin
// semua-user), jadi tidak ada endpoint admin untuk daftar semua
// pesanan yang bisa dipakai di sini tanpa mengubah backend.

Promise.resolve(window.LembarAdminGuardReady).then((guard) => {
    if (!guard || !guard.isAdmin) return;
    const dashTotal = document.getElementById("dash-total");
    const dashLow = document.getElementById("dash-low");
    const dashOut = document.getElementById("dash-out");
    const dashOrders = document.getElementById("dash-orders");
    const dashOrdersSub = document.getElementById("dash-orders-sub");
    const stockList = document.getElementById("dash-stock-list");
    const ordersList = document.getElementById("dash-orders-list");
    const dashError = document.getElementById("dash-error");
    const dashErrorText = document.getElementById("dash-error-text");
    const bookCount = document.getElementById("admin-book-count");

    function formatPrice(price) {
        return `Rp ${Number(price).toLocaleString("id-ID")}`;
    }

    function formatBookId(id) {
        return `#BK-${String(id).padStart(3, "0")}`;
    }

    function relativeTime(isoDate) {
        const diffMs = Date.now() - new Date(isoDate).getTime();
        const minutes = Math.floor(diffMs / 60000);

        if (minutes < 1) return "Baru saja";
        if (minutes < 60) return `${minutes} menit lalu`;

        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours} jam lalu`;

        const days = Math.floor(hours / 24);
        if (days === 1) return "Kemarin";
        return `${days} hari lalu`;
    }

    function coverHTML(book, className) {
        const style = window.LembarFavorites.coverStyleForBook(book);

        if (book.cover_url) {
            return `
                <span class="book-cover ${className}" style="background-color:${style.bg};color:${style.fg}">
                    <img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">
                </span>
            `;
        }

        return `
            <span class="book-cover ${className}" style="background-color:${style.bg};color:${style.fg}">
                <span>${escapeHTML(book.title)}</span>
            </span>
        `;
    }

    function stockWarningHTML(book) {
        const habis = book.stock === 0;

        return `
            <div class="dash-stock-row${habis ? " is-out" : ""}">
                ${coverHTML(book, "dash-mini-cover")}

                <div class="dash-stock-info">
                    <strong>${escapeHTML(book.title)}</strong>
                    <p>${escapeHTML(book.author)} • ${escapeHTML(book.genre)} • ${formatPrice(book.price)}</p>
                </div>

                <span class="detail-pill ${habis ? "stock-empty" : "editor"}">
                    Stok: ${escapeHTML(book.stock)}
                </span>

                <a class="admin-row-action ${habis ? "primary" : ""}" href="buku.html?id=${encodeURIComponent(book.id)}">
                    ${habis ? "Restok" : "Ubah"}
                </a>
            </div>
        `;
    }

    function orderHTML(order) {
        const itemsSummary =
            order.items
                .map((item) => `${escapeHTML(item.title)} (×${escapeHTML(item.qty)})`)
                .join(", ") + ` - ${escapeHTML(order.totalQty)} Buku`;

        return `
            <div class="dash-order-row">
                <div class="dash-order-head">
                    <strong>#${escapeHTML(order.id)}</strong>
                    <span>${relativeTime(order.dateISO)}</span>
                </div>
                <p class="dash-order-items">${itemsSummary}</p>

                ${
                    order.bonusName
                        ? `<span class="order-bonus ${order.bonusName === "Canvas Tote Bag" ? "tier2" : "tier1"}">
                               ${order.bonusName === "Canvas Tote Bag" ? "Canvas Tote Bag" : "Bookmark"}
                           </span>`
                        : `<span class="order-bonus">Tanpa Bonus</span>`
                }

                <strong class="dash-order-total">${formatPrice(order.totalPrice)}</strong>
            </div>
        `;
    }

    function renderOrders() {
        const orders = window.LembarFavorites
            ? window.LembarFavorites.getOrders().slice().reverse()
            : [];

        dashOrders.textContent = orders.length;

        const bonusClaimed = orders.filter((order) => order.bonusName).length;
        dashOrdersSub.textContent = `${bonusClaimed} klaim bonus merchandise`;

        if (!orders.length) {
            ordersList.innerHTML =
                '<p class="orders-empty">Belum ada pesanan simulasi dari checkout.</p>';
            return;
        }

        ordersList.innerHTML = orders.slice(0, 3).map(orderHTML).join("");
    }

    async function fetchAllBooks() {
        let fetchedBooks = [];
        let page = 1;

        while (true) {
            const result = await apiRequest(
                page === 1 ? "/books" : `/books?page=${page}`
            );

            if (!Array.isArray(result.data)) {
                throw new Error("Format respons /books tidak sesuai: result.data harus array.");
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

    async function muatDashboard() {
        try {
            const books = await fetchAllBooks();

            const lowBooks = books.filter((book) => book.stock > 0 && book.stock <= 3);
            const outBooks = books.filter((book) => book.stock === 0);

            dashTotal.textContent = books.length;
            dashLow.textContent = lowBooks.length;
            dashOut.textContent = outBooks.length;
            bookCount.textContent = books.length;

            const warnings = [...outBooks, ...lowBooks]
                .sort((a, b) => a.stock - b.stock)
                .slice(0, 4);

            stockList.innerHTML = warnings.length
                ? warnings.map(stockWarningHTML).join("")
                : '<p class="orders-empty">Semua stok aman, tidak ada yang perlu direstok.</p>';

            renderOrders();
        } catch (error) {
            console.error("Terjadi kesalahan:", error);
            dashError.hidden = false;
            dashErrorText.textContent =
                error.message || "Periksa koneksi backend lalu muat ulang halaman.";
            renderOrders();
        }
    }

    muatDashboard();
});
