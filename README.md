# OmniServe

Online ordering for restaurants, on one platform for many of them. Customers order from a restaurant's own storefront, the kitchen works from a live display, riders deliver with a phone app, and owners watch sales as they happen.

| Folder | What it is |
| --- | --- |
| [`backend/`](backend) | REST API: Laravel 13, PHP 8.3, Sanctum, MySQL 8 or TiDB Cloud, Pusher |
| [`frontend/`](frontend) | Web app: React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, Recharts |
| [`mobile_app/`](mobile_app) | Rider app: Flutter, Riverpod, go_router, dio |

## What it does

- **Storefront.** Each restaurant has a public menu in its own colours at `/store/<slug>`. Customers search it, see which dishes sell most, order for delivery, pickup or a table, then follow the order on a private tracking link.
- **Kitchen display.** Orders move from pending to preparing to ready, with timers that flag late ones.
- **Rider app and web page.** Riders pick up ready orders and mark them delivered.
- **Owner dashboard.** Revenue, peak hours, prep times and best sellers, each period compared with the one before it. Also the menu and the workspace settings.
- **Orders.** Every order with its full history. Owners can print a receipt for an 80 mm printer or export the list as CSV.
- **Team.** Owners add kitchen staff, riders and other owners, and switch off the account of someone who leaves. A switched-off account is signed out and cannot sign in.
- **Platform console.** A super admin sees every restaurant and can work inside one by impersonating a member. Those sessions last 60 minutes, and the audit log names both people.

New restaurants sign up at `/register` and get their own workspace, first branch and menu categories.

### Order flow

| Order type | Path |
| --- | --- |
| Delivery | pending → preparing → ready → dispatched → delivered |
| Pickup and table | pending → preparing → ready → delivered |

An order can be cancelled until it is dispatched or delivered. Every change is stored with who made it, when, and from which IP address. Prices, tax and delivery fees are always calculated on the server.

### Roles

| | Owner | Kitchen | Rider | Super admin |
| --- | --- | --- | --- | --- |
| Dashboard, orders, menu, team, settings | yes | no | no | any restaurant |
| Kitchen display | yes | yes | no | by impersonation |
| Rider app and rider page | no | no | own and unclaimed deliveries | by impersonation (web) |
| Platform console, impersonation | no | no | no | yes |

A restaurant's staff can only ever reach their own restaurant's data. The API enforces this on every query, not only on the screens.

## Run it locally

You need PHP 8.3 with Composer, Node 22 and MySQL 8, plus Flutter 3.41 for the rider app.

### API

```bash
mysql -u root -e "CREATE DATABASE omniserve CHARACTER SET utf8mb4"

cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

Run `php artisan queue:work` in a second terminal to send live order events.

### Web app

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

It opens on <http://localhost:5173> and calls the API at `http://localhost:8000/api`. Set `VITE_API_BASE_URL` in `frontend/.env` to use another address. Without Pusher keys the app checks for new orders every 5 seconds.

### Rider app

```bash
cd mobile_app
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000/api
```

`10.0.2.2` is your computer as seen from the Android emulator. On a real phone, start the API with `php artisan serve --host=0.0.0.0` and use your computer's network address. The address can also be changed in the app, under Server settings on the sign-in screen.

### Seeded accounts

The seeder creates two restaurants, each with 60 days of past orders and 9 live ones. Every account uses the password in `SEED_USER_PASSWORD` in `backend/.env`.

| Role | Burger Lab | Artisan Roasters |
| --- | --- | --- |
| Owner | `owner@burger-lab.example` | `owner@artisan-roasters.example` |
| Kitchen | `kitchen@burger-lab.example` | `kitchen@artisan-roasters.example` |
| Rider | `rider@burger-lab.example` | `rider@artisan-roasters.example` |

The super admin is `admin@omniserve.example`.

## Before you deploy publicly

> [!WARNING]
> **Set a strong `SEED_USER_PASSWORD` before the first start.** The account emails above are public, and one of them is the super admin. The value in `backend/.env.example` is for local use only.

- The backend's Docker image migrates the database and seeds it when it is empty. Changing `SEED_USER_PASSWORD` afterwards does not change accounts that already exist.
- If it is left empty with `APP_ENV=production`, the seeder generates a password and prints it once in the log.
- Set `SEED_WORKSPACES=false` on the container to start without seeded accounts.
- Also set `APP_KEY`, `APP_DEBUG=false`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` and a real mailer. Password reset links are sent by email.

The backend has a [`Dockerfile`](backend/Dockerfile) for a container host such as Render, and the frontend is set up for Vercel with `frontend/` as its root directory.

## How the backend is organised

Controller → service → repository interface → Eloquent repository. Each validated endpoint has its own Form Request class.

| Folder in `backend/app` | Holds |
| --- | --- |
| `Http/Controllers/Api`, `Http/Requests`, `Http/Resources` | Reading requests and shaping responses |
| `Services` | Business rules and transactions |
| `Repositories/Contracts`, `Repositories/Eloquent` | Database access |
| `Models/Scopes`, `Support/TenantContext.php` | Keeping each restaurant's data apart |

## Checks

```bash
cd backend && php artisan test
cd frontend && npm run lint && npm run build
cd mobile_app && flutter analyze && flutter test
```
