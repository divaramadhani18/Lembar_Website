// ===== Detail Pesanan (dari Riwayat Pesanan di halaman Profil) =====
// Pesanan dibuka lewat ?id=LMB-2026-001. Tanpa parameter, pesanan
// terakhir yang tercatat yang ditampilkan.

const orderCard = document.getElementById("order-detail-card");
const orderNotFound = document.getElementById("order-notfound");
const orderDetailTitle = document.getElementById("order-detail-title");
const orderDetailMeta = document.getElementById("order-detail-meta");
const orderDetailItemsLabel = document.getElementById("order-detail-items-label");
const orderDetailItems = document.getElementById("order-detail-items");
const orderDetailBonus = document.getElementById("order-detail-bonus");
const orderDetailBonusText = document.getElementById("order-detail-bonus-text");
const orderDetailBonusSub = document.getElementById("order-detail-bonus-sub");
const orderSubtotalLabel = document.getElementById("order-subtotal-label");
const orderSubtotalValue = document.getElementById("order-subtotal-value");
const orderGrandTotal = document.getElementById("order-grand-total");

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

function findOrder(orders) {
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id");

    if (requestedId) {
        return orders.find((order) => order.id === requestedId) || null;
    }

    return orders.length ? orders[orders.length - 1] : null;
}

function detailItemHTML(item) {
    const coverColor = /^#[\da-f]{6}$/i.test(item.coverColor || "")
        ? item.coverColor
        : "#801B35";

    return `
        <div class="checkout-item">
            <div
                class="book-cover checkout-cover"
                style="background-color: ${coverColor}"
                aria-hidden="true"
            >
                <span>${escapeHTML(item.title)}</span>
            </div>

            <div class="checkout-item-info">
                <h3>${escapeHTML(item.title)}</h3>
                <p>${escapeHTML(item.author)} • ${escapeHTML(item.qty)} buku × ${formatPrice(item.price)}</p>
            </div>

            <strong>${formatPrice(item.price * item.qty)}</strong>
        </div>
    `;
}

function renderOrder(order) {
    orderDetailTitle.textContent = `Detail Pesanan #${order.id}`;

    const buyerName = order.buyerName || "Nadia Putri";
    orderDetailMeta.textContent =
        `${formatOrderDate(order.dateISO)} • Pemesan: ${buyerName}`;

    orderDetailItemsLabel.textContent =
        `Rincian Novel (${order.totalQty} Eksemplar)`;
    orderDetailItems.innerHTML = order.items.map(detailItemHTML).join("");

    if (order.bonusName) {
        orderDetailBonus.hidden = false;
        orderDetailBonusText.textContent =
            order.bonusName === "Canvas Tote Bag"
                ? "Bonus Merchandise: Canvas Tote Bag Eksklusif Lembar"
                : "Bonus Merchandise: Bookmark Eksklusif Lembar";
        orderDetailBonusSub.textContent =
            order.bonusName === "Canvas Tote Bag"
                ? "Syarat Tier 2 terpenuhi (≥ 5 buku • hadiah tertinggi)"
                : "Syarat Tier 1 terpenuhi (≥ 3 buku • hadiah tertinggi)";
    } else {
        orderDetailBonus.hidden = true;
    }

    orderSubtotalLabel.textContent = `Subtotal Buku (${order.totalQty} eksemplar)`;
    orderSubtotalValue.textContent = formatPrice(order.totalPrice);
    orderGrandTotal.textContent = formatPrice(order.totalPrice);
}

function muatDetailPesanan() {
    const orders = window.LembarFavorites
        ? window.LembarFavorites.getOrders()
        : [];

    const order = findOrder(orders);

    if (!order) {
        orderCard.hidden = true;
        orderNotFound.hidden = false;
        return;
    }

    renderOrder(order);
}

muatDetailPesanan();
