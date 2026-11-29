# Homepage Operations Links

The homepage now includes a public section titled **Connect With Mosaic Live**.

Links exposed:

- **I'm New Here** opens the membership form at `/membership/create`, from both the hero quick actions and the Connect card. It no longer opens the first-timer form.
- **Join the Mosaic Family** opens the same `/membership/create`.
- The first-timer form still exists at `/first-timer` and is reachable from the welcome team's check-in flow and from links an admin prints or shares. The homepage settings `homepageFirstTimerFormId` and `showFirstTimerOnHomepage` no longer change a homepage link.
- Attendance, prayer/follow-up, and AI assistant entry points remain available through their dedicated pages or embedded hero/chat experiences, but are not shown as homepage operation cards.

Admin controls live in the dashboard:

- Create first-timer forms from **Forms** with `formType=first_timer`, `status=active`, and `visibility=public`.
- Copy the form ID into Settings as `homepageFirstTimerFormId`.
- Toggle `showFirstTimerOnHomepage`.
- Create attendance sessions in **Attendance**, copy the session ID into Settings, and toggle `showAttendanceOnHomepage`.
