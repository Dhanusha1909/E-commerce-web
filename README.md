# Corner Store: full-stack e-commerce app

Node.js, Express 5, PostgreSQL, JWT login, plain HTML/CSS/JS frontend.

## Run
Needs Node 20.6+ and either Docker or a local PostgreSQL.

    docker compose up -d      # or create your own database
    cp .env.example .env      # set JWT_SECRET and ADMIN_PASSWORD
    npm install
    npm run setup             # tables, admin account, sample products
    npm start                 # http://localhost:3000

Log in as admin with ADMIN_EMAIL / ADMIN_PASSWORD. New registrations are normal users.

## API
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/products?search= | Public |
| POST, PUT, DELETE | /api/products[/:id] | Admin |
| POST, GET | /api/orders | Logged in (users see their own) |
| PATCH | /api/orders/:id | Admin |

Send `Authorization: Bearer <token>` on protected routes.

## Not included
Online payment, product images, pagination, login rate limiting. Add rate limiting and HTTPS before going live.
