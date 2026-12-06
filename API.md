# API reference

Base path: `/api`. Requests and responses use JSON. Dates and times are local server time, for example `2026-01-15T09:30:00`.

## Authentication

Log in with `POST /api/auth/login` and send the token in every protected request:

```
Authorization: Bearer <token>
```

Roles: `STUDENT`, `STAFF`, `ADMIN`. A new account made with register is always a `STUDENT`.

On every request with a token, the server checks the user and the role in the database. A token is only valid while the user exists and still has the role in the token. After a role change, the user must log in again to get a token with the new role.

| Situation | Status |
|---|---|
| No token, or an invalid token | `401` |
| Valid token, but the user no longer exists or the role in the token is not the role in the database | `401`, no body |
| Valid token, wrong role | `403` |

Endpoints that need no token, such as login and the public queue status, ignore an invalid or old token and answer as usual.

## Errors

Errors from the application use this shape:

```json
{
  "status": 409,
  "error": "Conflict",
  "message": "You already have an active ticket.",
  "timestamp": "2026-01-15T09:30:00"
}
```

A validation failure returns `400` and names the invalid fields:

```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Invalid value for: email, password.",
  "timestamp": "2026-01-15T09:30:00"
}
```

A body that is not valid JSON returns `400` with the message `The request body is not valid JSON.`

The `message` is always English text. The Arabic screens show it as it is for some failures. The plan is that the backend sends an error code and the screens translate it.

## Ticket statuses

`WAITING`, `CALLED`, `DONE`, `NO_SHOW`, `CANCELLED`.

| From | Can change to |
|---|---|
| `WAITING` | `CALLED`, `CANCELLED` |
| `CALLED` | `DONE`, `NO_SHOW` |
| `DONE`, `NO_SHOW`, `CANCELLED` | nothing |

### Automatic no-show

A called ticket becomes `NO_SHOW` by itself when the student does not come. The server checks every 10 seconds for tickets that are still `CALLED` and were called more than 2 minutes ago, and marks them `NO_SHOW`. A ticket called exactly 2 minutes ago is not marked yet. The change is the same as when staff press No-show: the counter is free for Call next, `finishedAt` stays empty, and a `ticket-changed` event is sent after the change is saved.

If staff press Done or No-show at the same moment as the check, only one of them wins. Staff get `409` when the check was first. The check skips a ticket that staff finished first.

The check has no date limit. The first check after the server starts or after a deploy turns every ticket that is still `CALLED` and was called more than 2 minutes ago into `NO_SHOW`. This includes tickets of earlier days, and students who were served while the server was down but were not marked done.

| Property | Default | Meaning |
|---|---|---|
| `dor.auto-no-show.timeout-seconds` | `120` | Seconds after the call before a ticket becomes `NO_SHOW`. At least 1. |
| `dor.auto-no-show.check-interval-seconds` | `10` | Seconds between two checks. At least 1. |

The server does not start when a property is not valid. A student becomes a no-show between the timeout and the timeout plus the check interval after the call.

#### No-show countdown

A called ticket in `GET /api/tickets/me`, `POST /api/counters/{counterId}/call-next` and `GET /api/counters/{counterId}/current` has two more fields:

| Field | Meaning |
|---|---|
| `millisecondsUntilNoShow` | Time left until the timeout, measured by the server clock when the answer was made. Never below `0`. |
| `noShowTimeoutSeconds` | The value of `dor.auto-no-show.timeout-seconds`. |

Both are `null` for a waiting ticket, for the answers of `done` and `no-show`, and for a called ticket without a call time.

A client counts down from the moment it receives the answer: deadline = its own clock at receipt + `millisecondsUntilNoShow`. The client then compares only with its own clock, so a different time on the server and the device does not matter. Do not compute the time from `calledAt`: it has no time zone. At `0` the ticket can still be `CALLED` for up to one check interval, until the next check marks it `NO_SHOW` and sends `ticket-changed`.

A ticket code is the service code, a dash and the number with three digits, for example `A-007`. Numbers start again each day, per service.

## Endpoints

31 endpoints in total.

### Public (4)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create a student account |
| POST | `/api/auth/login` | Get a token |
| GET | `/api/public/queue-status` | Data for the waiting screen |
| GET | `/api/public/queue-stream` | Live updates for the waiting screen |

