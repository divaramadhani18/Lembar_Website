// Palet fallback cover saat cover_url dari backend bernilai null.
// Warna dipilih berdasarkan ID buku (BookId % jumlah warna), jadi
// buku yang sama selalu tampil dengan warna yang sama di setiap load.
// Tiap pasangan bg/fg di bawah sudah dicek kontrasnya >= 4.5:1.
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

async function tampilanBuku() {
    const bookList = document.getElementById("book-list");

    try{
        const result = await apiRequest("/books");
        const fetchedBooks = result.data;

        // Kontrak /books yang diharapkan: { success, data: [...] }.
        // Kalau ternyata beda, gagalkan dengan pesan jelas di Console
        // daripada error samar dari .map() di kode lain.
        if (!Array.isArray(fetchedBooks)) {
            throw new Error(
                `Format respons /books tidak sesuai: result.data harus array, ` +
                `diterima ${fetchedBooks === null ? "null" : typeof fetchedBooks}. ` +
                `Keys respons: ${Object.keys(result).join(", ")}`
            );
        }
        const books = window.LembarFavorites
            ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
            : fetchedBooks;
        bookList.innerHTML="";

        books.forEach(book => {
            const harga = Number(book.price).toLocaleString("id-ID");
            const coverStyle = coverStyleForBook(book);

            const card = document.createElement ("div");
            card.classList.add("book-card");
            card.dataset.genre = book.genre || "";
            card.innerHTML = `
                <div class="book-cover-area">
                    <div
                        class="book-cover"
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
                    </div>
                </div>

                <div class="book-info">
                    <div class="book-labels">
                        <span class="book-genre">
                            ${escapeHTML(book.genre)}
                        </span>

                        <span class="book-stock">
                            Stok: ${escapeHTML(book.stock)}
                        </span>
                    </div>

                    <h3>${escapeHTML(book.title)}</h3>

                    <p class="book-author">
                        ${escapeHTML(book.author)}
                    </p>

                    <p class="book-price">
                        Rp ${harga}
                    </p>

                    <div class="book-actions">
                        <button
                            class="add-cart-btn"
                            data-add-cart="${escapeHTML(book.id)}"
                            ${Number(book.stock) === 0 ? "disabled" : ""}
                        >
                            ${Number(book.stock) === 0 ? "Stok Habis" : "+ Keranjang"}
                        </button>

                        <button
                            class="favorite-btn${
                                window.LembarFavorites && window.LembarFavorites.has(book.id)
                                    ? " active"
                                    : ""
                            }"
                            data-favorite="${escapeHTML(book.id)}"
                            aria-pressed="${
                                window.LembarFavorites && window.LembarFavorites.has(book.id)
                                    ? "true"
                                    : "false"
                            }"
                            aria-label="Simpan ${escapeHTML(book.title)} ke Favorit"
                        >${
                            window.LembarFavorites && window.LembarFavorites.has(book.id)
                                ? "♥"
                                : "♡"
                        }</button>
                    </div>
                </div>
            `;

            bookList.appendChild(card);
        });

    } catch (error) {
        console.error("Terjadi kesalahan:", error);

        bookList.innerHTML = `
            <p>Maaf, data buku gagal ditampilkan.</p>
        `;
    }
}            
tampilanBuku();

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
        profileButton.href = "login.html";
    }
}

updateNavbarProfile();

