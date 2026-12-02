# EventHive API

EventHive is a modular RESTful backend for managing community events, ticket reservations with seat inventory tracking, and role-based event administration.

- **Live Deployment:** `https://your-deployment-url.onrender.com` *(update after deploying)*
- **Technical Interview Video:** `https://your-video-link` *(update after uploading)*

## Tech Stack

- **Runtime:** Node.js (22.x / 24.x LTS)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express 5.x
- **Database:** PostgreSQL with native `pg` (`Pool`) and parameterized raw SQL
- **Authentication:** `jsonwebtoken` (JWT) and `bcrypt`
- **Validation:** `zod`

## Project Structure

```text
├── package.json
├── tsconfig.json
├── .env.example
├── tests/
│   └── api.test.ts
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   ├── db.ts
    │   └── env.ts
    ├── db/
    │   ├── init.ts
    │   └── schema.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   ├── error.middleware.ts
    │   └── validate.middleware.ts
    ├── types/
    │   ├── auth.types.ts
    │   └── express.d.ts
    ├── utils/
    │   ├── appError.ts
    │   ├── jwt.ts
    │   └── response.ts
    └── modules/
        ├── auth/
        ├── event/
        └── booking/
```

## Getting Started

### 1. Clone and install dependencies

```bash
git clone https://github.com/shahriarnayem/eventhive-api.git
cd eventhive-api
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
PORT=5000
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/eventhive
JWT_SECRET=replace_with_a_strong_secret_key
JWT_EXPIRES_IN=7d
```

### 3. Initialize the database schema

```bash
npm run db:init
```

### 4. Run the application

```bash
# Development
npm run dev

# Production build & start
npm run build
npm start
```

### 5. Run integration tests

```bash
npm test
```

## Database Schema

- **`users`**: `id`, `name`, `email` (`UNIQUE`), `password`, `role` (`attendee` | `organizer`), `created_at`, `updated_at`
- **`events`**: `id`, `title`, `description`, `category`, `date`, `location`, `total_seats` (`> 0`), `available_seats` (`0..total_seats`), `price` (`NUMERIC(10, 2) >= 0`), `organizer_id` (`FK -> users.id`), `created_at`, `updated_at`
- **`bookings`**: `id`, `event_id` (`FK -> events.id ON DELETE CASCADE`), `attendee_id` (`FK -> users.id`), `tickets_booked` (`> 0`), `total_price` (`NUMERIC(10, 2)`), `status` (`confirmed` | `cancelled`), `created_at`, `updated_at`

## API Endpoints

Protected endpoints accept either `Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`.

### Authentication

#### `POST /api/v1/auth/signup` (Public)
Register a new user (`role` defaults to `attendee`; accepts `attendee` or `organizer`).

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```
- `201 Created`: returns registered user without `password`
- `400 Bad Request` · `409 Conflict`

#### `POST /api/v1/auth/login` (Public)
Authenticate with email and password to receive a JWT token.

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```
- `200 OK`: returns `{ token, user: { id, name, email, role } }`
- `400 Bad Request` · `401 Unauthorized`

### Events

#### `POST /api/v1/events` (Protected: `organizer`)
Create an event (`available_seats` is initialized to `total_seats`, and `organizer_id` is taken from the JWT).

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```
- `201 Created` · `400 Bad Request` · `401 Unauthorized` · `403 Forbidden`

#### `GET /api/v1/events` (Public)
List all events ordered by `created_at` descending. Supports optional `?search=` case-insensitive partial matching (`ILIKE`) on `title` and `description`.
- `200 OK`

#### `GET /api/v1/events/:id` (Public)
Retrieve a single event along with nested `organizer` (`id`, `name`, `email`).
- `200 OK` · `400 Bad Request` · `404 Not Found`

#### `PATCH /api/v1/events/:id` (Protected: owner `organizer`)
Update one or more fields (`title`, `description`, `category`, `date`, `location`, `total_seats`, `price`). Updating `total_seats` recalculates `available_seats = new_total_seats - confirmed_sold` and rejects with `400` if negative.
- `200 OK` · `400 Bad Request` · `401 Unauthorized` · `403 Forbidden` · `404 Not Found`

#### `DELETE /api/v1/events/:id` (Protected: owner `organizer`)
Delete an event when it has no `confirmed` bookings (remaining `cancelled` bookings are removed by cascade delete).
- `200 OK` (`data: null`) · `400 Bad Request` · `401 Unauthorized` · `403 Forbidden` · `404 Not Found`

### Bookings

#### `POST /api/v1/bookings` (Protected: `attendee` or `organizer`)
Reserve tickets for an upcoming event (`organizer` cannot book their own event). Uses a database transaction to lock the event row, validate seat availability, decrement `available_seats`, and store `total_price = tickets_booked * price`.

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```
- `201 Created` · `400 Bad Request` · `401 Unauthorized` · `403 Forbidden` · `404 Not Found`

#### `GET /api/v1/bookings` (Protected)
Retrieve the authenticated user's bookings ordered newest first, including nested `event` details (`id`, `title`, `date`, `location`).
- `200 OK` · `401 Unauthorized`

#### `PATCH /api/v1/bookings/:id/cancel` (Protected: booking owner)
Cancel a `confirmed` booking before the event date and restore `tickets_booked` to the event's `available_seats`.
- `200 OK` · `400 Bad Request` · `401 Unauthorized` · `403 Forbidden` · `404 Not Found` · `409 Conflict`
