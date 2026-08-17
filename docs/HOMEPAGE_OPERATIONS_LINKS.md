# Homepage Operations Links

The homepage now includes a public section titled **Connect With Mosaic Live**.

Links exposed:

- **I'm a First-Timer** opens the active first-timer QR/form when one is active, otherwise `/first-timer`.
- **Create Member Profile** opens `/membership/create`.
- Attendance, prayer/follow-up, and AI assistant entry points remain available through their dedicated pages or embedded hero/chat experiences, but are not shown as homepage operation cards.

Admin controls live in the dashboard:

- Create first-timer forms from **Forms** with `formType=first_timer`, `status=active`, and `visibility=public`.
- Copy the form ID into Settings as `homepageFirstTimerFormId`.
- Toggle `showFirstTimerOnHomepage`.
- Create attendance sessions in **Attendance**, copy the session ID into Settings, and toggle `showAttendanceOnHomepage`.
