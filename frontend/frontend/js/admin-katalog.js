// ===== Admin: Tabel Katalog =====
// Data dari GET /api/books (semua halaman). Ubah membuka form
// Ubah Buku (buku.html?id=...), Hapus memanggil DELETE /api/books/:id.

Promise.resolve(window.LembarAdminGuardReady).then((guard) => {
    if (!guard || !guard.isAdmin) return;
    const searchInput = document.getElementById("admin-search");
    const genreFilter = document.getElementById("admin-genre-filter");
    const stockFilter = document.getElementById("admin-stock-filter");
    const reloadButton = document.getElementById("admin-reload");
    const tableBody = document.getElementById("admin-table-body");
    const listInfo = document.getElementById("admin-list-info");
    const pagination = document.getElementById("admin-pagination");
    const listError = document.getElementById("admin-list-error");
    const listErrorText = document.getElementById("admin-list-error-text");
    const bookCount = document.getElementById("admin-book-count");

    const deleteModal = document.getElementById("admin-delete-modal");
    const deleteCover = document.getElementById("admin-delete-cover");
    const deleteCoverTitle = document.getElementById("admin-delete-cover-title");
    const deleteItemTitle = document.getElementById("admin-delete-item-title");
    const deleteItemMeta = document.getElementById("admin-delete-item-meta");
    const deleteStock = document.getElementById("admin-delete-stock");
    const deleteError = document.getElementById("admin-delete-error");
    const deleteCancel = document.getElementById("admin-delete-cancel");
    const deleteConfirm = document.getElementById("admin-delete-confirm");
    const toast = document.getElementById("admin-toast");

    const PER_PAGE = 5;

    let allBooks = [];
    let currentPage = 1;
    let pendingDeleteBook = null;
    let toastTimer = null;

    function formatPrice(price) {
        return `Rp ${Number(price).toLocaleString("id-ID")}`;
    }

    function formatBookId(id) {
        return `#BK-${String(id).padStart(3, "0")}`;
    }

    function normalizeBook(book) {
        return {
            ...book,
            price: Number(book.price),
            stock: Number(book.stock),
        };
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

        return fetchedBooks.map(normalizeBook);
    }

    function fillGenreOptions(books) {
        const genres = [...new Map(
            books
                .filter((book) => book.genre)
                .map((book) => [book.genre, book.genre])
        ).keys()].sort();

        const currentValue = genreFilter.value;

        genreFilter.innerHTML =
            '<option value="all">Semua Genre</option>' +
            genres
                .map((genre) => `<option value="${escapeHTML(genre)}">${escapeHTML(genre)}</option>`)
                .join("");

        if (genres.includes(currentValue)) {
            genreFilter.value = currentValue;
        }
    }

    function stockPillHTML(book) {
        if (book.stock === 0) {
            return `<span class="katalog-stock empty">0 Habis</span>`;
        }

        const stokClass = book.stock <= 3 ? "low" : "available";
        return `<span class="katalog-stock ${stokClass}">${escapeHTML(book.stock)} Eks</span>`;
    }

    function coverHTML(book) {
        const style = window.LembarFavorites.coverStyleForBook(book);

        if (book.cover_url) {
            return `
                <span class="book-cover admin-list-cover" style="background-color:${style.bg};color:${style.fg}">
                    <img src="${escapeHTML(book.cover_url)}" alt="Sampul ${escapeHTML(book.title)}">
                </span>
            `;
        }

        return `
            <span class="book-cover admin-list-cover" style="background-color:${style.bg};color:${style.fg}">
                <span>${escapeHTML(book.title)}</span>
            </span>
        `;
    }

    function rowHTML(book) {
        return `
            <tr>
                <td>
                    <div class="admin-book-cell">
                        ${coverHTML(book)}
                        <div>
                            <strong>${escapeHTML(book.title)}</strong>
                            <p>${escapeHTML(book.author)}</p>
                        </div>
                    </div>
                </td>
                <td>${escapeHTML(formatBookId(book.id))}</td>
                <td><span class="book-genre">${escapeHTML(book.genre)}</span></td>
                <td><strong>${formatPrice(book.price)}</strong></td>
                <td>${stockPillHTML(book)}</td>
                <td>
                    <div class="admin-row-actions">
                        <a class="admin-edit-btn" href="buku.html?id=${encodeURIComponent(book.id)}">Ubah</a>
                        <button
                            type="button"
                            class="admin-delete-btn"
                            data-delete-book="${escapeHTML(book.id)}"
                        >
                            Hapus
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    function getFilteredBooks() {
        const query = searchInput.value.trim().toLowerCase();

        return allBooks.filter((book) => {
            const matchesSearch =
                !query ||
                `${book.title} ${book.author} ${book.id} ${formatBookId(book.id)}`
                    .toLowerCase()
                    .includes(query);

            const matchesGenre =
                genreFilter.value === "all" || book.genre === genreFilter.value;

            let matchesStock = true;
            if (stockFilter.value === "available") matchesStock = book.stock > 3;
            if (stockFilter.value === "low") matchesStock = book.stock > 0 && book.stock <= 3;
            if (stockFilter.value === "empty") matchesStock = book.stock === 0;

            return matchesSearch && matchesGenre && matchesStock;
        });
    }

    function renderPagination(totalPages) {
        if (totalPages <= 1) {
            pagination.innerHTML = "";
            return;
        }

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

    function renderBooks() {
        const filtered = getFilteredBooks();
        const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));

        if (currentPage > totalPages) currentPage = totalPages;

        const start = (currentPage - 1) * PER_PAGE;
        const pageBooks = filtered.slice(start, start + PER_PAGE);

        tableBody.innerHTML = pageBooks.length
            ? pageBooks.map(rowHTML).join("")
            : '<tr><td colspan="6" class="admin-table-empty">Tidak ada buku yang cocok dengan pencarian/filter.</td></tr>';

        listInfo.textContent = filtered.length
            ? `Menampilkan ${start + 1}–${start + pageBooks.length} dari ${filtered.length} buku`
            : "Menampilkan 0 dari 0 buku";

        bookCount.textContent = allBooks.length;
        renderPagination(totalPages);
    }

    function showToast() {
        toast.hidden = false;

        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.hidden = true;
        }, 3500);
    }

    function openDeleteModal(book) {
        pendingDeleteBook = book;

        const style = window.LembarFavorites.coverStyleForBook(book);
        deleteCover.style.backgroundColor = style.bg;
        deleteCover.style.color = style.fg;
        deleteCoverTitle.textContent = book.title;
        deleteItemTitle.textContent = book.title;
        deleteItemMeta.textContent = `${book.author} • ${formatPrice(book.price)}`;
        deleteStock.textContent = book.stock === 0 ? "Stok: 0" : `Stok: ${book.stock}`;
        deleteError.textContent = "";
        deleteError.style.display = "none";
        deleteConfirm.disabled = false;
        deleteConfirm.textContent = "Ya, Hapus Permanen";
        deleteModal.hidden = false;
    }

    function closeDeleteModal() {
        pendingDeleteBook = null;
        deleteModal.hidden = true;
    }

    deleteCancel.addEventListener("click", closeDeleteModal);

    deleteModal.addEventListener("click", (event) => {
        if (event.target === deleteModal) closeDeleteModal();
    });

    deleteConfirm.addEventListener("click", async () => {
        if (!pendingDeleteBook) return;

        const bookId = pendingDeleteBook.id;

        deleteConfirm.disabled = true;
        deleteConfirm.textContent = "Menghapus…";
        deleteError.style.display = "none";

        try {
            await apiRequest(`/books/${bookId}`, { method: "DELETE" });

            allBooks = allBooks.filter((book) => book.id !== bookId);
            closeDeleteModal();
            renderBooks();
            showToast();
        } catch (error) {
            console.error("Gagal menghapus buku:", error);
            deleteError.textContent = error.message || "Penghapusan gagal.";
            deleteError.style.display = "block";
            deleteConfirm.disabled = false;
            deleteConfirm.textContent = "Ya, Hapus Permanen";
        }
    });

    tableBody.addEventListener("click", (event) => {
        const deleteButton = event.target.closest("[data-delete-book]");
        if (!deleteButton) return;

        const book = allBooks.find(
            (item) => item.id === Number(deleteButton.dataset.deleteBook)
        );
        if (book) openDeleteModal(book);
    });

    pagination.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-page]");
        if (!button || button.disabled) return;

        const target = button.dataset.page;

        if (target === "prev") currentPage--;
        else if (target === "next") currentPage++;
        else currentPage = Number(target);

        renderBooks();
    });

    [searchInput, genreFilter, stockFilter].forEach((element) => {
        element.addEventListener("input", () => {
            currentPage = 1;
            renderBooks();
        });
        element.addEventListener("change", () => {
            currentPage = 1;
            renderBooks();
        });
    });

    reloadButton.addEventListener("click", () => {
        window.location.reload();
    });

    async function muatKatalogAdmin() {
        try {
            listError.hidden = true;
            allBooks = await fetchAllBooks();
            fillGenreOptions(allBooks);
            renderBooks();
        } catch (error) {
            console.error("Terjadi kesalahan:", error);
            listError.hidden = false;
            listErrorText.textContent =
                error.message || "Periksa koneksi backend lalu coba muat ulang.";
            tableBody.innerHTML =
                '<tr><td colspan="6" class="admin-table-empty">Gagal memuat katalog admin.</td></tr>';
        }
    }

    muatKatalogAdmin();
});
