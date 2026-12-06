# RailEase — Railway Reservation Prototype

RailEase is a full-stack railway booking prototype with a React frontend and a Django REST API. Search sample train schedules, compare classes and fares, create an account, and manage demo reservations.

> **Demo only:** This project is not affiliated with Indian Railways or IRCTC. Schedules, fares, availability, and PNRs are sample data. Reservations are not valid for travel; live railway inventory and payments are not supported.

## Features

- Search trains by origin, destination, date, and travel class
- View class fares and date-specific sample seat availability
- Register and sign in using JWT authentication
- Save reservations to an account and view booking history
- Cancel a confirmed reservation and return its seat to sample inventory
- Browse sample routes on a responsive React interface
- Manage trains and reservations through Django admin

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, CSS |
| Backend | Python, Django, Django REST Framework |
| Authentication | JSON Web Tokens (SimpleJWT) |
| Database | SQLite locally; PostgreSQL on Render; MySQL is configurable |

## Project layout

```text
backend/
  accounts/       Registration, login, and passenger profiles
  trains/         Train data, search, inventory, and booking APIs
  config/         Django settings and URL configuration
frontend/
  src/            React application and styles
README.md
```

## Run locally (Windows / PowerShell)

### 1. Configure the backend

Open a terminal at the project root:

```powershell
Set-Location .\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Open `backend/.env`, replace the placeholder `SECRET_KEY` with a private value, and keep `DB_ENGINE=sqlite` for local development. If you already have a `.env` configured for MySQL, leave it unchanged and set SQLite for this terminal instead:

```powershell
$env:DB_ENGINE = 'sqlite'
```

Apply database migrations, load sample trains, and start Django:

```powershell
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver 127.0.0.1:8000
```

The seed command creates sample train and availability records for the next 90 days. It does not reset existing seat counts when run again.

### 2. Start the frontend

In a second terminal at the project root:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` requests to Django on port `8000`. Create an account in the app to save and manage demo bookings.

## Tests

Run the backend tests with SQLite from the `backend` directory:

```powershell
$env:DB_ENGINE = 'sqlite'
python manage.py test
```

Build the frontend from the `frontend` directory:

```powershell
npm run build
```

## API overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/stations/` | Public | List stations in sample schedules |
| `GET` | `/api/trains/search/?from=New%20Delhi&to=Mumbai%20Central&date=YYYY-MM-DD&class=2A` | Public | Search sample trains and availability |
| `POST` | `/api/auth/register/` | Public | Create an account |
| `POST` | `/api/auth/login/` | Public | Sign in and receive JWT tokens |
| `POST` | `/api/auth/token/refresh/` | Public | Refresh an access token |
| `GET`, `PATCH` | `/api/auth/me/` | Authenticated | Read or update the signed-in profile |
| `GET`, `POST` | `/api/bookings/` | Authenticated | List the signed-in user's bookings or create one |
| `GET`, `DELETE` | `/api/bookings/<id>/` | Owner only | View or cancel one of the user's bookings |

Booking endpoints require `Authorization: Bearer <access-token>`. Search dates use `YYYY-MM-DD`; class codes include `1A`, `2A`, `3A`, `SL`, and `CC`.

## Deploy on Render

The root [`render.yaml`](./render.yaml) Blueprint defines a Django API, React static site, and PostgreSQL database. To deploy:

1. Push the `main` branch to GitHub.
2. Sign in to [Render](https://dashboard.render.com), choose **New → Blueprint**, and select this GitHub repository.
3. Review the services and environment settings from `render.yaml`, then apply the Blueprint.
4. Wait for the API, database, and static site deploys to finish. Open the `railease-web` URL shown in the Render dashboard.

The Blueprint uses Render's free plans. Free web services can sleep after inactivity, and free PostgreSQL databases expire after 30 days. This is suitable only for a temporary demo; upgrade to a persistent paid database before relying on stored accounts or bookings.

## Production and data limitations

This repository contains a working local prototype, not a production ticketing service. It has no connection to IRCTC, live train schedules, real seat inventory, payment gateway, or valid railway PNR system. Before accepting real bookings, integrate an authorized railway data/booking provider, a payment provider, production-grade secret management, and appropriate deployment infrastructure. GitHub Pages alone cannot host the Django API or database.
