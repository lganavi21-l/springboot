## Marriage Hall Booking Management System

# Project Overview

The **Marriage Hall Booking Management System** is a full-stack web application developed using Java Spring Boot to simplify and manage marriage hall booking operations efficiently.

The application allows users to add, view, update, search, and cancel marriage hall bookings. It also provides features such as hall availability checking, automatic rent and capacity selection, booking status management, and report generation.

The system prevents double bookings for the same hall on the same date and ensures that the guest count does not exceed the hall's capacity.

## Technologies Used

- **Programming Language:** Java 21
- **Backend Framework:** Spring Boot
- **ORM Framework:** Spring Data JPA
- **API:** REST API
- **Database:** H2 Database, MySQL
- **Frontend:** HTML, CSS, Bootstrap 5, JavaScript
- **Build Tool:** Maven

## Main Features

### Hall Management
- Add new marriage halls.
- View all available halls.
- Update hall details.
- Delete marriage halls.
- Check hall availability based on booking date.

### Booking Management
- Register new marriage hall bookings.
- View all booking details.
- Search bookings by customer name.
- Update existing booking information.
- Cancel or delete bookings.
- Retrieve bookings by date and status.

### Availability and Validation
- Check hall availability before booking.
- Automatically select hall rent and capacity.
- Prevent double bookings for the same hall on the same date.
- Validate guest count according to hall capacity.

### Booking Status Management
- Confirm bookings.
- Cancel bookings.
- Mark bookings as completed.

### Dashboard and Reports
- View total bookings.
- View confirmed and cancelled bookings.
- Calculate total revenue.
- Generate daily and monthly booking reports.

## REST API Endpoints

**Base URL:**
```text
http://localhost:8080/api
```

### 1. Hall Management APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/halls` | Add a new marriage hall |
| GET | `/halls` | Get all marriage halls |
| GET | `/halls/{id}` | Get hall details by ID |
| PUT | `/halls/{id}` | Update hall details |
| DELETE | `/halls/{id}` | Delete a marriage hall |
| GET | `/halls/available` | Get available halls by date |

### 2. Booking Management APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/bookings` | Create a new booking |
| GET | `/bookings` | Get all bookings |
| GET | `/bookings/{id}` | Get booking details by ID |
| PUT | `/bookings/{id}` | Update booking details |
| DELETE | `/bookings/{id}` | Delete a booking |
| GET | `/bookings/search?name={name}` | Search bookings by customer name |
| GET | `/bookings/date/{date}` | Get bookings by date |
| GET | `/bookings/status/{status}` | Get bookings by status |

### 3. Hall Availability APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/availability?date={date}` | Check available halls by date |
| GET | `/availability/{hallId}/{date}` | Check a particular hall's availability |
| POST | `/availability/check` | Check hall availability before booking |

### 4. Booking Status APIs

| Method | Endpoint | Description |
|---|---|---|
| PATCH | `/bookings/{id}/confirm` | Confirm a booking |
| PATCH | `/bookings/{id}/cancel` | Cancel a booking |
| PATCH | `/bookings/{id}/complete` | Mark booking as completed |

### 5. Dashboard and Report APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/dashboard` | Get dashboard summary |
| GET | `/reports/total-bookings` | Get total bookings |
| GET | `/reports/confirmed-bookings` | Get confirmed bookings |
| GET | `/reports/cancelled-bookings` | Get cancelled bookings |
| GET | `/reports/revenue` | Get total revenue |
| GET | `/reports/monthly` | Get monthly booking report |



## Project Purpose

This project aims to provide a simple and efficient digital solution for managing marriage halls and their bookings. It reduces manual work, avoids booking conflicts, and makes booking information and reports easier to manage.

 <img width="1895" height="995" alt="Screenshot 2026-12-03 181933" src="https://github.com/user-attachments/assets/90cb00df-06c2-41ef-b8e2-00b0d0cc0be5" />
<img width="1916" height="1011" alt="Screenshot 2026-12-03 181910" src="https://github.com/user-attachments/assets/adaaccb1-f3df-4940-9aaa-295233a504ae" />
<img width="1907" height="1008" alt="Screenshot 2026-12-03 181848" src="https://github.com/user-attachments/assets/8fde57c0-5cc2-4286-9932-f0199916859f" />
<img width="1866" height="1002" alt="Screenshot 2026-12-03 181643" src="https://github.com/user-attachments/assets/43e250d4-c4ae-422a-9dce-081f5b9a4699" />
<img width="1892" height="1002" alt="Screenshot 2026-12-03 181958" src="https://github.com/user-attachments/assets/da9413b9-4e6c-43f2-ac77-68ffa3973c01" />




