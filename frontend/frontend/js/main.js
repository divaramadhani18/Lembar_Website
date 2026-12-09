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

            const card = document.createElement ("div");
            card.classList.add("book-card");
            card.innerHTML = `
                <div class="book-cover-area">
                    <div class="book-cover" style="background-color: #f5efe5">
                        ${
                            book.cover_url
                                ? `<img src="${book.cover_url}" alt="Sampul ${book.title}">`
                                : `
                                    <span>${book.title}</span>
                                    <small>${book.author}</small>
                                `
                        }
                    </div>
                </div>

                <div class="book-info">
                    <div class="book-labels">
                        <span class="book-genre">
                            ${book.genre}
                        </span>

                        <span class="book-stock">
                            Stok: ${book.stock}
                        </span>
                    </div>

                    <h3>${book.title}</h3>

                    <p class="book-author">
                        ${book.author}
                    </p>

                    <p class="book-price">
                        Rp ${harga}
                    </p>

                    <div class="book-actions">
                        <button class="add-cart-btn">
                            + Keranjang
                        </button>

                        <button class="favorite-btn">
                            ♡
                        </button>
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