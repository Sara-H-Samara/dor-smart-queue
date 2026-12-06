# Dor: Smart Queue System

Dor is a digital queue for a university Student Affairs office. Paper queue numbers give students no information about their place in line and no way to leave the office while they wait. With Dor, a student takes a ticket on their phone, sees how many people are ahead, and is called to a counter by staff. A public screen in the waiting room shows who is being served.

## Features

**Student**

- Register and log in.
- Take a ticket for a service. A student can have only one active ticket (waiting or called) at a time. After it is done, no-show or cancelled, the student can take another. The ticket code looks like `R-001` and is numbered per service per day. A ticket can only be taken when the service has an open counter.
- Choose how far you are from the counter (near, medium or far) when you take a ticket. The ticket screen tells you when your turn is near: 1 person ahead for near, 3 for medium, 6 for far, times the number of open counters of the service.
- See how many people are ahead and an estimated wait (the average service time of the latest finished tickets of the same service from the last 14 days, 5 minutes per person until there are 3 usable tickets), divided by the number of open counters of the service.
- See when the ticket is called and which counter to go to.
- See how much time is left to reach the counter before the ticket becomes a no-show (for example "Please arrive within 1:23").
- See "You missed your turn" on a red "Missed" ticket after a no-show, with a "Get a new ticket" button. This is the same for an automatic no-show and a no-show marked by staff. The card is shown for 30 minutes after the call, also after a reload, but only while the missed ticket is the student's latest ticket. Once the student takes a new ticket, the old missed ticket never comes back, even after the new ticket is done or cancelled.
- Leave the queue while the ticket is still waiting.
- Get a phone or desktop alert when the turn is near. Under a waiting ticket, the button "Notify me when my turn is near" asks the browser for permission (only after the press, never on page load), and the alert shows "Your turn is near" with the ticket and service, for example "Ticket R-007 · Registration". Clicking the alert opens the Dor tab. Each ticket gets its own alert, and a new alert always makes a sound or banner again. The alert stays on screen until the student closes it where the system allows it (Chrome on Windows, Linux and Android; on macOS the system alert style decides), and it vibrates on Android (iPhone ignores vibration). A new version of the notification worker takes over open tabs at once, so nobody has to close all tabs to get it. The control shows one of these states:
  - "Notify me when my turn is near": alerts are not on yet.
  - "Alerts are on for this device", with a "Turn off" button.
  - "Alerts are blocked for this site...": the browser blocked alerts. The text explains how to allow them again in the site settings.
  - "This browser cannot send alerts. Keep this page open.": the browser has no Web Push, or the page is not on HTTPS or localhost. iPhone Safari is here too, until Dor can be added to the Home Screen.
  - Nothing: Web Push is off on the server (no VAPID keys, see `API.md`).
  - "Alerts could not be turned on." or "Alerts could not be turned off.", with the button to try again.
- Signing out turns alerts off on that device: the browser subscription is removed on the server and in the browser. When a session ends because the token expired, the browser subscription is removed too.
- If alerts are on and the turn is near, the student gets exactly one alert for that ticket. Turning alerts on while the turn is already near sends the alert right away. A device added after the alert was sent gets nothing for that ticket, and if all devices are removed before the alert goes out, no alert comes for that ticket (see "Turn-near alerts" in `API.md`).

**Staff**

- Choose a counter.
- Call the next student.
- See the current student and the waiting list (the first 20 tickets).
- Mark the current student as done or no-show.
- A called student who does not come is marked no-show automatically 2 minutes after the call. The counter is then free for the next student. The time is set with the `dor.auto-no-show.*` properties (see `API.md`).
- See the time left until that automatic no-show on the current student card (for example "No-show in 1:23").

**Admin**

- Create, edit, turn on and turn off services (a name and a code of 1 or 2 letters).
- Create, edit, turn on and turn off counters. Each counter belongs to one service.
- See all users, search them by name or email, and change a user's role (student, staff or admin). An admin cannot change their own role.
- See the statistics of one day on the Daily statistics screen (`/admin/statistics`): tickets served, no-shows, cancelled tickets and the average wait from taking a ticket to being called. The screen opens on today, and any earlier day can be chosen. It does not refresh by itself.

**Waiting screen** (`/waiting-room`, no login)

- Shows who is being served at each open counter.
- Shows the next 3 tickets and how many more are waiting.
- Built for a TV screen.

The student ticket screen, the waiting screen, the staff desk (current student and waiting list) and the admin lists refresh when the server sends a live update. While the live connection is not open, they ask the server every 5 seconds instead. The login and register screens do not refresh by themselves.

