# API & Service Communication Contracts

The LEMBAR backend exposes 23 JSON HTTP operations under `/api` for the web and mobile clients, plus a liveness endpoint. Client-server communication is synchronous REST; the request and response contract is maintained in [backend/openapi.json](../../../../../backend/openapi.json).

## Service Catalog

| Service | Port | Category | Purpose |
|---|---:|---|---|
| LEMBAR API | 3000 by default | API Layer | Authentication, catalog, favorites, cart, checkout, and order history |
| MySQL | 3306 by default | Infrastructure | Persistent application data |

## API Endpoints Inventory

All paths except `/health` use the `/api` prefix. `Auth` means a valid bearer JWT; `Admin` means an authenticated account with role `admin`.

| Service | Method | Path | Request Type | Response Type |
|---|---|---|---|---|
| LEMBAR API | GET | `/health` | None | HealthResponse |
| LEMBAR API | POST | `/api/auth/register` | RegisterRequest | RegisterResponse |
| LEMBAR API | POST | `/api/auth/login` | LoginRequest | LoginResponse |
| LEMBAR API | POST | `/api/auth/logout` | Auth bearer | NullDataResponse |
| LEMBAR API | GET | `/api/auth/me` | Auth bearer | UserResponse |
| LEMBAR API | PUT | `/api/auth/me` | Auth bearer, ProfileUpdateRequest | UserResponse |
| LEMBAR API | GET | `/api/books` | Query: q, genre, category, sort, page, limit | BookListResponse |
| LEMBAR API | GET | `/api/books/{id}` | Path: id | BookResponse |
| LEMBAR API | POST | `/api/books` | Admin, BookWriteRequest | BookResponse |
| LEMBAR API | PUT | `/api/books/{id}` | Admin, path id, BookWriteRequest | BookResponse |
| LEMBAR API | DELETE | `/api/books/{id}` | Admin, path id | IdResponse |
| LEMBAR API | GET | `/api/genres` | None | GenreListResponse |
| LEMBAR API | POST | `/api/genres` | Admin, GenreWriteRequest | GenreResponse |
| LEMBAR API | GET | `/api/favorites` | Auth bearer | BookListEnvelope |
| LEMBAR API | POST | `/api/favorites` | Auth bearer, FavoriteWriteRequest | FavoriteResponse |
| LEMBAR API | DELETE | `/api/favorites/{bookId}` | Auth bearer, path bookId | BookIdResponse |
| LEMBAR API | GET | `/api/cart` | Auth bearer | CartResponse |
| LEMBAR API | POST | `/api/cart` | Auth bearer, CartItemWriteRequest | CartItemMutationResponse |
| LEMBAR API | PATCH | `/api/cart/{itemId}` | Auth bearer, path itemId, QuantityWriteRequest | CartItemMutationResponse |
| LEMBAR API | DELETE | `/api/cart/{itemId}` | Auth bearer, path itemId | ItemIdResponse |
| LEMBAR API | POST | `/api/checkout` | Auth bearer, no body | CheckoutResponse |
| LEMBAR API | GET | `/api/orders` | Auth bearer, query page and limit | OrderListResponse |
| LEMBAR API | GET | `/api/orders/{id}` | Auth bearer, path id | OrderDetailResponse |
| LEMBAR API | GET | `/api/merch-rules` | None | MerchandiseRuleListResponse |

## Management & Observability Endpoints

| Service | Endpoint | Custom Metrics |
|---|---|---|
| LEMBAR API | `GET /health` | None |

## DTOs & Contracts

Request and response DTO schemas are defined in `backend/openapi.json`; they are JSON contracts rather than shared language classes. The contract includes RegisterRequest, LoginRequest, User, Book, Genre, FavoriteWriteRequest, CartItemWriteRequest, CartResponse, CheckoutResponse, OrderSummary, and MerchandiseRule. Responses use `{ success, message, data }`; paginated lists add `pagination`, and failures use `{ success: false, message, errors }`. Monetary MySQL DECIMAL values are serialized as strings. JSON field names are snake_case. There is no API version prefix; all client routes are under `/api`.

## Communication Patterns

- The browser/mobile client makes synchronous HTTP requests to the API. The API uses synchronous request/response SQL operations with MySQL; no message broker or asynchronous service calls are configured.
- The API performs checkout in one database transaction. It locks relevant cart, book, and merchandise rows; a stock conflict rolls the transaction back.
- No retry, circuit-breaker, service-discovery, or gateway-aggregation policy is configured.
- JWT bearer authentication is required for user operations. Role-based authorization protects book and genre creation. Registration always creates a `user`; user-owned order lookups are scoped to the authenticated user.
- HTTPS/TLS is not configured in the local development setup. Configure HTTPS at the deployment reverse proxy/platform before public deployment. Configure `CLIENT_ORIGIN` for the deployed frontend origin.

## Service Technology Matrix

| Service | Web | Data Access | Discovery | Gateway | Health | Cache | Metrics |
|---|---|---|---|---|---|---|---|
| LEMBAR API | Express.js | mysql2 connection pool | None | None | `/health` | None | None |
| MySQL | MySQL server | Native SQL | None | None | MySQL server health | None | None |

## Service Communication Sequence

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Client as "Web or Mobile Client"
    participant API as "LEMBAR REST API"
    participant Auth as "JWT and Role Middleware"
    participant DB as "MySQL"
    Client->>API: POST /api/auth/login
    API->>DB: Find user by email
    DB-->>API: User record and password hash
    API-->>Client: 200 token and user
    Client->>API: POST /api/checkout with bearer token
    API->>Auth: Verify JWT and load current role
    Auth->>DB: Find current user
    DB-->>Auth: User and role
    Auth-->>API: Authenticated user
    API->>DB: Begin transaction and lock cart and inventory
    alt Cart empty
        API-->>Client: 400 empty cart
    else Stock unavailable
        API->>DB: Roll back transaction
        API-->>Client: 409 stock conflict
    else Stock available
        API->>DB: Save order snapshots and decrement inventory
        API->>DB: Clear cart and commit transaction
        API-->>Client: 201 order summary
    end
```