// ===== Bonus Keranjang di Hero (mengikuti isi keranjang sungguhan) =====
// Status bonus hanya aktif setelah buku benar-benar masuk keranjang:
// 0 buku   -> belum ada bonus, progress kosong
// 3-4 buku -> Bookmark Aktif
// >=5 buku -> Tote Bag Aktif (tier tertinggi, tidak digabung)
function updateHeroBonus() {
    const bonusCard = document.querySelector(".hero-bonus");
    if (!bonusCard || !window.LembarFavorites) return;

    const title = bonusCard.querySelector(".bonus-head h3");
    const badge = bonusCard.querySelector(".bonus-badge");
    const fill = bonusCard.querySelector(".bonus-fill");
    const text = bonusCard.querySelector(".bonus-text");
    const labels = bonusCard.querySelectorAll(".bonus-labels span");

    const count = window.LembarFavorites.getCartCount();

    if (title) {
        title.textContent = count === 0
            ? "Bonus Keranjang Belanja (0 / 5 Buku)"
            : `Bonus Keranjang Aktif (${count} / 5 Buku)`;
    }

    if (badge) {
        badge.textContent = count >= 5
            ? "Tote Bag Aktif"
            : count >= 3
                ? "Bookmark Aktif"
                : "Belum Ada Bonus";
    }

    if (fill) {
        fill.style.width = `${Math.min(count / 5, 1) * 100}%`;
    }

    if (labels[1]) labels[1].classList.toggle("active", count >= 3 && count < 5);
    if (labels[2]) labels[2].classList.toggle("active", count >= 5);

    if (text) {
        if (count >= 5) {
            text.textContent =
                "Kamu sudah mencapai tier tertinggi Canvas Tote Bag. " +
                "Hanya hadiah tier tertinggi yang berlaku (tidak digabung).";
        } else if (count >= 3) {
            text.textContent =
                `Tambah ${5 - count} buku lagi untuk upgrade ke Canvas Tote Bag. ` +
                "Hanya hadiah tier tertinggi yang berlaku (tidak digabung).";
        } else if (count > 0) {
            text.textContent =
                `Tambah ${3 - count} buku lagi untuk mendapatkan Bookmark gratis. ` +
                "Hanya hadiah tier tertinggi yang berlaku (tidak digabung).";
        } else {
            text.textContent =
                "Tambah 3 buku untuk mendapatkan Bookmark gratis, atau 5 buku " +
                "untuk Canvas Tote Bag. Hanya hadiah tier tertinggi yang berlaku (tidak digabung).";
        }
    }
}

// Tombol keranjang/favorit di kartu Beranda: perilaku sama seperti
// di Katalog (cek login dulu, lalu simpan ke penyimpanan bersama).
// bookList di dalam tampilanBuku() hanya berlaku di scope fungsi itu,
// jadi di sini elemennya diambil lagi dari DOM.
const homeBookList = document.getElementById("book-list");

if (homeBookList) {
    homeBookList.addEventListener("click", (event) => {
    const cartButton = event.target.closest("[data-add-cart]");

    if (cartButton) {
        if (cartButton.disabled || !window.LembarFavorites) return;
        if (window.LembarFavorites.requireLogin()) return;

        window.LembarFavorites.addToCartItem(Number(cartButton.dataset.addCart), 1);
        updateHeroBonus();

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
}

// ===== Filter kategori Beranda =====
// Tombol kategori memfilter kartu yang sudah ter-render berdasarkan
// genre backend. Label tombol berbahasa Indonesia dipetakan ke nama
// genre backend, sama seperti di halaman Katalog.
function applyHomeCategoryFilter(label) {
    const genreMap = {
        "Fantasi": "Fantasy",
        "Sci-Fi": "Science Fiction",
        "Romansa": "Romance",
        "Fiksi Aksi": "Action",
        "Misteri": "Mystery",
    };

    const backendGenre = label === "Semua" ? null : genreMap[label] || label;
    let visibleCount = 0;

    document.querySelectorAll("#book-list .book-card").forEach((card) => {
        const show = !backendGenre || card.dataset.genre === backendGenre;
        card.style.display = show ? "" : "none";
        if (show) visibleCount++;
    });

    const listElement = document.getElementById("book-list");
    let emptyMessage = document.getElementById("home-category-empty");

    if (visibleCount === 0) {
        if (!emptyMessage && listElement) {
            emptyMessage = document.createElement("div");
            emptyMessage.id = "home-category-empty";
            emptyMessage.className = "empty-state";
            emptyMessage.style.gridColumn = "1 / -1";
            emptyMessage.innerHTML = `
                <h2>Tidak ada novel untuk kategori ini</h2>
                <p>Belum ada buku backend dengan genre ${escapeHTML(label)}. Coba kategori lain atau lihat semua novel.</p>
            `;
            listElement.appendChild(emptyMessage);
        }
        if (emptyMessage) emptyMessage.hidden = false;
    } else if (emptyMessage) {
        emptyMessage.hidden = true;
    }
}

const categoryFilter = document.querySelector(".category-filter");

if (categoryFilter) {
    categoryFilter.addEventListener("click", (event) => {
        const button = event.target.closest(".category");
        if (!button) return;

        categoryFilter.querySelectorAll(".category").forEach((item) => {
            item.classList.toggle("active", item === button);
        });

        applyHomeCategoryFilter(button.textContent.trim());
    });
}

updateHeroBonus();