Every screen with a header (login, register, student, staff and admin) has a theme button. Each press goes to the next choice: light, dark, device. The first time, Dor follows the device setting. After a choice, the choice is saved in the browser and used on the next visit. The waiting screen has no button and follows the saved choice or the device setting.

Dor is available in English and Arabic. Arabic is shown right to left. Every screen with a header has a language button. English is used the first time. After a choice, the choice is saved in the browser and used on the next visit. The waiting screen has no button and uses the saved language. Opening `/waiting-room?lang=ar` or `/waiting-room?lang=en` sets and saves the language of that screen. Any other value is ignored.

## Tech stack

| Layer    | Technology                                           |
| -------- | ---------------------------------------------------- |
| Frontend | Angular 22 (standalone components, signals), Vitest  |
| Backend  | Java 21, Spring Boot 4.1.2, Spring Security with JWT |
| Database | PostgreSQL                                           |

Not yet in the project: Flyway migrations, Docker Compose, GitHub Actions. The tables are created automatically by Hibernate (`ddl-auto=update`).

## How to run

You need Git, Java 21, PostgreSQL (running), Node 26.9.0 with npm, and `openssl`. You do not need to install Maven. The first run downloads packages, so you need an internet connection. The commands are for macOS and Linux.

### 1. Clone

```bash
git clone https://github.com/Sara-H-Samara/dor-smart-queue.git
cd dor-smart-queue
```

### 2. Create the databases

```bash
createdb <database-name>
createdb dor_test
```

`dor_test` is only used by the backend tests. The example settings expect PostgreSQL on `localhost:5432`.

### 3. Backend

The file `application.properties` is not in the repository. Copy the example. Then, in the new file, replace `<database-name>` (the name from step 2), `<database-user>` and `<database-password>`:

```bash
cp backend/src/main/resources/application.properties.example backend/src/main/resources/application.properties
```

Set these environment variables before you start the backend:

| Name                     | Meaning                                                          | Example                   |
| ------------------------ | ---------------------------------------------------------------- | ------------------------- |
| `JWT_SECRET`             | Secret that signs the login tokens. Base64 of at least 32 bytes. | made by the command below |
| `JWT_EXPIRATION_MINUTES` | How long a login token is valid, in minutes.                     | `60`                      |
| `ADMIN_PASSWORD`         | Password of the seeded admin account.                            | `change-me-admin`         |
| `STAFF_PASSWORD`         | Password of the seeded staff account.                            | `change-me-staff`         |

Run these in the terminal where you will start the backend. Use your own passwords. They last only in that terminal. A new `JWT_SECRET` ends all earlier logins.

```bash
export JWT_SECRET="$(openssl rand -base64 32)"
export JWT_EXPIRATION_MINUTES=60
export ADMIN_PASSWORD='change-me-admin'
export STAFF_PASSWORD='change-me-staff'
```

The example file sets `dor.cors.allowed-origins=http://localhost:4200`. This is the address the browser may call the backend from. Change it if the frontend runs on another address.

**Push alerts (optional).** The "Notify me when my turn is near" alerts need a VAPID key pair. Set these three environment variables before you start the backend:

| Name                         | Meaning                                                              |
| ---------------------------- | -------------------------------------------------------------------- |
| `DOR_PUSH_VAPID_PUBLIC_KEY`  | Public key of the pair.                                              |
| `DOR_PUSH_VAPID_PRIVATE_KEY` | Private key of the pair. Keep it secret.                             |
| `DOR_PUSH_VAPID_SUBJECT`     | A `mailto:` or `https://` address of the person who runs the server. |

Without the keys the server still starts. Push is off, and the student screen does not show the control to turn alerts on. If only some of the three are set, or a key is not valid, the server does not start.

To make a key pair on macOS or Linux, first go to a folder outside the repository (for example `mkdir -p ~/dor-secrets && cd ~/dor-secrets`), so the key file is never created inside the repo. The second command prints the private key, the third prints the public key:

```bash
openssl ecparam -name prime256v1 -genkey -noout -out vapid-ec.pem
openssl pkcs8 -topk8 -nocrypt -in vapid-ec.pem -outform DER | base64 | tr '+/' '-_' | tr -d '=\n'
openssl ec -in vapid-ec.pem -pubout -outform DER | tail -c 65 | base64 | tr '+/' '-_' | tr -d '=\n'
rm vapid-ec.pem
```

Never write the keys into a file in the repository. See "Turn-near alerts" in [API.md](API.md) for the details.

Then start the server:

```bash
cd backend
./mvnw spring-boot:run
```