### Student (8)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/services` | List active services |
| POST | `/api/tickets` | Take a ticket |
| GET | `/api/tickets/me` | Show my active ticket, or my ticket missed in the last 30 minutes |
| POST | `/api/tickets/me/cancel` | Cancel my waiting ticket |
| GET | `/api/tickets/me/stream` | Live updates for the student screen |
| GET | `/api/push/public-key` | Get the server key a browser needs to subscribe |
| POST | `/api/push/subscriptions` | Save this browser for "your turn is near" alerts |
| POST | `/api/push/subscriptions/remove` | Stop alerts on this browser |

### Staff (7)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/counters` | List open counters (staff and admin) |
| POST | `/api/counters/{counterId}/call-next` | Call the next waiting student |
| GET | `/api/counters/{counterId}/current` | Show the student now at the counter |
| GET | `/api/counters/{counterId}/waiting` | List waiting tickets of the counter's service |
| POST | `/api/tickets/{ticketId}/done` | Mark a called ticket done |
| POST | `/api/tickets/{ticketId}/no-show` | Mark a called ticket as no-show |
| GET | `/api/staff/stream` | Live updates for the staff desk |

### Admin (12)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/admin/stream` | Live updates for the admin screen |
| GET | `/api/admin/services` | List all services |
| POST | `/api/admin/services` | Create a service |
| PUT | `/api/admin/services/{id}` | Rename a service |
| PATCH | `/api/admin/services/{id}/active` | Turn a service on or off |
| GET | `/api/admin/counters` | List all counters |
| POST | `/api/admin/counters` | Create a counter |
| PUT | `/api/admin/counters/{id}` | Change name and service of a counter |
| PATCH | `/api/admin/counters/{id}/active` | Turn a counter on or off |
| GET | `/api/admin/users` | List users, with search and pages |
| PATCH | `/api/admin/users/{id}/role` | Change the role of a user |
| GET | `/api/admin/statistics/daily` | Statistics of one day |

## Public endpoints

### POST /api/auth/register

Request:

```json
{
  "fullName": "Test Student",
  "email": "student@example.com",
  "password": "example-pass-1"
}
```

`fullName`: 1 to 100 characters. `email`: valid email, up to 150 characters, saved in lower case. `password`: at least 8 characters and at most 72 bytes in UTF-8. English letters use 1 byte and Arabic letters use 2 bytes, so an Arabic password can have at most 36 letters. A longer password returns `400` `Invalid value for: password.`

Response `201`:

```json
{
  "id": 4,
  "fullName": "Test Student",
  "email": "student@example.com",
  "role": "STUDENT"
}
```

Errors: `400` invalid fields, `409` `Email is already registered.`

### POST /api/auth/login

Request:

```json
{
  "email": "student@example.com",
  "password": "example-pass-1"
}
```

Response `200`:

```json
{
  "token": "<jwt-token>",
  "fullName": "Test Student",
  "role": "STUDENT"
}
```

Errors: `400` invalid fields, `401` `Email or password is incorrect.` (also for a password longer than 72 bytes)

### GET /api/public/queue-status

No token needed. Shows the open counters with the ticket that is called now at each counter, up to 3 next waiting tickets, and how many more are waiting.

Response `200`:

```json
{
  "counters": [
    { "counterName": "Counter 1", "serviceName": "Registration", "ticketCode": "R-004" },
    { "counterName": "Counter 2", "serviceName": "Registration", "ticketCode": null }
  ],
  "nextTickets": [
    { "ticketCode": "R-005", "serviceName": "Registration" },
    { "ticketCode": "R-006", "serviceName": "Registration" }
  ],
  "moreWaitingCount": 0
}
```

`ticketCode` of a counter is `null` when no ticket is called at the counter now (for example after the student was marked done).

## Student endpoints

### GET /api/services

Response `200`: active services only.

```json
[
  { "id": 1, "name": "Registration", "code": "R", "active": true, "hasOpenCounter": true }
]
```

### POST /api/tickets

Request:

```json
{ "serviceId": 1, "distance": "MEDIUM" }
```

`distance` is optional. It tells how far the student is from the counter. Allowed values: `NEAR`, `MEDIUM`, `FAR`. A missing or `null` value means `NEAR`.

Response `201`:

```json
{
  "id": 12,
  "ticketCode": "R-005",
  "serviceId": 1,
  "serviceName": "Registration",
  "status": "WAITING",
  "createdAt": "2026-01-15T09:30:00",
  "distance": "MEDIUM"
}
```

Errors:

| Status | Message |
|---|---|
| `400` | `The request body is not valid JSON.` (also for an unknown `distance` value) |
| `400` | `This service is not available.` |
| `404` | `Service not found.` |
| `409` | `You already have an active ticket.` |
| `409` | `No counter is open for <service name> right now.` |
| `409` | `Please try again.` |

