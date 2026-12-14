
// ===================================
// LEMBAR API CONFIGURATION
// ===================================

// Runtime config is injected by Vite. The fallback also supports static hosting.
const API_BASE_URL = String(
    window.LEMBAR_CONFIG?.apiBaseUrl || "http://localhost:3000/api"
).replace(/\/+$/, "");

const HTML_ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => HTML_ESCAPE_MAP[character]);
}

// Nama penyimpanan token dan session
const TOKEN_KEY = "lembar:token";
const SESSION_KEY = "lembar:session";

// ===================================
// FUNGSI UTAMA REQUEST API
// ===================================

async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem(TOKEN_KEY);

    const headers = {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
    };

    // Tambahkan token jika pengguna sudah login
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                ...options,
                headers
            }
        );

        // Baca respons sebagai teks dulu, lalu parse JSON.
        // Kalau server menjawab bukan JSON (mis. halaman error HTML
        // atau 404 dari Express), errornya tetap terbaca jelas,
        // tidak tertukar dengan error jaringan.
        const responseText = await response.text();
        let result = null;

        try {
            result = responseText ? JSON.parse(responseText) : null;
        } catch (parseError) {
            const error = new Error(
                `Respons server bukan JSON (status ${response.status}).`
            );
            error.status = response.status;
            throw error;
        }

        // Jika request gagal
        if (!response.ok || result.success === false) {
            const error = new Error(
                result.message || "Terjadi kesalahan pada server."
            );

            error.status = response.status;
            error.errors = result.errors || [];

            throw error;
        }

        return result;

    } catch (error) {
        console.error("API Error:", error);

        // Jika terjadi kesalahan jaringan
        if (!error.status) {
            error.message =
                "Tidak dapat terhubung ke server. Periksa koneksi backend.";
        }

        throw error;
    }
}

// ===================================
// FUNGSI PENYIMPANAN SESSION
// ===================================

function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

function getSession() {
    const session = localStorage.getItem(SESSION_KEY);

    return session ? JSON.parse(session) : null;
}

function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
}

Object.assign(window, {
    apiRequest,
    clearSession,
    escapeHTML,
    getSession,
    saveSession,
});