The backend runs on `http://localhost:8080`. The admin and staff accounts are created on the first start. Changing `ADMIN_PASSWORD` or `STAFF_PASSWORD` later does not change their passwords.

### 4. Frontend

Keep the backend running. Open a new terminal in the project root:

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:4200`. The development build calls the backend at `http://localhost:8080`.

### 5. Tests

**Backend.** The tests use the `test` profile and the `dor_test` database, so PostgreSQL must be running. The tables are created for the tests and dropped after (`create-drop`), so the tests do not touch your development data.

You need both settings files. The test file sets the test database (`dor_test`) and test options. The database user and password come from the main `application.properties` (step 3). Open a new terminal in the project root and copy the test example too:

```bash
cp backend/src/test/resources/application-test.properties.example backend/src/test/resources/application-test.properties
```

In the same terminal, set the environment variables as in step 3, then run:

```bash
cd backend
./mvnw test
```

Run only one Maven test command at a time. The tests share one test database (`dor_test`).

**Frontend.** Open a new terminal in the project root. `npm test` stays open and runs again when a file changes. To run the tests once, use `npm test -- --watch=false`.

```bash
cd frontend
npm test
```

## How to use it: one student visit

All tabs of one browser share one login. Use a second browser or a private window for the student.

1. Log in as the admin. Create a service (for example name `Course registration`, code `R`) and a counter for it.
2. Log in as the staff user. Choose the counter.
3. Open `http://localhost:4200/waiting-room` on another screen or tab.
4. Register as a student and log in. Choose the service and take a ticket. The ticket shows the people ahead and the estimated wait. The waiting screen shows the ticket under the next tickets.
5. As staff, press **Call next**. The student's ticket changes to called and shows the counter. The waiting screen shows the ticket at that counter.
6. As staff, press **Done**, or **No-show** if the student does not come. If staff press nothing, the ticket becomes no-show by itself about 2 minutes after the call.

## Test accounts

| Role  | Email           |
| ----- | --------------- |
| Admin | `admin@dor.com` |
| Staff | `staff@dor.com` |

The passwords are the values you set in `ADMIN_PASSWORD` and `STAFF_PASSWORD`. Students register themselves.

## Project structure

```text
backend/src/main/java/com/sara/backend/
  configurations/   security, CORS, and the seeded accounts
  controllers/      HTTP endpoints
  services/         business rules (implementations/ holds the classes)
  repositories/     database access
  entities/         database tables
  dtos/             requests/ and responses/
  exceptions/       error responses
  security/         JWT creation and checking
  streams/          live updates (server-sent events)
  notifications/    turn-near alerts (push/ sends the Web Push messages)
frontend/public/
  push-worker.js    service worker that shows the turn-near alert
frontend/src/app/
  core/             guards, interceptors, models, services,
                    live-updates/, push/ and translations/ (English and Arabic)
  features/         auth, student, staff, admin, waiting-screen
  shared/           icon, no-show-countdown, page-header (language and theme buttons), styles
  testing/          fakes and helpers used by the frontend tests
```

## API overview

