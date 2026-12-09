// ===== Admin: Ubah Buku =====
// Halaman ini cuma jalan buat sesi admin (dicek admin-guard.js).
// Perubahan disimpan sebagai edit overlay di localStorage lewat
// favorites.js, jadi katalog/detail/favorit langsung ikut berubah.
// Nanti di produksi ini diganti PUT ke REST API backend.

if (window.LembarAdminGuard && window.LembarAdminGuard.isAdmin) {
    const bookCount = document.getElementById("admin-book-count");
    const breadcrumb = document.getElementById("admin-book-breadcrumb");

    const form = document.getElementById("admin-book-form");
    const titleInput = document.getElementById("admin-title");
    const authorInput = document.getElementById("admin-author");
    const genreSelect = document.getElementById("admin-genre");
    const priceInput = document.getElementById("admin-price");
    const stockInput = document.getElementById("admin-stock");
    const synopsisInput = document.getElementById("admin-synopsis");

    const errorBanner = document.getElementById("admin-error-banner");
    const errorCountText = document.getElementById("admin-error-count");
    const successBanner = document.getElementById("admin-success-banner");

    const savedCover = document.getElementById("admin-saved-cover");
    const savedCoverTitle = document.getElementById("admin-saved-cover-title");
    const savedCoverOut = document.getElementById("admin-saved-cover-out");
    const savedId = document.getElementById("admin-saved-id");
    const savedPrice = document.getElementById("admin-saved-price");
    const savedStock = document.getElementById("admin-saved-stock");
    const checklist = document.getElementById("admin-checklist");

    let currentBook = null;

    function formatPrice(price) {
        return `Rp ${Number(price).toLocaleString("id-ID")}`;
    }

    function formatBookId(id) {
        return `#BK-${String(id).padStart(3, "0")}`;
    }

    function setFieldError(input, message) {
        const field = input.closest(".auth-field");
        const errorText = field.querySelector(".field-error");

        field.classList.toggle("has-error", Boolean(message));
        errorText.textContent = message || "";
    }

    function parsePrice(raw) {
        return Number(raw.trim().replace(/[.\s]/g, ""));
    }

    function validate() {
        const priceRaw = priceInput.value.trim();
        const stockRaw = stockInput.value.trim();

        const priceNumber = parsePrice(priceRaw);
        const stockNumber = Number(stockRaw);

        return {
            title: titleInput.value.trim() !== "",
            author: authorInput.value.trim() !== "",
            genre: genreSelect.value !== "",
            synopsis: synopsisInput.value.trim() !== "",
            price: priceRaw !== "" && Number.isFinite(priceNumber) && priceNumber > 0 && !priceRaw.startsWith("-"),
            stock: stockRaw !== "" && /^\d+$/.test(stockRaw) && Number.isFinite(stockNumber) && stockNumber >= 0,
        };
    }

    function updateChecklist() {
        const valid = validate();

        const rows = [
            {
                ok: valid.title && valid.author,
                label: "Judul & Penulis valid",
            },
            {
                ok: valid.genre && valid.synopsis,
                label: "Genre & Sinopsis valid",
            },
            {
                ok: valid.price,
                label: "Harga berupa angka positif (> Rp 0)",
            },
            {
                ok: valid.stock,
                label: "Stok berupa angka ≥ 0",
            },
        ];

        checklist.innerHTML = rows
            .map(
                (row) => `
                    <li class="${row.ok ? "is-valid" : "is-invalid"}">
                        <span aria-hidden="true">${row.ok ? "✓" : "×"}</span>
                        ${row.label}
                    </li>
                `
            )
            .join("");

        return valid;
    }

    function renderSaved(book) {
        savedCover.style.backgroundColor = book.coverColor;
        savedCoverTitle.textContent = book.title;
        savedCoverOut.hidden = book.stock !== 0;

        savedId.textContent = formatBookId(book.id);
        savedPrice.textContent = formatPrice(book.price);
        savedStock.textContent =
            book.stock === 0 ? `${book.stock} (Habis)` : String(book.stock);
        savedStock.classList.toggle("is-habis", book.stock === 0);

        breadcrumb.textContent = `${formatBookId(book.id)} - "${book.title}"`;
    }

    function fillForm(book) {
        titleInput.value = book.title || "";
        authorInput.value = book.author || "";
        genreSelect.value = book.genre || "";
        priceInput.value = String(book.price ?? "");
        stockInput.value = String(book.stock ?? "");
        synopsisInput.value = book.synopsis || book.description || "";
    }

    function findBook(books) {
        const params = new URLSearchParams(window.location.search);
        const id = Number(params.get("id"));

        if (Number.isFinite(id) && id > 0) {
            return books.find((book) => book.id === id) || null;
        }

        return (
            books.find((book) => book.title.toLowerCase() === "pulang") ||
            books[0] ||
            null
        );
    }

    [titleInput, authorInput, genreSelect, priceInput, stockInput, synopsisInput].forEach(
        (input) => {
            input.addEventListener("input", () => {
                setFieldError(input, "");
                errorBanner.hidden = true;
                successBanner.hidden = true;
                updateChecklist();
            });

            input.addEventListener("change", () => {
                setFieldError(input, "");
                updateChecklist();
            });
        }
    );

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!currentBook) return;

        const valid = validate();
        let invalidCount = 0;
        let firstInvalid = null;

        function check(input, isValid, message) {
            setFieldError(input, isValid ? "" : message);
            if (!isValid) {
                invalidCount++;
                if (!firstInvalid) firstInvalid = input;
            }
            return isValid;
        }

        check(titleInput, valid.title, "Judul novel wajib diisi.");
        check(authorInput, valid.author, "Penulis wajib diisi.");
        check(genreSelect, valid.genre, "Genre wajib dipilih.");
        check(
            synopsisInput,
            valid.synopsis,
            "Sinopsis buku wajib diisi."
        );
        check(
            priceInput,
            valid.price,
            "Harga harus angka positif (> Rp 0)"
        );

        const stockRaw = stockInput.value.trim();
        check(
            stockInput,
            valid.stock,
            stockRaw === ""
                ? "Stok wajib diisi (minimal 0)"
                : "Stok wajib berupa angka ≥ 0"
        );

        updateChecklist();

        if (invalidCount > 0) {
            errorCountText.textContent = `${invalidCount} Kolom Wajib Diperbaiki`;
            errorBanner.hidden = false;
            successBanner.hidden = true;
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        const fields = {
            title: titleInput.value.trim(),
            author: authorInput.value.trim(),
            genre: genreSelect.value,
            price: parsePrice(priceInput.value),
            stock: Number(stockInput.value.trim()),
            description: synopsisInput.value.trim(),
            synopsis: synopsisInput.value.trim(),
        };

        window.LembarFavorites.saveBookEdit(currentBook.id, fields);
        window.LembarFavorites.setStockOverride(currentBook.id, fields.stock);

        currentBook = { ...currentBook, ...fields };
        renderSaved(currentBook);

        errorBanner.hidden = true;
        successBanner.hidden = false;
    });

    async function muatBuku() {
        try {
            const response = await fetch("../data/books.json", { cache: "no-store" });
            if (!response.ok) {
                throw new Error("Gagal mengambil data buku");
            }

            const fetchedBooks = await response.json();
            const books = window.LembarFavorites
                ? window.LembarFavorites.applyStockOverrides(fetchedBooks)
                : fetchedBooks;

            bookCount.textContent = books.length;

            currentBook = findBook(books);
            if (!currentBook) return;

            fillForm(currentBook);
            renderSaved(currentBook);
            updateChecklist();
        } catch (error) {
            console.error("Terjadi kesalahan:", error);
        }
    }

    muatBuku();
}
