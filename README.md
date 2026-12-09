# Event Ticket Booking API

> A transactional REST API built with Node.js, Express 5, and PostgreSQL that allows event organisers to create events, customers to book tickets, and users to retrieve or cancel bookings while maintaining accurate seat availability and preventing overselling.

---

## Problem Statement

Managing event registrations and ticket reservations requires accurate tracking of available seats. When multiple customers attempt to book tickets simultaneously, poorly designed systems can accidentally reserve more tickets than an event's actual capacity.

This project addresses that challenge by building a RESTful API that manages events, customers, and bookings while maintaining database consistency.

It uses PostgreSQL transactions, conditional database updates, and concurrency-safe booking operations to prevent overselling and ensure that cancelled bookings restore the available seats.

---

## Project Goals

- Build a RESTful API for event and ticket management.
- Design a relational database using PostgreSQL.
- Implement event creation and retrieval.
- Implement transactional ticket booking.
- Prevent overselling during simultaneous booking requests.
- Implement booking cancellation with automatic seat restoration.
- Validate incoming requests using Zod.
- Implement cursor-based pagination.
- Document API endpoints using OpenAPI and Swagger UI.
- Write automated tests for API functionality and concurrency.
- Practice backend development and database management.

---

## Tech Stack

**Backend:**

- Node.js
- Express 5
- JavaScript (ES Modules)

**Database:**

- PostgreSQL
- node-postgres (`pg`)

**Validation:**

- Zod

**API Documentation:**

- OpenAPI 3.1
- Swagger UI
- YAML

**Testing & Code Quality:**

- Node.js Test Runner
- Prettier

**Other Tools:**

- Git & GitHub
- Visual Studio Code
- Ubuntu Linux
- npm

---

## Features

- Create events with names, venues, dates, and ticket capacities.
- Retrieve individual event information.
- List events using cursor-based pagination.
- Display available seats for each event.
- Create ticket bookings for registered customers.
- Validate customer IDs and booking quantities.
- Prevent bookings when available seats are insufficient.
- Prevent overselling during concurrent booking requests.
- Cancel existing bookings.
- Automatically restore seats after successful cancellation.
- Retrieve individual booking information.
- List bookings associated with a specific event.
- Paginate event booking records.
- Handle unknown events, customers, and bookings.
- Validate request data using Zod.
- Provide structured JSON error responses.
- Interactive API documentation through Swagger UI.

---

## Database Design

The application uses PostgreSQL with three main relational tables.

**Events:**

Stores event information, including:

- Event name
- Venue
- Starting date and time
- Total capacity
- Remaining seats
- Event status

**Customers:**

Stores customer information, including:

- Customer name
- Email address
- Registration date

**Bookings:**

Stores ticket reservation information, including:

- Associated event
- Associated customer
- Number of tickets booked
- Booking status
- Booking date
- Cancellation date

Database constraints, foreign keys, and indices help maintain data integrity and improve query performance.

---

## API Endpoints

### Events

| Method | Endpoint      | Description                     |
| ------ | ------------- | ------------------------------- |
| POST   | `/events`     | Create an event                 |
| GET    | `/events`     | Retrieve events with pagination |
| GET    | `/events/:id` | Retrieve a specific event       |

### Bookings

| Method | Endpoint               | Description                    |
| ------ | ---------------------- | ------------------------------ |
| POST   | `/events/:id/bookings` | Create a booking               |
| GET    | `/events/:id/bookings` | Retrieve bookings for an event |
| GET    | `/bookings/:id`        | Retrieve a specific booking    |
| POST   | `/bookings/:id/cancel` | Cancel a booking               |

---

## API Documentation

The project includes interactive API documentation powered by Swagger UI.

**Swagger UI:**

`http://localhost:3000/docs/`

**OpenAPI Specification:**

`http://localhost:3000/openapi.json`

Use Swagger UI to explore endpoints, review request and response schemas, and interact with the documented API.

---

## Installation & Setup

### Clone the repository

```bash
git clone https://github.com/Hache-premier/Event-Ticket-Booking-API.git

cd Event-Ticket-Booking-API
```

---