| Who     | Endpoints                                                                                                                                                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public  | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/public/queue-status`, `GET /api/public/queue-stream`                                                                                                                                    |
| Student | `GET /api/services`, `POST /api/tickets`, `GET /api/tickets/me`, `POST /api/tickets/me/cancel`, `GET /api/tickets/me/stream`, `GET /api/push/public-key`, `POST /api/push/subscriptions`, `POST /api/push/subscriptions/remove`                      |
| Staff   | `GET /api/counters`, `POST /api/counters/{id}/call-next`, `GET /api/counters/{id}/current`, `GET /api/counters/{id}/waiting`, `POST /api/tickets/{id}/done`, `POST /api/tickets/{id}/no-show`, `GET /api/staff/stream`                               |
| Admin   | `GET /api/counters`, `GET /api/admin/stream`, and `GET`, `POST`, `PUT /{id}`, `PATCH /{id}/active` on `/api/admin/services` and `/api/admin/counters`, `GET /api/admin/users`, `PATCH /api/admin/users/{id}/role`, `GET /api/admin/statistics/daily` |

Protected endpoints need the header `Authorization: Bearer <token>`. See [API.md](API.md) for every endpoint with examples.

## Known limitations

- Login and register attempts are not limited. Anyone can try passwords without a delay.
- Staff are not tied to a counter. Any staff member can use any counter and can mark any ticket as done or no-show.
- When an admin turns a service off, the tickets already waiting stay waiting. They disappear from the waiting screen and cannot be called. The student still sees the ticket and can leave the queue. If the service is turned on again, they come back.
- There is no end-of-day close. Tickets belong to a date, and old waiting tickets are simply ignored the next day. Old called tickets become no-shows automatically.
- Old tickets are never deleted. The tickets table grows every day, and the statistics and the estimated wait read from it. A server that runs for years needs a cleanup of old tickets.
- The automatic no-show check has no date limit. The first check after the server starts or after a deploy turns every ticket that is still called and was called more than 2 minutes ago into a no-show. This includes tickets of earlier days, and students who were served while the server was down but were not marked done.
- The statistics count automatic no-shows and no-shows marked by staff together. They cannot be told apart.
- "Today" is the date of the server, so the server time zone decides when the ticket numbers start again.
- The estimated wait is the position times the average service time of the latest finished tickets of the same service from the last 14 days. The service time is measured from the call to Done, so it includes the walk to the counter. Services shorter than 30 seconds or longer than 60 minutes are ignored. Until there are 3 usable tickets, 5 minutes per person is used. The result is divided by the number of open counters of the service. The numbers are set with the `dor.estimated-wait.*` properties (see `API.md`).
- Live updates are limited to 100 open streams per client address and 1000 in total. The address is the one of the direct connection, so behind a proxy or a shared network all users share the same 100 (see "How many streams can be open" in `API.md`).
- Every ticket change sends a signal to every connected student, staff and waiting screen, not only to the ones of that service. Each student screen then asks the server for its ticket again.
- There are no database migrations. Hibernate creates and extends the tables (ddl-auto=update), but it does not change existing columns or constraints. Such a change needs manual SQL.
- Live updates work with one server only. The open streams are kept in the memory of that server, so a second server would not tell the screens connected to the first.
- A live stream sends only a signal that something changed. The screen must ask the server for the data. Events that came while a screen was disconnected are not sent again.
- If the heartbeat interval of the live streams is raised above about 50 seconds, the silence limit in `stream-live-update-watch.ts` must be raised too. Otherwise a healthy stream looks silent and reconnects every time the tab is shown.
- Texts that come from the server, such as the reason a request failed, stay in English in the Arabic screens. The plan is that the backend sends error codes and the screens translate them.
- Service and counter names are shown in Arabic only when the frontend knows them: names in a small built-in dictionary (`catalog-name-dictionary.ts`), and names like "Counter 2" or "Window 2", which become "شباك 2". Any other name stays as the admin typed it, and names in the admin screens and in the "Your turn is near" alert always stay in English. The names are not stored in the database.
- Staff and admin accounts cannot be created directly. A new person registers as a student, and an admin then changes the role on the users screen. The seed creates the first admin and staff accounts.

## Screenshots

| Screen                       | Theme and language | File                                    |
| ---------------------------- | ------------------ | --------------------------------------- |
| Login                        | light, English     | `screenshots/login-light.png`           |
| Student: ticket waiting      | light, English     | `screenshots/student-waiting-light.png` |
| Student: ticket waiting      | dark, English      | `screenshots/student-waiting-dark.png`  |
| Student: ticket waiting      | light, Arabic      | `screenshots/student-waiting-ar.png`    |
| Student: ticket called       | light, English     | `screenshots/student-called-light.png`  |
| Staff desk                   | light, English     | `screenshots/staff-desk-light.png`      |
| Admin: services and counters | light, English     | `screenshots/admin-light.png`           |
| Waiting screen               | dark, English      | `screenshots/waiting-screen-dark.png`   |
| Waiting screen               | light, Arabic      | `screenshots/waiting-screen-ar.png`     |

### Login

![Login screen with email and password fields, light theme](screenshots/login-light.png)

### Student

Ticket waiting in the light theme, in the dark theme and in Arabic, and ticket called.

<img src="screenshots/student-waiting-light.png" alt="Student screen showing a waiting ticket with position and estimated wait, light theme" width="240"> <img src="screenshots/student-waiting-dark.png" alt="Student screen showing a waiting ticket, dark theme" width="240"> <img src="screenshots/student-waiting-ar.png" alt="Student screen showing a waiting ticket in Arabic, right to left" width="240"> <img src="screenshots/student-called-light.png" alt="Student screen showing a called ticket with the counter name and the time left to arrive" width="240">

### Staff desk

![Staff desk with the current student and the waiting list](screenshots/staff-desk-light.png)

### Admin: services and counters

![Admin screen for managing services and counters](screenshots/admin-light.png)

### Waiting screen

![Public waiting screen with counters and next tickets, dark theme](screenshots/waiting-screen-dark.png)

![Public waiting screen in Arabic, right to left, light theme](screenshots/waiting-screen-ar.png)

## License

MIT
