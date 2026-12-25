# EZ-Attendance

Lecturers start a class and show a QR code; students scan it with their phones to sign attendance. The code changes every 15 seconds, so a photo of it soon stops working.

[![A lecturer's and a student's phone side by side](docs/images/demo.jpg)](docs/demo.mp4)

**[Watch the demo](docs/demo.mp4)** · **[How to use it](docs/how-to-use.md)**

- Lecturers: live QR codes, roll call, corrections to past classes, class list import from Excel or CSV, apologies, reports
- Students: scanning (also offline), attendance per course unit, low-attendance warnings, apologies
- Administrators: lecturers, course units and semesters

| Folder | What it is |
| --- | --- |
| `EZ-Attendance/` | The app (React Native, Expo SDK 58) |
| `backend/` | The API (PHP 8.2+, no framework) and the PostgreSQL schema |


## Run it on your computer

You need Node 22.13+ or 24, PostgreSQL 14+, and PHP 8.2+ with the `pdo_pgsql` and `curl` extensions. In XAMPP, open `C:\xampp\php\php.ini`, remove the `;` in front of `extension=pdo_pgsql`, and restart Apache.

1. Create the database, choosing your own password:

   ```
   psql -U postgres -c "CREATE ROLE ez_attendance LOGIN PASSWORD 'your-password'"
   psql -U postgres -c "CREATE DATABASE ez_attendance OWNER ez_attendance"
   ```

2. In `backend/`, copy `.env.example` to `.env`, fill in `DB_PASSWORD`, then create the tables and load the demo data:

   ```
   php bin/migrate.php --seed
   ```

3. Start the API. `0.0.0.0` lets a phone on the same Wi-Fi reach it:

   ```
   php -S 0.0.0.0:8000 -t public public/index.php
   ```

4. In `EZ-Attendance/`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to `http://<your computer's IP>:8000`. Then:

   ```
   npm install
   npx expo start
   ```

Demo sign-ins: lecturer `johndoe@example.com` / `password1`, student `2101000262` / `password1`, administrator `alice.thompson@example.com` / `password4`.

To use the app in a browser (`npm run web`), add its address, such as `http://localhost:8081`, to `CORS_ORIGINS` in `backend/.env`.

## Put it online for free

[Render](https://render.com) runs the API and the web version of the app; [Neon](https://neon.com) holds the database. Anyone with the address can open the sign-in page, but only people with an account get further.

1. On Neon, create a project (PostgreSQL 17, region Frankfurt to match `render.yaml`) and copy its host, database name, user and password. Turn **Connection pooling** off first: the app needs the direct host, without `-pooler` in it.
2. On Render, choose **New > Blueprint** and pick this repository. It reads `render.yaml` and asks for:

   | Setting | Value |
   | --- | --- |
   | `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | From Neon |
   | `EXPO_PUBLIC_API_URL` | The API's address, normally `https://ez-attendance-api.onrender.com` |
   | `CORS_ORIGINS` | The app's address, normally `https://ez-attendance-app.onrender.com` |

   Render adds letters to an address that is already taken. If that happens, correct the last two settings and redeploy both services.
3. The tables are created when the API starts. Add yourself as the first administrator from your own computer, in `backend/`:

   ```powershell
   $env:DB_HOST="..."; $env:DB_NAME="..."; $env:DB_USER="..."; $env:DB_PASSWORD="..."; $env:DB_SSLMODE="require"
   php bin/admin.php add-admin "Your Name" you@example.com
   ```

4. Sign in with the temporary password, then add a semester, lecturers and course units.

Never load the demo data there: its passwords are public. Limits of the free plans in December 2026: the API sleeps after 15 quiet minutes and takes about a minute to wake, and Render blocks the usual email ports, so password reset by email stays off.

For real use by a university, host it on a paid server with regular `pg_dump` backups. `docker-compose.yml` runs the API and PostgreSQL together; put HTTPS in front of it.

## Phone app

Set `EXPO_PUBLIC_API_URL` to the `https` address of the API and build with [EAS](https://docs.expo.dev/build/introduction/). Released apps refuse plain `http`. Check the app id `com.ezattendance.app` in `app.json` first: it cannot change after release.

## How it works

- **Accounts.** Administrators add lecturers, and lecturers add students. Everyone starts with a temporary password. `php bin/admin.php` adds the first administrator and recovers a lost one.
- **QR codes.** Each code is a signature of the class and the time, made with a secret that never leaves the server. It works for 15 to 30 seconds (`QR_SECONDS`).
- **Offline scans.** A code that arrives late cannot prove when it was scanned, so it waits for the lecturer to accept it.
- **Percentages.** Attended classes divided by finished classes, leaving out excused ones. Below `REQUIRED_PERCENTAGE` is flagged.
- **Known limit.** A live video call from inside the room could still pass on a code. The roll call screen shows who scanned in, so lecturers can check.
- **Settings** are listed in `backend/.env.example`, including the email account for password resets.

## Tests

The API tests change data, so use a scratch database loaded with `--seed`. Setting `QR_SECONDS=3` for that server makes them faster:

```
php tests/api_test.php http://127.0.0.1:8000
```

In `EZ-Attendance/`, `npm test` checks the spreadsheet reader.

## Credits

Developed by Obangakene Arnold Pius (Reg. No: 21/U/0262/GCS/PS).

Special thanks to Mr. Julius Peter Odeke for his guidance, trust and support throughout the Mobile Web Programming course. Your mentorship has greatly influenced our career paths. You were really a blessing.
