// ===== Admin: Tambah Buku Baru =====
// Form dikirim ke POST /api/books (khusus admin, token otomatis
// ditambahkan apiRequest). Live preview kartu mengikuti isian form.

Promise.resolve(window.LembarAdminGuardReady).then((guard) => {
    if (!guard || !guard.isAdmin) return;
    const bookCount = document.getElementById("admin-book-count");

    const form = document.getElementById("create-book-form");
    const titleInput = document.getElementById("create-title");
    const authorInput = document.getElementById("create-author");
    const genreSelect = document.getElementById("create-genre");
    const priceInput = document.getElementById("create-price");
    const stockInput = document.getElementById("create-stock");
    const coverInput = document.getElementById("create-cover-url");
    const synopsisInput = document.getElementById("create-synopsis");
    const submitButton = document.getElementById("create-submit");

    const errorBanner = document.getElementById("create-error-banner");
    const errorCountText = document.getElementById("create-error-count");
    const errorText = document.getElementById("create-error-text");
    const successBanner = document.getElementById("create-success-banner");

    const previewCover = document.getElementById("preview-cover");
    const previewCoverTitle = document.getElementById("preview-cover-title");
    const previewAuthorSmall = document.getElementById("preview-author-small");
    const previewGenre = document.getElementById("preview-genre");
    const previewStock = document.getElementById("preview-stock");
    const previewTitle = document.getElementById("preview-title");
    const previewAuthor = document.getElementById("preview-author");
    const previewPrice = document.getElementById("preview-price");

    // Palet preview sebelum buku punya ID (diturunkan dari judul).
    const PREVIEW_PALETTE = [
        { bg: "#801B35", fg: "#FFFFFF" },
        { bg: "#C98A9B", fg: "#302329" },
        { bg: "#BC5A32", fg: "#FFFFFF" },
        { bg: "#D9A441", fg: "#302329" },
        { bg: "#7FA07A", fg: "#302329" },
        { bg: "#1F3A5F", fg: "#FFFFFF" },
        { bg: "#5B2A86", fg: "#FFFFFF" },
        { bg: "#7A4A21", fg: "#FFFFFF" },
    ];

    function formatPrice(price) {
        return `Rp ${Number(price).toLocaleString("id-ID")}`;
    }

    function setFieldError(input, message) {
        const field = input.closest(".auth-field");
        const errorEl = field.querySelector(".field-error");

        field.classList.toggle("has-error", Boolean(message));
        errorEl.textContent = message || "";
    }

    function parsePrice(raw) {
        return Number(String(raw).trim().replace(/[.\s]/g, ""));
    }

    function isValidUrl(value) {
        if (!value) return true;

        try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
        } catch (error) {
            return false;
        }
    }

    function validate() {
        const priceRaw = priceInput.value.trim();
        const stockRaw = stockInput.value.trim();
        const priceNumber = parsePrice(priceRaw);

        return {
            title: titleInput.value.trim() !== "",
            author: authorInput.value.trim() !== "",
            genre: genreSelect.value !== "",
            synopsis: synopsisInput.value.trim() !== "",
            price:
                priceRaw !== "" &&
                Number.isFinite(priceNumber) &&
                priceNumber > 0 &&
                !priceRaw.startsWith("-"),
            stock:
                stockRaw !== "" &&
                /^\d+$/.test(stockRaw) &&
                Number.isFinite(Number(stockRaw)),
            cover: isValidUrl(coverInput.value.trim()),
        };
    }

    function previewPaletteForTitle(title) {
        let hash = 0;
        for (let i = 0; i < title.length; i++) {
            hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
        }
        return PREVIEW_PALETTE[hash % PREVIEW_PALETTE.length];
    }

    function updatePreview() {
        const title = titleInput.value.trim() || "Judul Buku";
        const author = authorInput.value.trim();
        const genreOption = genreSelect.options[genreSelect.selectedIndex];
        const genreLabel =
            genreSelect.value && genreOption ? genreOption.textContent : "Genre";
        const priceNumber = parsePrice(priceInput.value);
        const stockNumber = Number(stockInput.value.trim());
        const coverUrl = coverInput.value.trim();

        const palette = previewPaletteForTitle(title);
        previewCover.style.backgroundColor = palette.bg;
        previewCover.style.color = palette.fg;

        const existingImage = previewCover.querySelector("img.preview-cover-img");
        if (existingImage) existingImage.remove();

        if (coverUrl && isValidUrl(coverUrl)) {
            const image = document.createElement("img");
            image.className = "preview-cover-img";
            image.src = coverUrl;
            image.alt = `Sampul ${title}`;
            previewCover.appendChild(image);
        }

        previewCoverTitle.textContent = title;
        previewAuthorSmall.textContent = author;
        previewGenre.textContent = genreLabel;
        previewTitle.textContent = title;
        previewAuthor.textContent = author;
        previewPrice.textContent = Number.isFinite(priceNumber)
            ? formatPrice(priceNumber)
            : "Rp 0";

        if (stockInput.value.trim() === "" || !Number.isFinite(stockNumber)) {
            previewStock.textContent = "Stok: —";
            previewStock.className = "katalog-stock available";
        } else if (stockNumber === 0) {
            previewStock.textContent = "Stok Habis (0)";
            previewStock.className = "katalog-stock empty";
        } else if (stockNumber <= 3) {
            previewStock.textContent = `Stok: ${stockNumber}`;
            previewStock.className = "katalog-stock low";
        } else {
            previewStock.textContent = `Stok: ${stockNumber}`;
            previewStock.className = "katalog-stock available";
        }
    }

    [titleInput, authorInput, genreSelect, priceInput, stockInput, coverInput, synopsisInput].forEach(
        (input) => {
            input.addEventListener("input", () => {
                setFieldError(input, "");
                errorBanner.hidden = true;
                successBanner.hidden = true;
                updatePreview();
            });
            input.addEventListener("change", () => {
                setFieldError(input, "");
                updatePreview();
            });
        }
    );

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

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
        check(synopsisInput, valid.synopsis, "Sinopsis buku wajib diisi.");
        check(priceInput, valid.price, "Harga harus angka positif (> Rp 0)");
        check(
            stockInput,
            valid.stock,
            stockInput.value.trim() === ""
                ? "Stok awal wajib diisi (minimal 0)"
                : "Stok awal wajib berupa angka ≥ 0"
        );
        check(coverInput, valid.cover, "URL cover harus format URL yang valid (http/https).");

        if (invalidCount > 0) {
            errorCountText.textContent = `${invalidCount} Kolom Wajib Diperbaiki`;
            errorText.textContent =
                "Periksa kolom yang berwarna merah di bawah sebelum menyimpan buku.";
            errorBanner.hidden = false;
            successBanner.hidden = true;
            if (firstInvalid) firstInvalid.focus();
            updatePreview();
            return;
        }

        const coverUrl = coverInput.value.trim();

        submitButton.disabled = true;
        submitButton.textContent = "Menyimpan…";

        try {
            await apiRequest("/books", {
                method: "POST",
                body: JSON.stringify({
                    title: titleInput.value.trim(),
                    author: authorInput.value.trim(),
                    genre_id: Number(genreSelect.value),
                    category: "novel",
                    synopsis: synopsisInput.value.trim(),
                    price: parsePrice(priceInput.value),
                    stock: Number(stockInput.value.trim()),
                    cover_url: coverUrl || null,
                }),
            });

            errorBanner.hidden = true;
            successBanner.hidden = false;

            setTimeout(() => {
                window.location.href = "katalog.html";
            }, 900);
        } catch (error) {
            console.error("Gagal menambahkan buku:", error);

            // Petakan error validasi backend (error.errors) ke field form.
            const fieldMap = {
                title: titleInput,
                author: authorInput,
                genre_id: genreSelect,
                synopsis: synopsisInput,
                price: priceInput,
                stock: stockInput,
                cover_url: coverInput,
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
            errorText.textContent =
                error.message || "Periksa isian form lalu coba lagi.";
            errorBanner.hidden = false;
            successBanner.hidden = true;

            submitButton.disabled = false;
            submitButton.textContent = "Simpan Buku ke Katalog";
        }
    });

    async function muatTambahBuku() {
        try {
            const genresResult = await apiRequest("/genres");
            const genres = Array.isArray(genresResult.data) ? genresResult.data : [];

            genreSelect.innerHTML =
                '<option value="">Pilih genre…</option>' +
                genres
                    .map((genre) => `<option value="${escapeHTML(genre.id)}">${escapeHTML(genre.name)}</option>`)
                    .join("");
        } catch (error) {
            console.error("Gagal memuat genre:", error);
            genreSelect.innerHTML = '<option value="">Genre tidak tersedia</option>';
        }

        try {
            const booksResult = await apiRequest("/books?limit=1");
            const total = Number(booksResult.pagination?.total);

            if (Number.isFinite(total)) {
                bookCount.textContent = total;
            }
        } catch (error) {
            // Jumlah di navbar tidak kritis; form tetap bisa dipakai.
            console.error("Gagal memuat jumlah buku:", error);
        }

        updatePreview();
    }

    muatTambahBuku();
});
