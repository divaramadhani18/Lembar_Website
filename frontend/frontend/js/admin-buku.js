// ===== Admin: Ubah Buku =====
// Halaman ini cuma jalan buat sesi admin (dicek admin-guard.js).
// Detail buku diambil dari GET /api/books/:id dan perubahan
// disimpan lewat PUT /api/books/:id ke backend (token admin
// ditambahkan otomatis oleh apiRequest).

Promise.resolve(window.LembarAdminGuardReady).then((guard) => {
    if (!guard || !guard.isAdmin) return;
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

    function normalizeBook(book) {
        return {
            ...book,
            id: Number(book.id),
            genre_id: book.genre_id !== undefined ? Number(book.genre_id) : undefined,
            price: Number(book.price),
            stock: Number(book.stock),
        };
    }

    function renderSaved(book) {
        const coverStyle = window.LembarFavorites.coverStyleForBook(book);
        savedCover.style.backgroundColor = coverStyle.bg;
        savedCover.style.color = coverStyle.fg;
        savedCoverTitle.textContent = book.title;
        savedCoverOut.hidden = book.stock !== 0;

        const existingImage = savedCover.querySelector("img.admin-saved-img");
        if (existingImage) existingImage.remove();

        if (book.cover_url) {
            const image = document.createElement("img");
            image.className = "admin-saved-img";
            image.src = book.cover_url;
            image.alt = `Sampul ${book.title}`;
            savedCover.appendChild(image);
        }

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
        genreSelect.value =
            book.genre_id !== undefined && book.genre_id !== null
                ? String(book.genre_id)
                : "";
        priceInput.value = String(book.price ?? "");
        stockInput.value = String(book.stock ?? "");
        synopsisInput.value = book.synopsis || book.description || "";
    }

    async function loadGenres() {
        const result = await apiRequest("/genres");
        const genres = Array.isArray(result.data) ? result.data : [];

        genreSelect.innerHTML =
            '<option value="">Pilih genre…</option>' +
            genres
                .map((genre) => `<option value="${escapeHTML(genre.id)}">${escapeHTML(genre.name)}</option>`)
                .join("");

        return genres;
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

    form.addEventListener("submit", async (event) => {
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

        const submitButton = form.querySelector("button[type=\"submit\"]");
        if (submitButton) submitButton.disabled = true;

        try {
            const result = await apiRequest(`/books/${currentBook.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    title: titleInput.value.trim(),
                    author: authorInput.value.trim(),
                    genre_id: Number(genreSelect.value),
                    category: currentBook.category || "novel",
                    synopsis: synopsisInput.value.trim(),
                    price: parsePrice(priceInput.value),
                    stock: Number(stockInput.value.trim()),
                    cover_url: currentBook.cover_url || null,
                }),
            });

            currentBook = normalizeBook(result.data);
            renderSaved(currentBook);
            updateChecklist();

            errorBanner.hidden = true;
            successBanner.hidden = false;

            // Setelah tersimpan, kembali ke daftar katalog admin
            // (banner sukses tetap sempat terlihat sebentar).
            setTimeout(() => {
                window.location.href = "katalog.html";
            }, 900);
        } catch (error) {
            console.error("Gagal menyimpan buku:", error);

            const fieldMap = {
                title: titleInput,
                author: authorInput,
                genre_id: genreSelect,
                synopsis: synopsisInput,
                price: priceInput,
                stock: stockInput,
                cover_url: null,
            };

            let serverInvalidCount = 0;

            if (Array.isArray(error.errors)) {
                error.errors.forEach((item) => {
                    const input = fieldMap[item.field];
                    if (input) {
                        setFieldError(input, item.message);
                        serverInvalidCount++;
                    }
                });
            }

            errorCountText.textContent = serverInvalidCount
                ? `${serverInvalidCount} Kolom Wajib Diperbaiki`
                : "Penyimpanan Gagal";
            errorBanner.hidden = false;
            successBanner.hidden = true;
        } finally {
            // Jangan aktifkan lagi tombol simpan kalau sudah berhasil:
            // halaman sedang dalam perjalanan pindah ke katalog.
            if (submitButton && successBanner.hidden) {
                submitButton.disabled = false;
            }
        }
    });

    async function muatBuku() {
        try {
            await loadGenres();

            const params = new URLSearchParams(window.location.search);
            const id = Number(params.get("id"));

            let book = null;

            if (Number.isInteger(id) && id > 0) {
                const result = await apiRequest(`/books/${id}`);

                if (!result.data || typeof result.data !== "object" || Array.isArray(result.data)) {
                    throw new Error(`Format respons /books/${id} tidak sesuai: result.data harus objek buku.`);
                }

                book = result.data;

                const countResult = await apiRequest("/books?limit=1");
                const total = Number(countResult.pagination?.total);
                if (Number.isFinite(total)) bookCount.textContent = total;
            } else {
                // Tanpa ?id=, pertahankan kemudahan demo lama: buka buku
                // pertama dari daftar backend.
                const listResult = await apiRequest("/books");
                const books = Array.isArray(listResult.data) ? listResult.data : [];

                bookCount.textContent = Number(listResult.pagination?.total) || books.length;
                book =
                    books.find((item) => item.title.toLowerCase() === "pulang") ||
                    books[0] ||
                    null;
            }

            if (!book) return;

            currentBook = normalizeBook(book);
            fillForm(currentBook);
            renderSaved(currentBook);
            updateChecklist();
        } catch (error) {
            console.error("Terjadi kesalahan:", error);
            errorCountText.textContent = "Gagal Memuat Buku";
            errorBanner.hidden = false;
        }
    }

    muatBuku();
});
