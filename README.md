# Employee Vacation (Persian calendar)

A small web app for vacation requests on the Persian (Jalali) calendar.

- Employees log in with their name and PIN, pick a date range on the Jalali calendar, and send a request.
- The manager (admin) accepts or declines requests.
- All employees see the accepted vacations on their calendar and in the "accepted" list.
- Overlapping requests: employees can submit a request for any working day. If the dates overlap another request, the app only shows a warning that the vacation may not be approved. The manager can accept or decline each request freely, even when requests overlap.

## Run

Needs Bun (already included with Freebuff Desktop).

On Windows, double-click `start.cmd` in this folder. It uses the Bun that comes with Freebuff Desktop.

Or from a terminal:

```bash
bun run server.js
```

Open http://127.0.0.1:3000 in a browser.

## Settings (environment variables)

| Variable         | Default     | Meaning                         |
| ---------------- | ----------- | ------------------------------- |
| `VACATION_PORT`  | `3000`      | HTTP port                       |
| `VACATION_HOST`  | `127.0.0.1` | Address to listen on            |
| `ADMIN_PASSWORD` | `admin123`  | Password for the manager tab    |
| `DATA_DIR`       | `./data`    | Folder for the SQLite database  |

To let other computers in your office use the app, double-click `start-network.cmd` in this folder (same as `start.cmd network`). It listens on all addresses at port 18080. On each computer open `http://<your-ip>:18080`. (Port 18080 is used because this PC gives many low ports to other programs; use a different port with `set VACATION_PORT=19000` before `start.cmd network`.)

## Features

- **Holidays:** Thursdays and Fridays are company holidays. Official Iranian holidays of 1405 and 1406 are also added. Holidays cannot be selected and are not counted as vacation days or in the quota. In the manager calendar, click any day to make it a holiday or a working day (for example, a working Thursday or an extra holiday).
- **Yearly quota:** each employee has a quota of vacation days per Jalali year (default 26). The manager sets it when adding the employee or later with the «سهمیه» button. Pending and accepted requests use the quota; declined and canceled requests do not.
- **CSV export and report:** the manager sees a «گزارش مرخصی‌ها» table with all requests and can filter by year (Jalali), employee and status. The «خروجی اکسل (CSV)» button downloads the filtered rows as a CSV file (opens in Excel). The top bar button «خروجی اکسل (همه)» downloads all requests without filters. When a year filter is active, the day count in the report and the CSV only counts days inside that year.
- **Change own PIN:** each employee can change their PIN with the «تغییر رمز» button.
- **Cancel an accepted vacation:** the manager can cancel an accepted vacation. The dates are freed again.

## First steps

1. Open the site, choose the **مدیر** tab, and log in with the admin password.
2. Add your employees (name, 4–10 digit PIN, and optional yearly quota in days; default 26).
3. Employees log in with the **کارمند** tab, pick dates, and submit.

Data is stored in `data/vacation.db` (SQLite). Back up that folder to keep your data.
