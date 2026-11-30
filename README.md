# Marriage Hall Booking Management System (Spring Boot + H2)

A beginner-friendly full-stack web application for managing marriage hall bookings.
Spring Boot REST API with an embedded, persistent H2 database (nothing to install), and a plain
HTML / CSS / Bootstrap 5 / JavaScript (Fetch API) dashboard.

## Features

- Add, list, search by ID, update and cancel bookings
- Hall availability checker
- Reports: event date range, minimum hall capacity, booking status
- Dashboard cards: total, confirmed, pending, cancelled (plus rent from confirmed bookings and the next events)
- Double-booking prevention in the service **and** in the database
- Persistent H2 file database, H2 console at `/h2-console`

## Technology stack

Java 21, Spring Boot 3.5.7 (Web, Data JPA, Validation), H2, Maven, HTML5, CSS3, Bootstrap 5.3 (bundled locally), vanilla JavaScript.

## Requirements

JDK 21, Maven 3.9+ (or Eclipse's built-in Maven), and internet access the first time so Maven can download the dependencies. Bootstrap is bundled, so the page itself works offline.
No database installation is needed.

## Import into Eclipse

1. Unzip the project.
2. **File > Import > Maven > Existing Maven Projects**, choose the folder that contains `pom.xml`, click **Finish**.
3. Wait for the dependencies to download. Make sure Eclipse uses JDK 21 (**Window > Preferences > Java > Installed JREs**).

## Run

- Eclipse: right-click `MarriageHallBookingApplication.java` > **Run As > Java Application**.
- Terminal, from the project folder: `mvn spring-boot:run`

Open **http://localhost:8081**. Run the unit tests with `mvn test`.

## Database

The data file is created in your user folder (`~/.marriagehall/marriagehall_db.mv.db`, for example
`C:\Users\<you>\.marriagehall\` on Windows) the first time the app starts, and is kept between restarts.
It does not matter which folder you start the app from. To reset the data, stop the app and delete the
`.marriagehall` folder.

**H2 console:** http://localhost:8081/h2-console

| Setting | Value |
|---|---|
| JDBC URL | `jdbc:h2:file:~/.marriagehall/marriagehall_db` |
| User name | `sa` |
| Password | (empty) |

Table: `MarriageHallBookings` with columns `BookingID`, `CustomerName`, `HallName`, `EventDate`, `HallCapacity`,
`RentAmount`, `BookingStatus` and `ActiveSlotKey` (used for double-booking protection, see below).
The H2 console is meant for development; disable it (`spring.h2.console.enabled=false`) before exposing the app to others.

## API

Base URL: `http://localhost:8081/api/v1/hall-bookings`

| Operation | Method | Endpoint | Success |
|---|---|---|---|
| Add booking | POST | `/api/v1/hall-bookings` | 201 |
| Display bookings | GET | `/api/v1/hall-bookings` | 200 |
| Get booking | GET | `/api/v1/hall-bookings/{id}` | 200 |
| Update booking | PUT | `/api/v1/hall-bookings/{id}` | 200 |
| Cancel booking | DELETE | `/api/v1/hall-bookings/{id}` | 204 |
| Date report | GET | `/api/v1/hall-bookings/reports/dates?start=2027-01-01&end=2027-03-31` | 200 |
| Capacity report | GET | `/api/v1/hall-bookings/reports/capacity?minCapacity=300` | 200 |
| Status report | GET | `/api/v1/hall-bookings/reports/status?status=CONFIRMED` | 200 |
| Availability (used by the dashboard) | GET | `/api/v1/hall-bookings/availability?hallName=Royal Palace Hall&eventDate=2027-02-14` | 200 |
| Statistics (used by the dashboard cards) | GET | `/api/v1/hall-bookings/reports/summary` | 200 |

Error codes: **400** validation or business rule, **404** booking not found, **409** hall already booked.

`DELETE /{id}` cancels the booking: the status becomes `CANCELLED` and the row is kept, so the date is free again.
`DELETE /{id}?permanent=true` removes the row completely (the *Delete* button on cancelled bookings uses this).

### Sample request (POST)

```json
{
  "customerName": "Ananya Shetty",
  "hallName": "Royal Palace Hall",
  "eventDate": "2027-02-14",
  "hallCapacity": 400,
  "rentAmount": 85000.00,
  "bookingStatus": "CONFIRMED"
}
```

Response `201`: the same JSON plus `"bookingId": 1`. Use a future date.

### Sample errors

Double booking, `409`:

```json
{
  "timestamp": "2026-11-28T10:15:30.123",
  "status": 409,
  "error": "Conflict",
  "message": "This hall is already booked for the selected date."
}
```

Validation, `400`:

```json
{
  "timestamp": "2026-11-28T10:16:02.456",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed. Please correct the highlighted fields.",
  "errors": {
    "hallCapacity": "Hall capacity must be greater than 50.",
    "rentAmount": "Rent amount must be greater than zero."
  }
}
```

### Try it with curl

```bash
curl -i -X POST http://localhost:8081/api/v1/hall-bookings -H "Content-Type: application/json" \
  -d '{"customerName":"Ananya Shetty","hallName":"Royal Palace Hall","eventDate":"2027-02-14","hallCapacity":400,"rentAmount":85000,"bookingStatus":"CONFIRMED"}'
curl http://localhost:8081/api/v1/hall-bookings
curl -G http://localhost:8081/api/v1/hall-bookings/availability --data-urlencode "hallName=Royal Palace Hall" --data-urlencode "eventDate=2027-02-14"
curl http://localhost:8081/api/v1/hall-bookings/reports/summary
curl -i -X DELETE http://localhost:8081/api/v1/hall-bookings/1
```

## How double booking is prevented

1. **Service check.** `countActiveBookings(hallName, eventDate)` counts bookings of the same hall (case-insensitive)
   on that date that are not `CANCELLED`. If the count is above zero, the new booking is rejected with a 409 and the
   message *"This hall is already booked for the selected date."*
2. **Updates** use `countActiveBookingsExcluding(..., id)`, so a booking never conflicts with itself.
3. **Cancelled bookings do not block** a date. Moving a booking back to CONFIRMED or PENDING re-runs the check.
4. **Serialized writes.** Add, update and cancel are `synchronized` and not wrapped in a long transaction, so the check
   and save run one request at a time and are committed before the next check.
5. **Database-level guarantee.** Each booking has an `ActiveSlotKey` column with a UNIQUE constraint
   (`uk_active_hall_date`). It holds `hallname|date` while the booking is CONFIRMED or PENDING and is NULL when it is
   CANCELLED. A unique column allows many NULLs, so cancelled bookings never conflict, but the database itself refuses
   two active bookings for the same hall and date, even if two requests arrive at the same moment (or if more than
   one application instance were running). The service turns that database error into the same 409 message.

## Project structure

```
pom.xml, README.md
src/main/java/com/example/marriagehall/
  MarriageHallBookingApplication.java
  entity/MarriageHallBooking.java
  dto/HallBookingDTO.java
  repository/MarriageHallRepository.java
  service/MarriageHallService.java, MarriageHallServiceImpl.java
  controller/MarriageHallController.java
  exception/ResourceNotFoundException.java, DoubleBookingException.java,
            InvalidBookingException.java, GlobalExceptionHandler.java
src/main/resources/application.properties
src/main/resources/static/index.html, css/style.css, js/app.js
src/test/java/.../MarriageHallServiceImplTest.java
```

## Troubleshooting

- **Red errors in `pom.xml` in Eclipse** (on `<project>`, `xsi:schemaLocation` or `<parent>`): Eclipse could not download
  Maven dependencies. The first import needs internet access to Maven Central.
  1. Wait until the progress bar at the bottom right finishes (language server and Maven indexing).
  2. Right-click the project > **Maven > Update Project...**, tick **Force Update of Snapshots/Releases**, click OK.
  3. **Window > Preferences > Maven**: make sure **Offline** is *not* ticked. If you are behind a proxy, set it under
     **Preferences > General > Network Connections**.
  4. If it still fails, close Eclipse, delete the folder `~/.m2/repository/org/springframework/boot/spring-boot-starter-parent`
     (`C:\Users\<you>\.m2\...` on Windows) and repeat step 2.
  5. Check **Window > Preferences > Java > Installed JREs** points to a JDK 21 (not a JRE).
- **"Non-resolvable parent POM" persists:** copy `extras/settings.xml` to your `.m2` folder (instructions are inside the file), then repeat the Update Project step.
- **The page works offline:** Bootstrap is bundled in `static/vendor`, so no CDN or web fonts are needed.

- **Port 8081 in use:** change `server.port` in `application.properties`.
- **Database "may be already in use":** another copy of the app is still running and holds the H2 file. Stop it first.
- **Hibernate / startup error (long stack trace ending in `Database.<init>` or "Unable to determine Dialect"):**
  1. Stop every running copy of the app (red square in the Console) and run again; two copies cannot share the H2 file.
  2. Run with JDK 21 or newer: Run > Run Configurations > your configuration > **JRE** tab > pick a JDK (not an old JRE).
  3. Right-click the project > **Maven > Update Project** (tick *Force Update*).
  4. Still failing? Scroll the Console up and read the first line starting with `Caused by:`; it names the real problem.
  5. If the database file is damaged, stop the app and delete the `.marriagehall` folder in your user folder.
