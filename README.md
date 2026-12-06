# Rail Yatra booking MVP

Rail Yatra is a local full-stack railway booking prototype built with React, Vite, Django REST Framework, and SQLite/MySQL. It includes account registration and sign-in, searchable sample train schedules, dated seat inventory, saved reservations, and cancellation.

## Run locally

### Backend

From `backend`:

1. Install Python dependencies: `python -m pip install -r requirements.txt`
2. If `.env` does not already exist, copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell), then set a private `SECRET_KEY`. `DB_ENGINE=sqlite` is configured for local development by default. To use MySQL, set `DB_ENGINE=mysql` and fill in the MySQL settings. If you already have a `.env`, keep it and set `$env:DB_ENGINE='sqlite'` in PowerShell when using the local SQLite database.
3. Apply migrations and load sample availability:

   ```powershell
   python manage.py migrate
   python manage.py seed_demo_data
   python manage.py runserver 127.0.0.1:8000
   ```

### Frontend

In a second terminal, from `frontend`:

```powershell
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). Vite proxies `/api` requests to the Django server on port 8000.

Create an account in the app to save bookings. “My bookings” lists that account’s reservations; cancelling a confirmed reservation restores the sample seat inventory.

## API

- `GET /api/stations/`
- `GET /api/trains/search/?from=New%20Delhi&to=Mumbai%20Central&date=YYYY-MM-DD&class=2A`
- `POST /api/auth/register/`, `POST /api/auth/login/`, `GET /api/auth/me/`
- `GET|POST /api/bookings/` (authentication required)
- `GET|DELETE /api/bookings/<id>/` (owner only)

## Important limitations

The included train schedules, fares, ratings, seat counts, and PNRs are sample data generated locally. Reservations are records in this app only: they are **not valid for travel**, do not connect to IRCTC, do not reflect live availability, and do not process payments. Use an authorized railway data/booking provider and payment integration before offering real bookings.
