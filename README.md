# SkillConnect

SkillConnect is a web-based service marketplace that connects people who offer skills (electricians, photographers, tutors and more) with people who need those services.

Built as a college major project (BCA Semester 6) with the MERN stack.

## Who uses it

| Role | What they can do |
|---|---|
| **Customer** | Browse and search services, view provider profiles and portfolios, request bookings, cancel bookings, save favorites, review completed bookings |
| **Provider** | Create a profile, add services, upload portfolio images, set weekly availability, accept or reject bookings, mark them complete, see reviews and an earnings summary, submit verification |
| **Admin** | Manage users, review provider verification, manage categories and services, monitor bookings, moderate reviews, handle reports and contact messages, see platform statistics |

Payments are arranged directly between the customer and the provider. SkillConnect does not process payments, and it has no chat or messaging.

## Tech stack

- **Frontend:** Create React App, React, Tailwind CSS 3, React Router, Axios
- **Backend:** Node.js, Express
- **Database:** MongoDB with Mongoose
- **Security:** JWT in HttpOnly cookies, bcrypt password hashing, Helmet, CORS limited to the frontend address, rate limiting on login and the contact form, role checks on the server for every protected route
- **Uploads:** multer, stored on disk in `backend/uploads`

## Requirements

- Node.js 20 or newer (developed on Node 24)
- MongoDB running locally (default `mongodb://127.0.0.1:27017`), MongoDB Compass is optional

## Folder structure

```text
skillconnect/
  backend/
    src/
      config/        database, environment and CORS settings
      controllers/   request handling
      middleware/    auth, uploads, error handling
      models/        Mongoose models
      routes/        API routes
      scripts/       createAdmin.js
      utils/         helpers
    tests/           PowerShell test scripts
    uploads/         uploaded portfolio images (created automatically)
  frontend/
    src/
      components/    shared UI pieces
      context/       auth and favorites state
      pages/         public, auth, customer, provider and admin pages
      routes/        AppRoutes.js
      services/      API calls
  docs/
```

## How to run

### 1. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Open `backend/.env` and set a long random value for `JWT_SECRET`:

```text
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/skillconnect
CLIENT_URL=http://localhost:3000
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
```

Start it:

```powershell
npm run dev
```

Check it at `http://localhost:5000/api/health`.

### 2. Frontend

Open a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm start
```

The site opens at `http://localhost:3000`. The `.env` file holds `REACT_APP_API_URL=http://localhost:5000/api` and `REACT_APP_API_ORIGIN=http://localhost:5000`. Restart `npm start` after changing it.

### 3. Create an admin

Public registration never creates an admin. Set the email and password in your terminal, then run the script (from the `backend` folder):

```powershell
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "choose-a-strong-password"
node src/scripts/createAdmin.js
```

Then log in at `/login` and add categories from the admin dashboard. Customers and providers register from `/register`.

## Demo accounts

Use these when presenting the project. Replace the placeholder with the demo password you set.

| Role | Email | Password |
|---|---|---|
| Customer | `test.customer@example.com` | `<demo password>` |
| Provider | `test.provider@example.com` | `<demo password>` |
| Admin | `test.admin@example.com` | `<demo password>` |

Change or remove these accounts before using the site for anything real.

## Main features

- Search and filter services by keyword, category, city, price and pricing type, with sorting and pagination
- Provider pages with services, portfolio gallery, weekly availability and approved reviews
- Booking requests with date and time checks (inside the provider's schedule, no overlap with accepted bookings)
- Booking lifecycle: pending, accepted, rejected, cancelled, completed
- Reviews after completed bookings, with admin moderation
- Favorites for services
- Provider verification: providers submit details, admins approve or reject with a note, providers can resubmit after a rejection
- Reports against users, services, reviews and portfolios, reviewed by admins
- Contact form with an admin inbox
- Admin analytics overview
- Responsive layout from 320 px phones to wide desktops

## Testing

PowerShell scripts in `backend/tests/` call the API directly. With the backend running:

```powershell
cd backend
.\tests\stage17-permissions.ps1
```

This logs in as a customer, a provider and an admin, and checks that every route allows or refuses each role correctly (291 checks, all passing at the time of writing). The other scripts (`stage9.ps1`, `stage10-*.ps1`, and so on) test bookings, users, reports, contact messages and analytics.

## Security notes

- Passwords are stored only as bcrypt hashes
- The login token is an HttpOnly cookie, `secure` when `NODE_ENV=production`
- Role checks happen on the server, not only in the React pages
- Users and categories are suspended or deactivated, never deleted through the API
- Real `.env` files stay out of any shared copy of the project (share `.env.example` only)

## Limits and future work

- No online payments (by design), no chat (by design)
- No forgot-password or change-password flow
- Verification takes text details only, with no document upload
- Time slots already taken are not greyed out on the booking form (the server still refuses overlaps)
- Images are stored on the local disk, so a hosted version would need cloud storage
"# SkillConnect" 
