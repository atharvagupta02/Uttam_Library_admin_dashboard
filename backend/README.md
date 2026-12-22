# Uttam Library backend

Express + MySQL API for Hostinger MySQL. The existing Vite app stays in `../`.

## Local setup

1. Copy `.env.example` to `.env` and enter the Hostinger MySQL hostname, database, username and password.
2. In Hostinger phpMyAdmin, select `u612523419_uttam_library`, open the SQL tab, import/run `schema.sql` from this folder. The script creates the tables, 68 seats and 40 lockers. Run it once.
3. `cd backend && npm install`.
4. Create an admin: `npm run create-admin -- admin "Library Admin" "Use-A-Long-Unique-Password"`.
5. Start: `npm run dev`.
6. Health check: `http://localhost:5000/api/health`.

## Hostinger database hostname

Use the MySQL hostname shown in hPanel > Databases > Management. Do not assume `127.0.0.1` from the phpMyAdmin screen is reachable from a separate Node.js application. If Hostinger requires remote MySQL access, add the backend server IP to Remote MySQL first. Do not expose MySQL publicly with `0.0.0.0/0` unless Hostinger explicitly requires it and you understand the risk.

## Payment behaviour

Pending bookings do not reserve or lock seats/lockers. After Razorpay signature verification or admin cash verification, the API inserts unique daily resource-slot rows and confirms the booking in one database transaction. The unique key prevents overlapping confirmed bookings. If another payment wins the resource first, the later payment is marked for manual refund handling; do not consider it a successful booking.

Set the Razorpay webhook URL to `https://YOUR-API-DOMAIN/api/payments/razorpay/webhook`, subscribe to `payment.captured` and `payment.failed`, and set the same webhook secret in `RAZORPAY_WEBHOOK_SECRET`.

## Phone OTP attendance

Configure Twilio Verify credentials. The fixed QR URL contains a random token generated once in `app_settings`. Students open the URL, enter their registered 10-digit Indian mobile number, verify the SMS OTP, and the API toggles today's attendance between check-in and check-out. Admin can print/download the QR from the Attendance page.

## Current integration boundary

The backend endpoints, admin login, attendance screen and locker inventory/booking screen are included. Existing Students, Seats, Memberships, Payments and Dashboard components still contain sample/local state and require page-by-page API wiring before those screens are production-ready. Do not migrate live records by treating the sample frontend data as real customer data.
