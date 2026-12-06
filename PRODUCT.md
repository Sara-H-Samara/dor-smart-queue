# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students (primary):** on their phones, in short and often stressed visits to a university Student Affairs office. They register, log in, take a ticket, see their place and estimated wait, and leave the queue. Mobile web first.
- **Staff (secondary):** at desks, serving students one at a time.
- **Admin (secondary):** configures services and counters.

## Product Purpose

Dor is a digital queue for a university Student Affairs office. Paper queue numbers give students no information about their place in line and no way to leave the office while they wait. Dor replaces them with a ticket on the student's phone. Success: students know their place and wait, and staff serve them without two desks taking the same student.

## Positioning

Honest remote waiting plus conflict-free calling: students see a real position and an estimated wait, so they can leave and come back; staff dispatch guarantees two desks never receive the same student. Both are built in Release 1.

## Operating Context

A university Student Affairs office with several services (for example course registration and document requests) and several counters per service. Tickets show a service code plus a three-digit number, for example R-001, D-001, numbered per service per day. Students use phones; staff use desk screens; a public waiting-room screen shows who is served now.

## Capabilities and Constraints

**Built:**
- Login and registration (name, email, password; email unique; password at least 8 characters and at most 72 bytes in UTF-8, so Arabic letters count as two).
- Role-based redirects after login (student, staff, admin).
- Take a ticket: one active ticket (waiting or called) at a time per student, and only when the service has an open counter.
- Student ticket screen: position, estimated wait (the average service time of the latest finished tickets of the same service from the last 14 days, measured from the call to Done; services shorter than 30 seconds or longer than 60 minutes are ignored; 5 minutes per person until there are 3 usable tickets; divided by the number of open counters of the service), called state with the counter name, leave the queue.
- Turn alert: when taking a ticket the student chooses near, medium or far. The student ticket screen shows an alert when the number of people ahead reaches 1 (near), 3 (medium) or 6 (far), times the number of open counters of the service. There is no alert and no alert promise when no counter is open or when the ticket is called.
- Open counters: a counter counts as open when an admin has turned it on and its service is on. The system does not know if a staff member is really at the counter. Admins should turn off counters that have no staff, because an open counter without staff makes the estimated wait too short and the alert too early.
- Staff desk: choose a counter, call next, see the current student and the waiting list, mark done or no-show.
- Automatic no-show: a called student who does not come is marked no-show 2 minutes after the call, and the counter is free for the next student. The first check after a deploy also turns older called tickets, including tickets of earlier days, into no-shows. The statistics count automatic and staff no-shows together.
- No-show countdown: the staff current student card and the student's called ticket show the time left until the automatic no-show (for example 1:23). The last 15 seconds are shown in red, screen readers hear one message when less than 30 seconds are left, and after 0:00 the card says the no-show is coming until the next check marks it. The server sends the time left, so a wrong clock on the device does not matter.
- Missed turn: after a no-show, the student's ticket stays on screen with a red "Missed" chip, the message "You missed your turn" and a "Get a new ticket" button. A no-show marked by staff shows the same card as an automatic one. The card is shown while the call was less than 30 minutes ago and the missed ticket is the student's latest ticket, also after a reload. An active ticket always wins over it, and once the student takes a new ticket the old missed ticket never comes back. Screen readers hear the message once. Done and cancelled tickets still show the service list.
- Admin screen: create, edit, turn on and turn off services and counters.
- Admin users screen at `/admin/users`: see all users, search them by name or email, and change a user's role (student, staff or admin). An admin cannot change their own role.
- Admin daily statistics screen at `/admin/statistics`: for today or an earlier day, the tickets served, the no-shows, the cancelled tickets and the average wait from taking a ticket to being called. It does not refresh by itself.
- Waiting screen at `/waiting-room` (no login) showing who is served at each open counter and the next tickets.
- Live updates on the student ticket screen, the current student and the waiting list of the staff desk, the waiting screen and the admin screen. They refresh when the server sends an event. While the live connection is not open, they ask the server every 5 seconds instead.
- Turn-near push alerts (Web Push, optional, needs VAPID keys), a theme choice (light, dark, device) and English and Arabic (right to left), each saved in the browser.

**Later ideas (not built; do not present as existing):**
- Email alerts, and push alerts on iPhone (needs HTTPS and an installed app).

**Technical:** Angular frontend; Java 21 Spring Boot backend with Spring Security (JWT); PostgreSQL. Planned, not set up yet: Flyway migrations, Docker Compose, GitHub Actions. The first staff and admin accounts are seeded in the database. Other staff and admin accounts are made by an admin, who changes the role of a registered user on the users screen.

**Terminology:** service, counter, ticket; ticket states WAITING, CALLED, DONE, NO_SHOW, CANCELLED.

## Evidence on Hand

No logo, brand assets, testimonials, usage data, or customer names exist; do not fabricate any.

## Product Principles

1. The student's phone is the primary surface; design for a quick, anxious glance.
2. Be honest about waiting: show real position and a clearly estimated wait, never false precision.
3. Each role sees only its own screens and actions.
4. Say plainly what happened, especially when no one is waiting or a login fails.
5. Never present planned features as available.

## Accessibility & Inclusion

English and Arabic (right to left) interface. Target WCAG 2.2 AA.