### Install dependencies

```bash
npm install
```

---

### Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

Configure your database credentials in `.env`:

```env
NODE_ENV=development
PORT=3000
BASE_URL=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=event_ticket_booking
DB_USER=event_ticket_booking_app
DB_PASSWORD=your_local_database_password
```

Replace the example password with your actual local PostgreSQL password.

**Important:** Never commit `.env` or expose database credentials publicly.

---

### Configure PostgreSQL

Open the PostgreSQL shell:

```bash
sudo -u postgres psql
```

Create the application role and database:

```sql
CREATE ROLE event_ticket_booking_app
WITH LOGIN PASSWORD 'your_local_database_password';

CREATE DATABASE event_ticket_booking
OWNER event_ticket_booking_app;
```

If the role or database already exists, do not create it again. Use your existing configuration.

Exit PostgreSQL:

```sql
\q
```

---

### Create the database schema

Apply the database schema:

```bash
psql -h 127.0.0.1 \
  -U event_ticket_booking_app \
  -d event_ticket_booking \
  -f db/schema.sql
```

---

### Load sample data

```bash
psql -h 127.0.0.1 \
  -U event_ticket_booking_app \
  -d event_ticket_booking \
  -f db/seed.sql
```

The seed file provides sample customers and events for development.

---

### Run the application

Start the development server:

```bash
npm run dev
```

The API will be available at:

`http://localhost:3000`

To start the application without watch mode:

```bash
npm start
```

---

## Testing

The project uses Node.js's built-in test runner.

Run the automated test suite:

```bash
npm test
```

The tests cover:

- Event creation and retrieval.
- Request validation.
- Booking creation and cancellation.
- Unknown customers and resources.
- Insufficient seat availability.
- Concurrent booking requests.
- Booking retrieval.
- Cursor-based pagination.

**Test database:** Automated tests use a separate PostgreSQL test database configured through `.env.test`. Keep it separate from your development database.

---

## Code Formatting

Format the project:

```bash
npm run format
```

Check formatting without changing files:

```bash
npm run format:check
```

---

## Project Structure

```text
Event-Ticket-Booking-API/
├── db/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   └── openapi.yaml
├── src/
│   ├── controllers/
│   ├── repositories/
│   ├── routes/
│   ├── schemas/
│   ├── services/
│   ├── app.js
│   ├── db.js
│   └── server.js
├── test/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Challenges Faced

- Designing a relational database for events, customers, and bookings.
- Maintaining accurate seat availability during booking operations.
- Preventing overselling during concurrent booking requests.
- Implementing database transactions with proper commit and rollback handling.
- Restoring available seats when bookings are cancelled.
- Implementing cursor-based pagination.
- Handling PostgreSQL BIGINT identifiers safely in JavaScript.
- Validating request data and handling application errors.
- Documenting API operations using OpenAPI.
- Writing automated tests for database-dependent functionality.

---

## What I Learned

- How to build RESTful APIs using Node.js and Express.
- How to structure backend applications using controllers, services, repositories, routes, and schemas.
- How to design and manage relational databases using PostgreSQL.
- How to execute parameterized SQL queries using `pg`.
- How database transactions maintain data consistency.
- How conditional SQL updates help prevent overselling.
- How to handle concurrent database operations.
- How to implement pagination using database cursors.
- How to validate incoming requests using Zod.
- How to write automated integration tests using Node.js Test Runner.
- How to document REST APIs using OpenAPI and Swagger UI.
- How to use Git and GitHub to manage a backend development project.

---

## Future Improvements

- Implement customer registration and authentication.
- Introduce role-based access control for organisers and customers.
- Add event update and cancellation endpoints.
- Add customer booking history.
- Implement booking expiration.
- Introduce email notifications for booking confirmations and cancellations.
- Add rate limiting and additional security protections.
- Add structured application logging.
- Deploy the API to a cloud hosting platform.
- Set up continuous integration and deployment workflows.

---

## Author

_Ndonwi Ashley Cheo_\*

Software Engineer

Cameroon | Passionate about software development, backend engineering, and continuously learning new technologies.

---

## License

This project is licensed under the ISC License.