### GET /api/tickets/me

Shows the student's ticket of today that is `WAITING` or `CALLED`. When there is none, it shows the student's latest missed (`NO_SHOW`) ticket if that ticket was called less than 30 minutes ago (see [Missed ticket](#missed-ticket)).

Response `200` for a waiting ticket:

```json
{
  "ticketCode": "R-005",
  "serviceName": "Registration",
  "status": "WAITING",
  "position": 2,
  "peopleAhead": 1,
  "estimatedWaitMinutes": 10,
  "counterName": null,
  "hasOpenCounter": true,
  "distance": "MEDIUM",
  "turnIsNear": true,
  "alertAtPeopleAhead": 3,
  "millisecondsUntilNoShow": null,
  "noShowTimeoutSeconds": null
}
```

`estimatedWaitMinutes` is `position` times the average service time, divided by the number of open counters of the service, rounded up to whole minutes. It is `null` when no counter is open.

An open counter is a counter that is on, of a service that is on. The server does not know if a staff member is really at the counter.

The average service time is the average of the latest finished (`DONE`) tickets of the same service from the last 14 days. The service time of a ticket is measured from the call to Done. Services shorter than 30 seconds or longer than 60 minutes are ignored. Until there are 3 usable tickets, the default of 5 minutes per person is used. The server calculates the number. The screen only shows it.

The numbers can be changed with these properties:

| Property | Default | Meaning |
|---|---|---|
| `dor.estimated-wait.default-minutes` | `5` | Minutes per person when there are not enough usable tickets. At least 1. |
| `dor.estimated-wait.recent-count` | `10` | How many of the latest finished tickets are read. At least 1. |
| `dor.estimated-wait.minimum-samples` | `3` | How many usable tickets are needed before the average is used. At least 1 and not more than `recent-count`. |
| `dor.estimated-wait.shortest-service-seconds` | `30` | Services shorter than this are ignored. Not negative. |
| `dor.estimated-wait.longest-service-minutes` | `60` | Services longer than this are ignored. Must be longer than the shortest service. |
| `dor.estimated-wait.max-age-days` | `14` | Only tickets finished within this many days before now are read. At least 1. |

The server does not start when a property is not valid.

`turnIsNear` is decided by the server: it is `true` when `peopleAhead` is not more than `alertAtPeopleAhead`.

`alertAtPeopleAhead` is the limit of the `distance` times the number of open counters of the service. The limits are `NEAR` 1, `MEDIUM` 3 and `FAR` 6 people ahead. They can be changed with the `dor.turn-alert.*` properties. A limit of 0 stays 0 for any number of counters.

| Property | Default | Meaning |
|---|---|---|
| `dor.turn-alert.near-people-ahead` | `1` | Limit for `NEAR`. Not negative. |
| `dor.turn-alert.medium-people-ahead` | `3` | Limit for `MEDIUM`. Not less than the `NEAR` limit. |
| `dor.turn-alert.far-people-ahead` | `6` | Limit for `FAR`. Not less than the `MEDIUM` limit. |

The server does not start when a limit is not valid.

`alertAtPeopleAhead` is `null` when no counter is open or the ticket is called.

`turnIsNear` is always `false` when no counter is open or the ticket is called.

Examples with an average service time of 4 minutes, a ticket at `position` 6 (5 people ahead) and `distance` `MEDIUM`:

| Open counters | `estimatedWaitMinutes` | `alertAtPeopleAhead` | `turnIsNear` |
|---|---|---|---|
| 1 | 24 | 3 | `false` |
| 2 | 12 | 6 | `true` |
| 0 | `null` | `null` | `false` |

Response `200` for a called ticket:

```json
{
  "ticketCode": "R-005",
  "serviceName": "Registration",
  "status": "CALLED",
  "position": null,
  "peopleAhead": null,
  "estimatedWaitMinutes": null,
  "counterName": "Counter 1",
  "hasOpenCounter": true,
  "distance": "MEDIUM",
  "turnIsNear": false,
  "alertAtPeopleAhead": null,
  "millisecondsUntilNoShow": 83250,
  "noShowTimeoutSeconds": 120
}
```

`millisecondsUntilNoShow` and `noShowTimeoutSeconds` are explained in [No-show countdown](#no-show-countdown).

#### Missed ticket

Response `200` for a missed ticket:

```json
{
  "ticketCode": "R-005",
  "serviceName": "Registration",
  "status": "NO_SHOW",
  "position": null,
  "peopleAhead": null,
  "estimatedWaitMinutes": null,
  "counterName": null,
  "hasOpenCounter": false,
  "distance": "MEDIUM",
  "turnIsNear": false,
  "alertAtPeopleAhead": null,
  "millisecondsUntilNoShow": null,
  "noShowTimeoutSeconds": null
}
```

- A missed ticket is shown only when the student has no `WAITING` or `CALLED` ticket of today. An active ticket always wins.
- The missed ticket must be the student's latest ticket by creation time. If the student has a newer ticket in any status (`WAITING`, `CALLED`, `DONE`, `CANCELLED` or `NO_SHOW`), the older no-show is not shown.
- Only the latest `NO_SHOW` ticket counts, and only while its call time is strictly after now minus 30 minutes. The 30 minutes are fixed in the code and cannot be changed with a property.
- There is no date limit: a ticket called at 23:50 is still shown at 00:10.
- An automatic no-show and a no-show marked by staff look the same here.
- `DONE` and `CANCELLED` tickets are never shown. They give `404` as before.
- Taking a new ticket works as usual while a missed ticket is shown.

Errors: `404` `You do not have an active ticket.`

### POST /api/tickets/me/cancel

No body. Response `204` with no content.

Errors: `404` `You do not have an active ticket.`, `409` `A called ticket cannot be cancelled.`

### POST /api/push/subscriptions

Saves the push subscription of this browser, so the server can send a "your turn is near" alert later. Only a `STUDENT` can call it. The body is the browser's `subscription.toJSON()`:

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/abc123",
  "expirationTime": null,
  "keys": { "p256dh": "BPq...", "auth": "kd3..." }
}
```

- `endpoint`: required, at most 1024 characters, and it must pass the [push service allowlist](#push-service-allowlist).
- `keys.p256dh`: required, base64url. It must decode to 65 bytes that start with `0x04`.
- `keys.auth`: required, base64url. It must decode to 16 bytes.
- Other fields, such as `expirationTime`, are ignored.

Response `204` with no content. The answer is the same for a new browser, for the same browser saved again, and for a browser that was saved by another student before.

- Saving the same `endpoint` again updates the keys and the save time. It does not add a row.
- Saving an `endpoint` that another student saved before moves it to the caller (for example, another student signed in on the same browser).
- One student keeps at most 5 browsers. Saving a sixth one deletes the one that was saved least recently.

| Status | When | Message |
|---|---|---|
| `400` | A field is missing, empty, too long or has the wrong key length | `Invalid value for: <fields>.` (for example `keys.p256dh`) |
| `400` | The body is not valid JSON | `The request body is not valid JSON.` |
| `400` | The `endpoint` is not on the allowlist | `This push service is not supported.` |
| `401` | No token or an old token | no body |
| `403` | The caller is not a `STUDENT` | no body |

The server never returns the `endpoint` or the keys, and never writes them to the log.

### POST /api/push/subscriptions/remove

Stops alerts on this browser. Only a `STUDENT` can call it.

```json
{ "endpoint": "https://fcm.googleapis.com/fcm/send/abc123" }
```

Response `204` with no content. It deletes the subscription only when it belongs to the caller. The answer is also `204` when nothing was deleted, so the caller cannot learn whether another student saved this `endpoint`.

| Status | When | Message |
|---|---|---|
| `400` | `endpoint` is missing, empty or longer than 1024 characters | `Invalid value for: endpoint.` |
| `401` | No token or an old token | no body |
| `403` | The caller is not a `STUDENT` | no body |

### Push service allowlist

The server saves only endpoints of these push services:

| Host | Browsers |
|---|---|
| `fcm.googleapis.com` | Chrome, Android, Samsung Internet, Opera, Brave |
| `updates.push.services.mozilla.com` | Firefox |
| `web.push.apple.com` | Safari on macOS 13+ and iOS 16.4+ |
| `*.notify.windows.com` | Edge on Windows, for example `wns2-par02p.notify.windows.com` |

An endpoint passes only when all of these are true:

- The scheme is `https`.
- There is no user name or password before the host.
- There is no port, or the port is `443`.
- The host, in lower case, is exactly one of the hosts above. The host is read from the parsed URL, never from the raw text, so `fcm.googleapis.com.attacker.com` and `https://attacker.com/fcm.googleapis.com` fail.
- A `*.` entry matches exactly one extra label made of letters, digits and `-`. So `wns2-par02p.notify.windows.com` passes, but `a.b.notify.windows.com` and `notify.windows.com` fail.
- A host with a trailing dot, an IP address and `localhost` always fail.

To add a push service:

1. Add its host to `ALLOWED_PUSH_HOSTS` in `PushEndpointPolicy`. It is the only place that lists the hosts.
2. Use an exact host when the service has one fixed host. Use `*.` only when the first label changes per device, and never for a host that someone else can register.
3. Add one passing and a few failing endpoints for the new host to `PushEndpointPolicyTest`.
4. Add the host to the table above.

### GET /api/push/public-key

Gives the browser the server's public key (the VAPID key) to pass as `applicationServerKey` to `pushManager.subscribe`. Only a `STUDENT` can call it.

Response `200`:

```json
{ "publicKey": "BPq..." }
```

`publicKey` is the base64url form of the 65-byte P-256 public key.

| Status | When | Message |
|---|---|---|
| `401` | No token or an old token | no body |
| `403` | The caller is not a `STUDENT` | no body |
| `404` | Web Push is off on this server (see [Turn-near alerts](#turn-near-alerts-web-push)) | `Push notifications are not available.` |

### Turn-near alerts (Web Push)

When a waiting ticket becomes near (see `turnIsNear`), the server sends one alert to every browser the student saved, at most once per ticket.

**When the alert is sent.** If alerts are on (the student has at least one saved browser) and the turn is near, the student gets exactly one alert for that ticket.

- The server marks a ticket as alerted (`near_alert_claimed_at`) only when its student has at least one saved browser at that moment. A near ticket without a saved browser stays unmarked.
- Every successful `POST /api/push/subscriptions` checks the student's service again, also when the same browser is saved again. So a student who turns alerts on while the turn is already near gets the alert right away.
- Saving two browsers at the same time, or saving the same browser again, never sends a second alert for the same ticket.
- The alert goes to the browsers saved at the moment of sending. A browser saved later gets nothing for that ticket, but it gets the alert for the next ticket.
- If every browser is removed after the ticket was marked but before the alert went out, or if every send fails, no alert comes for that ticket, also when alerts are turned on again.
- A rejected save (`400`, `401`, `403`) starts no check.

**Server settings.** Web Push needs three environment variables. A test proves that these exact names reach the server settings:

| Variable | Value |
|---|---|
| `DOR_PUSH_VAPID_PUBLIC_KEY` | base64url of the 65-byte uncompressed P-256 public key |
| `DOR_PUSH_VAPID_PRIVATE_KEY` | base64url of the PKCS#8 DER private key, on one line |
| `DOR_PUSH_VAPID_SUBJECT` | a `mailto:` or `https://` address of the person who runs the server |

- None of the three set: the server starts, Web Push is off, and the log says `Web Push is off: set DOR_PUSH_VAPID_PUBLIC_KEY, DOR_PUSH_VAPID_PRIVATE_KEY and DOR_PUSH_VAPID_SUBJECT to turn it on.` The ticket screen still shows "Your turn is near".
- Only some set, a key that cannot be read, a public key that does not belong to the private key, or a subject without `mailto:` or `https://`: the server does not start. The error names the variable, never its value.
- The keys are never written to git, logs or responses. Only the public key is returned, by `GET /api/push/public-key`.

To make a key pair on macOS or Linux:

```sh
openssl ecparam -name prime256v1 -genkey -noout -out vapid-ec.pem
openssl pkcs8 -topk8 -nocrypt -in vapid-ec.pem -outform DER | base64 | tr '+/' '-_' | tr -d '=\n'
openssl ec -in vapid-ec.pem -pubout -outform DER | tail -c 65 | base64 | tr '+/' '-_' | tr -d '=\n'
rm vapid-ec.pem
```

The second command prints the private key and the third prints the public key.

**The message.** The encrypted payload is `{"ticketCode":"R-007","serviceName":"Registration"}`. It is sent with `TTL: 600` (10 minutes) and `Urgency: high`. The service worker shows the text and opens `/student` on a click.

**How sending works.**

- Just before sending, the server checks that the ticket is still `WAITING`. If not, nothing is sent.
- Each browser is sent separately. One failure does not stop the others.
- The endpoint must still pass the [push service allowlist](#push-service-allowlist). If not, it is not sent and its subscription is deleted.
- The HTTP client never follows redirects. It waits at most 5 seconds to connect and 10 seconds for an answer.
- There is no retry.

| Push service answer | What the server does |
|---|---|
| `2xx` | Saves the time in `last_success_at` |
| `404` or `410` | Deletes the subscription, unless the student saved the same browser again in the meantime |
| Any other status, a timeout or a network error | Keeps the subscription and logs the result |

The log shows only the subscription id and the result, never the endpoint, the keys or the message.

## Staff endpoints

### GET /api/counters

Open counters: the counter is on and its service is on. Sorted by counter name. Also allowed for admin.

Response `200`:

```json
[
  { "id": 1, "name": "Counter 1", "serviceId": 1, "serviceName": "Registration" }
]
```

### POST /api/counters/{counterId}/call-next

No body. Calls the oldest waiting ticket of the counter's service for today.

Response `200`:

```json
{
  "id": 12,
  "ticketCode": "R-005",
  "studentName": "Test Student",
  "status": "CALLED",
  "calledAt": "2026-01-15T09:40:00",
  "counterName": "Counter 1",
  "millisecondsUntilNoShow": 120000,
  "noShowTimeoutSeconds": 120
}
```

`millisecondsUntilNoShow` and `noShowTimeoutSeconds` are explained in [No-show countdown](#no-show-countdown).

Response `204` with no content when nobody is waiting.

Errors:

| Status | Message |
|---|---|
| `404` | `Counter not found.` |
| `409` | `This counter is not active.` |
| `409` | `The service of this counter is not active.` |
| `409` | `This counter is already serving a student.` |

### GET /api/counters/{counterId}/current

Response `200`: the same body as call-next, for the student now called at the counter.
Response `204` with no content when the counter has no called student today.

Errors: `404` `Counter not found.`

### GET /api/counters/{counterId}/waiting

Lists the waiting tickets of the counter's service for today, oldest first, up to 20. `waitingCount` is the full number of waiting tickets.

Response `200`:

```json
{
  "waitingCount": 2,
  "tickets": [
    { "ticketCode": "R-006", "createdAt": "2026-01-15T09:35:00" },
    { "ticketCode": "R-007", "createdAt": "2026-01-15T09:36:00" }
  ]
}
```

Errors: `404` `Counter not found.`

### POST /api/tickets/{ticketId}/done

No body. Response `200`: the same body as call-next, with `"status": "DONE"` and `millisecondsUntilNoShow` and `noShowTimeoutSeconds` set to `null`.

Errors: `404` `Ticket not found.`, `409` `Only a called ticket can be marked done.` The `409` also comes when the ticket already became `NO_SHOW` automatically (see [Automatic no-show](#automatic-no-show)).

### POST /api/tickets/{ticketId}/no-show

No body. Response `200`: the same body as call-next, with `"status": "NO_SHOW"` and `millisecondsUntilNoShow` and `noShowTimeoutSeconds` set to `null`.

Errors: `404` `Ticket not found.`, `409` `Only a called ticket can be marked as no-show.` The `409` also comes when the ticket already became `NO_SHOW` automatically (see [Automatic no-show](#automatic-no-show)).

## Admin endpoints

### GET /api/admin/services

Response `200`: all services sorted by name.

```json
[
  { "id": 1, "name": "Registration", "code": "R", "active": true }
]
```

### POST /api/admin/services

Request:

```json
{ "name": "Registration", "code": "r" }
```

`name`: 1 to 100 characters, trimmed. `code`: 1 or 2 English letters, saved in upper case.

Response `201`: a service, as in the list above.

Errors: `400` invalid fields, `409` `Service name already exists.`, `409` `This code is already used by another service.`, `409` `Service name or code already exists.`

### PUT /api/admin/services/{id}

Request:

```json
{ "name": "New name" }
```

Response `200`: the service.

Errors: `400` invalid fields, `404` `Service not found.`, `409` `Service name already exists.`

### PATCH /api/admin/services/{id}/active

Request:

```json
{ "active": false }
```

Response `200`: the service.

Errors: `400` invalid fields, `404` `Service not found.`, `409` `Finish the called student first.` (when turning off while a student of this service is called today)

### GET /api/admin/counters

Response `200`:

```json
[
  { "id": 1, "name": "Counter 1", "active": true, "serviceId": 1, "serviceName": "Registration" }
]
```

### POST /api/admin/counters

Request:

```json
{ "name": "Counter 1", "serviceId": 1 }
```

`name`: 1 to 100 characters, trimmed.

Response `201`: a counter, as in the list above.

Errors: `400` invalid fields or `This service is not available.`, `404` `Service not found.`, `409` `Counter name already exists.`

### PUT /api/admin/counters/{id}

Request: the same as create.

Response `200`: the counter.

Errors: `400` invalid fields or `This service is not available.`, `404` `Counter not found.` or `Service not found.`, `409` `Counter name already exists.`, `409` `Finish the called student first.` (when changing the service while a student is called at the counter)

### PATCH /api/admin/counters/{id}/active

Request:

```json
{ "active": false }
```

Response `200`: the counter.

Errors: `400` invalid fields, `404` `Counter not found.`, `409` `Finish the called student first.` (when turning off while a student is called at the counter)

## Admin: users

Only `ADMIN` can use these two endpoints. The answers never contain the password hash.

### GET /api/admin/users

Query parameters:

| Parameter | Default | Rule |
|---|---|---|
| `search` | empty | Optional. Trimmed. Matches part of the name or the email, upper or lower case. `%` and `_` match only themselves. At most 100 characters. Empty means all users. |
| `page` | `0` | The page number, starting at `0`. |
| `size` | `20` | Users per page, `1` to `100`. |

The list is always sorted by `fullName`, then by `id`. Other parameters, such as `sort`, are ignored.

Response `200`:

```json
{
  "users": [
    { "id": 2, "fullName": "Desk Staff", "email": "staff@dor.com", "role": "STAFF", "currentUser": false },
    { "id": 1, "fullName": "Office Admin", "email": "admin@dor.com", "role": "ADMIN", "currentUser": true }
  ],
  "page": 0,
  "size": 20,
  "totalUsers": 2,
  "totalPages": 1
}
```

`currentUser` is `true` only for the admin who sent the request.

Errors:

| Status | Message |
|---|---|
| `400` | `Page must be 0 or more.` |
| `400` | `Size must be 1 to 100.` |
| `400` | `Search must be at most 100 characters.` |

### PATCH /api/admin/users/{id}/role

Request:

```json
{ "role": "STAFF" }
```

`role`: `STUDENT`, `STAFF` or `ADMIN`, in capital letters.

Response `200`: the user, in the same shape as one row of the list. When the user already has this role, the answer is `200` with the unchanged user, and nothing is saved.

| Status | When | Message |
|---|---|---|
| `400` | `role` is missing, empty or not one of the three roles | `Invalid value for: role.` |
| `401` | The admin who sent the request is no longer an admin, for example after another admin changed their role at the same time | no body |
| `404` | No user has this id | `User not found.` |
| `409` | The admin tries to change their own role | `You cannot change your own role.` |
| `409` | The user is a student with a waiting or called ticket today | `Cancel or finish this student's ticket first.` |

At least one admin always remains, because an admin cannot change their own role.

After a role change, the old token of the changed user gets `401` on the next request (see [Authentication](#authentication)). The user must sign in again to get a token with the new role.

When a student gets another role, all of their saved push subscriptions are deleted in the same change.

A role change sends no live update event.

## Admin: statistics

Only `ADMIN` can use this endpoint.

### GET /api/admin/statistics/daily

Query parameters:

| Parameter | Default | Rule |
|---|---|---|
| `date` | today | Optional. The day to count, in the form `YYYY-MM-DD`. "Today" is the date of the server, the same date that new tickets get. |

All numbers count only the tickets of that day (the ticket date):

| Field | Meaning |
|---|---|
| `date` | The day that was counted |
| `servedCount` | Tickets with status `DONE` |
| `noShowCount` | Tickets with status `NO_SHOW` |
| `cancelledCount` | Tickets with status `CANCELLED` |
| `averageWaitSeconds` | The average time from taking the ticket to being called, in whole seconds (rounded). Only called tickets count (status `CALLED`, `DONE` or `NO_SHOW`). `null` when no ticket was called that day. |

Response `200`:

```json
{
  "date": "2026-11-29",
  "servedCount": 42,
  "noShowCount": 3,
  "cancelledCount": 5,
  "averageWaitSeconds": 734
}
```

A day without tickets answers `200` with `0` for every count and `null` for `averageWaitSeconds`.

Errors:

| Status | When | Message |
|---|---|---|
| `400` | `date` is empty, not in the form `YYYY-MM-DD`, or not a real date (for example `2026-02-30`) | `Date must be a real date in the form YYYY-MM-DD.` |
| `400` | `date` is after today | `The date cannot be in the future.` |
| `401` | No token or an invalid token | no body |
| `403` | A student or staff token | no body |

The statistics do not refresh by themselves. No live update event is sent for them.

## Cross-origin requests

The browser may call `/api/**` only from the origins in the property `dor.cors.allowed-origins`. The default is `http://localhost:4200`. Allowed methods are `GET`, `POST`, `PUT`, `PATCH`, `DELETE` and `OPTIONS`. Allowed request headers are `Authorization` and `Content-Type`.

## Live updates

The server can tell a screen when the queue changes, so the screen does not need to ask again and again. It uses server-sent events: one long GET request that stays open and receives small events. The polling endpoints above still work and are not changed.

| Path | Who | Gets |
|---|---|---|
| `GET /api/public/queue-stream` | Anyone, no token | `ticket-changed`, `configuration-changed` |
| `GET /api/tickets/me/stream` | `STUDENT` | `ticket-changed`, `configuration-changed` |
| `GET /api/staff/stream` | `STAFF` | `ticket-changed`, `configuration-changed` |
| `GET /api/admin/stream` | `ADMIN` | `configuration-changed` only |

### How to connect

Send `Accept: text/event-stream`. For the three protected streams, also send `Authorization: Bearer <token>`. The browser `EventSource` cannot send this header, so use `fetch` and read the response body as a stream.

Response `200` with `Content-Type: text/event-stream` and the header `X-Accel-Buffering: no`.

Errors: `401` for no token or an invalid token, `403` for a valid token with the wrong role. For example, an admin token on `/api/staff/stream` returns `403`. `429` when the client address already has too many open streams, `503` when the server has too many open streams in total. Both answers have no body. See [How many streams can be open](#how-many-streams-can-be-open).

The token is checked only when the stream opens. A stream that is already open stays open after the user is deleted or the role changes, until it closes. The next request or the next stream then gets `401`.

### Events

| Event | When it is sent | Sent to |
|---|---|---|
| `ready` | Right after the stream opens | The screen that connected |
| `ticket-changed` | After a ticket was taken, cancelled, called, marked done or marked no-show (by staff or automatically) | Public, student and staff streams |
| `configuration-changed` | After an admin created, renamed, turned on or turned off a service, or created, changed, turned on or turned off a counter | All four streams |

Every event has the data `{}`. An event only says that something changed. It has no names, ticket codes or numbers, and it does not say which ticket or service changed.

```
event:ticket-changed
data:{}

```

Every connected student stream and staff stream gets every `ticket-changed` event, not only the one of the student or counter that changed.

Every 25 seconds by default the server also sends a comment line (`:heartbeat`) to keep the connection open. A comment line is not an event. The time between two heartbeats is the property `dor.streams.heartbeat-interval-millis` (default `25000`).

### What the screen does

After `ready` and after every event, the screen asks for the data it needs with a normal request:

| Screen | Request |
|---|---|
| Waiting screen | `GET /api/public/queue-status` |
| Student ticket | `GET /api/tickets/me` while the student has a ticket, and `GET /api/services` after any event while the student has no ticket |
| Staff desk | `GET /api/counters/{counterId}/current` and `GET /api/counters/{counterId}/waiting`, only while no staff action is running |
| Admin | `GET /api/admin/services` and `GET /api/admin/counters` |

The screen must ask again after every `ready`. Events that came while the screen was not connected are not sent again.

### When events are sent

An event is sent only after the change is saved in the database. This is also true for an automatic no-show. A request that fails sends nothing. This includes `400`, `404` and `409` answers, and `call-next` when nobody is waiting (`204`). A role change (`PATCH /api/admin/users/{id}/role`) never sends an event.

### How long a stream stays open

The server closes each stream after 10 minutes. The time is the property `dor.streams.lifetime-millis` (default `600000`). The screen must open a new stream, with a valid token for the protected streams, and ask for the data again after `ready`. The server also closes all streams when it stops.

### How many streams can be open

All four stream paths share the same two limits. The limits are checked after the token, and before the stream is created.

| Limit | Default | Property | Answer when reached |
|---|---|---|---|
| Open streams for one client address | `100` | `dor.streams.max-streams-per-address` | `429` |
| Open streams in total | `1000` | `dor.streams.max-total-streams` | `503` |

The client address is the address of the direct connection. The headers `X-Forwarded-For` and `Forwarded` are not used. Behind a proxy or a load balancer, all clients share the address of the proxy. When both limits are reached, the answer is `429`.

The answer has no body and no `Retry-After` header. A slot is freed when the stream ends for any reason: the client closes it, it reaches its lifetime, a send fails, or the server stops. Streams that are already open are not affected by a refusal.

## Known limitations

See [Known limitations in the README](README.md#known-limitations).
