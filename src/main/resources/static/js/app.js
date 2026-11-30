/* Marriage Hall Booking System - front-end logic (vanilla JS + Fetch API).
   All data comes from the Spring Boot REST API. Nothing is hardcoded. */
(() => {
    "use strict";

    const API = "/api/v1/hall-bookings";

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

    const VIEWS = {
        dashboard:    { title: "Dashboard",           sub: "Booking totals and the next events on the calendar." },
        bookings:     { title: "All Bookings",        sub: "Search by ID, edit details or cancel a booking." },
        booking:      { title: "New Booking",         sub: "Enter the event details. The system blocks a hall that is already taken on that date." },
        availability: { title: "Availability",        sub: "See whether a hall is free on a given date before you promise it." },
        reports:      { title: "Reports",            sub: "Narrow the bookings by date range, capacity or status." }
    };

    /* ------------------------------------------------------------
       Helpers
       ------------------------------------------------------------ */
    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[ch]));
    }

    function formatDate(iso) {
        if (!iso) return "";
        const [y, m, d] = iso.split("-").map(Number);
        return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    }

    function todayPlusDays(days) {
        const d = new Date();
        d.setDate(d.getDate() + days);
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${d.getFullYear()}-${mm}-${dd}`;
    }

    class ApiError extends Error {
        constructor(status, body) {
            super((body && body.message) || `Request failed (HTTP ${status}).`);
            this.status = status;
            this.fieldErrors = (body && body.errors) || {};
        }
    }

    /** Calls the backend. Returns parsed JSON, or null for HTTP 204 No Content. */
    async function request(path = "", options = {}) {
        const response = await fetch(API + path, {
            headers: { "Accept": "application/json", "Content-Type": "application/json" },
            ...options
        });

        if (response.status === 204) {
            return null;
        }

        const text = await response.text();
        let body = null;
        if (text) {
            try { body = JSON.parse(text); } catch (e) { body = null; }
        }
        if (!response.ok) {
            throw new ApiError(response.status, body);
        }
        return body;
    }

    function errorText(err) {
        if (err instanceof ApiError) return err.message;
        return "Cannot reach the server. Check that the application is running on port 8081.";
    }

    function toast(message, type = "success") {
        const stack = $("#toastStack");
        const el = document.createElement("div");
        el.className = `toast align-items-center text-bg-${type} border-0`;
        el.setAttribute("role", type === "danger" ? "alert" : "status");
        el.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHtml(message)}</div>` +
            `<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
        stack.appendChild(el);
        const instance = new bootstrap.Toast(el, { delay: type === "danger" ? 6000 : 3500 });
        el.addEventListener("hidden.bs.toast", () => el.remove());
        instance.show();
    }

    function statusBadge(status) {
        const s = String(status || "").toUpperCase();
        const cls = s === "CONFIRMED" ? "bg-success"
                  : s === "PENDING"   ? "bg-warning text-dark"
                  : s === "CANCELLED" ? "bg-danger"
                  : "bg-secondary";
        return `<span class="badge ${cls}">${escapeHtml(s)}</span>`;
    }

    /* ------------------------------------------------------------
       Table rendering (used by the dashboard, all bookings and the reports)
       ------------------------------------------------------------ */
    function renderTable(container, bookings, withActions, emptyMessage) {
        if (!bookings || bookings.length === 0) {
            container.innerHTML = `<div class="empty-state">${escapeHtml(emptyMessage || "No bookings found.")}</div>`;
            return;
        }

        const rows = bookings.map(b => {
            const cancelled = String(b.bookingStatus).toUpperCase() === "CANCELLED";
            const actions = withActions ? `
                <td>
                    <div class="row-actions">
                        <button type="button" class="btn btn-sm btn-outline-primary" data-action="edit" data-id="${b.bookingId}">Edit</button>
                        ${cancelled
                            ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-action="delete" data-id="${b.bookingId}">Delete</button>`
                            : `<button type="button" class="btn btn-sm btn-outline-danger" data-action="cancel" data-id="${b.bookingId}">Cancel</button>`}
                    </div>
                </td>` : "";
            return `
                <tr>
                    <td>${b.bookingId}</td>
                    <td>${escapeHtml(b.customerName)}</td>
                    <td>${escapeHtml(b.hallName)}</td>
                    <td>${escapeHtml(formatDate(b.eventDate))}</td>
                    <td class="num">${b.hallCapacity}</td>
                    <td class="num">${escapeHtml(money.format(b.rentAmount))}</td>
                    <td>${statusBadge(b.bookingStatus)}</td>
                    ${actions}
                </tr>`;
        }).join("");

        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-hover align-middle">
                    <thead>
                        <tr>
                            <th>Booking ID</th><th>Customer name</th><th>Hall name</th><th>Event date</th>
                            <th class="num">Hall capacity</th><th class="num">Rent amount</th><th>Booking status</th>
                            ${withActions ? "<th>Actions</th>" : ""}
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }

    /* ------------------------------------------------------------
       Navigation
       ------------------------------------------------------------ */
    function showView(name) {
        Object.keys(VIEWS).forEach(key => {
            $(`#view-${key}`).classList.toggle("d-none", key !== name);
        });
        $$(".rail-link").forEach(btn => btn.classList.toggle("active", btn.dataset.view === name));
        $("#viewTitle").textContent = name === "booking" && $("#bookingId").value ? "Edit Booking" : VIEWS[name].title;
        $("#viewSubtitle").textContent = VIEWS[name].sub;
    }

    /* ------------------------------------------------------------
       Overview: statistics + bookings table
       ------------------------------------------------------------ */
    async function loadSummary() {
        try {
            const s = await request("/reports/summary");
            $("#statTotal").textContent = s.totalBookings;
            $("#statConfirmed").textContent = s.confirmedBookings;
            $("#statPending").textContent = s.pendingBookings;
            $("#statCancelled").textContent = s.cancelledBookings;
            $("#statRevenue").textContent = money.format(s.confirmedRevenue);
        } catch (err) {
            toast(errorText(err), "danger");
        }
    }

    async function loadBookings() {
        const container = $("#bookingsTable");
        try {
            const bookings = await request();
            renderTable(container, bookings, true, "No bookings yet. Add the first one from New Booking.");
            const upcoming = bookings.filter(b => String(b.bookingStatus).toUpperCase() !== "CANCELLED"
                                                  && b.eventDate >= todayPlusDays(0)).slice(0, 5);
            renderTable($("#upcomingTable"), upcoming, false, "No upcoming events.");
        } catch (err) {
            container.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(errorText(err))}</div>`;
        }
    }

    async function refreshAll() {
        await Promise.all([loadBookings(), loadSummary()]);
    }

    $("#idSearchForm").addEventListener("submit", async event => {
        event.preventDefault();
        const id = $("#searchId").value.trim();
        if (!id) return;
        try {
            const booking = await request(`/${encodeURIComponent(id)}`);
            renderTable($("#bookingsTable"), [booking], true);
        } catch (err) {
            if (err instanceof ApiError && err.status === 404) {
                $("#bookingsTable").innerHTML = `<div class="empty-state">No booking found with ID ${escapeHtml(id)}.</div>`;
            } else {
                toast(errorText(err), "danger");
            }
        }
    });

    $("#showAllBtn").addEventListener("click", () => {
        $("#searchId").value = "";
        loadBookings();
    });

    /* Edit / cancel / delete buttons (event delegation) */
    $("#bookingsTable").addEventListener("click", async event => {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;
        const id = btn.dataset.id;

        if (btn.dataset.action === "edit") {
            await startEdit(id);
        } else if (btn.dataset.action === "cancel") {
            if (!confirm(`Cancel booking ${id}? Its status will change to CANCELLED and the date becomes free for others.`)) return;
            try {
                await request(`/${id}`, { method: "DELETE" });
                toast(`Booking ${id} cancelled.`);
                await refreshAll();
            } catch (err) {
                toast(errorText(err), "danger");
            }
        } else if (btn.dataset.action === "delete") {
            if (!confirm(`Delete booking ${id} permanently? This cannot be undone.`)) return;
            try {
                await request(`/${id}?permanent=true`, { method: "DELETE" });
                toast(`Booking ${id} deleted.`);
                await refreshAll();
            } catch (err) {
                toast(errorText(err), "danger");
            }
        }
    });

    /* ------------------------------------------------------------
       Booking form (create + edit)
       ------------------------------------------------------------ */
    const form = $("#bookingForm");
    const FIELDS = ["customerName", "hallName", "eventDate", "hallCapacity", "rentAmount", "bookingStatus"];

    function clearFormErrors() {
        $("#formAlert").classList.add("d-none");
        FIELDS.forEach(name => {
            const input = $(`#${name}`);
            input.classList.remove("is-invalid");
            const fb = $(`[data-error-for="${name}"]`);
            if (fb.dataset.default) fb.textContent = fb.dataset.default;
        });
    }

    function resetForm() {
        form.reset();
        $("#bookingId").value = "";
        $("#bookingStatus").value = "PENDING";
        $("#formTitle").textContent = "New Booking";
        $("#editFlag").classList.add("d-none");
        $("#saveBtn").textContent = "Submit Booking";
        $("#navBooking").textContent = "New Booking";
        clearFormErrors();
    }

    function showFieldError(name, message) {
        const input = $(`#${name}`);
        const fb = $(`[data-error-for="${name}"]`);
        if (!input || !fb) return;
        if (!fb.dataset.default) fb.dataset.default = fb.textContent;
        fb.textContent = message;
        input.classList.add("is-invalid");
    }

    function showFormError(message, fieldErrors) {
        const alert = $("#formAlert");
        alert.textContent = message;
        alert.classList.remove("d-none");
        Object.entries(fieldErrors || {}).forEach(([field, msg]) => showFieldError(field, msg));
    }

    async function startEdit(id) {
        try {
            const b = await request(`/${id}`);
            resetForm();
            $("#bookingId").value = b.bookingId;
            $("#customerName").value = b.customerName;
            $("#hallName").value = b.hallName;
            $("#eventDate").value = b.eventDate;
            $("#hallCapacity").value = b.hallCapacity;
            $("#rentAmount").value = b.rentAmount;
            $("#bookingStatus").value = String(b.bookingStatus).toUpperCase();
            $("#formTitle").textContent = "Edit Booking";
            $("#editFlagId").textContent = `#${b.bookingId}`;
            $("#editFlag").classList.remove("d-none");
            $("#saveBtn").textContent = "Update booking";
            $("#navBooking").textContent = "Edit Booking";
            showView("booking");
            $("#customerName").focus();
        } catch (err) {
            toast(errorText(err), "danger");
        }
    }

    function clientValidate() {
        let ok = true;
        const val = name => $(`#${name}`).value.trim();

        if (!val("customerName")) { showFieldError("customerName", "Customer name cannot be empty."); ok = false; }
        if (!val("hallName")) { showFieldError("hallName", "Hall name cannot be empty."); ok = false; }
        if (!val("eventDate")) {
            showFieldError("eventDate", "Event date is required."); ok = false;
        } else if (val("eventDate") < todayPlusDays(1)) {
            showFieldError("eventDate", "Event date must be in the future."); ok = false;
        }
        if (!val("hallCapacity") || Number(val("hallCapacity")) <= 50) {
            showFieldError("hallCapacity", "Hall capacity must be greater than 50."); ok = false;
        }
        if (!val("rentAmount") || Number(val("rentAmount")) <= 0) {
            showFieldError("rentAmount", "Rent amount must be greater than zero."); ok = false;
        }
        return ok;
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        clearFormErrors();
        if (!clientValidate()) {
            showFormError("Please correct the highlighted fields.");
            return;
        }

        const id = $("#bookingId").value;
        const payload = {
            customerName: $("#customerName").value.trim(),
            hallName: $("#hallName").value.trim(),
            eventDate: $("#eventDate").value,
            hallCapacity: parseInt($("#hallCapacity").value, 10),
            rentAmount: Number($("#rentAmount").value),
            bookingStatus: $("#bookingStatus").value
        };

        const saveBtn = $("#saveBtn");
        saveBtn.disabled = true;
        try {
            if (id) {
                await request(`/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                toast(`Booking ${id} updated.`);
            } else {
                const created = await request("", { method: "POST", body: JSON.stringify(payload) });
                toast(`Booking ${created.bookingId} saved.`);
            }
            resetForm();
            await refreshAll();
            showView("bookings");
        } catch (err) {
            showFormError(errorText(err), err.fieldErrors);
        } finally {
            saveBtn.disabled = false;
        }
    });

    $("#resetBtn").addEventListener("click", resetForm);

    /* ------------------------------------------------------------
       Availability checker
       ------------------------------------------------------------ */
    $("#availabilityForm").addEventListener("submit", async event => {
        event.preventDefault();
        const hall = $("#availHall").value.trim();
        const date = $("#availDate").value;
        const out = $("#availabilityResult");

        if (!hall || !date) {
            out.innerHTML = `<div class="alert alert-warning mb-0">Enter a hall name and pick an event date.</div>`;
            return;
        }

        try {
            const params = new URLSearchParams({ hallName: hall, eventDate: date });
            const result = await request(`/availability?${params.toString()}`);
            const available = result.available === true;
            out.innerHTML = `
                <div class="avail-result ${available ? "ok" : "booked"}">
                    <h3>${available ? "Available" : "Already booked"}</h3>
                    <p class="mb-0">${escapeHtml(result.hallName)} on ${escapeHtml(formatDate(result.eventDate))}: ${escapeHtml(result.message)}</p>
                </div>`;
        } catch (err) {
            out.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(errorText(err))}</div>`;
        }
    });

    /* ------------------------------------------------------------
       Reports and filters
       ------------------------------------------------------------ */
    async function runReport(path, title, emptyMessage) {
        const panel = $("#reportPanel");
        const table = $("#reportTable");
        try {
            const results = await request(path);
            $("#reportTitle").textContent = `${title} (${results.length} found)`;
            renderTable(table, results, false, emptyMessage);
            panel.classList.remove("d-none");
        } catch (err) {
            toast(errorText(err), "danger");
        }
    }

    $("#dateReportForm").addEventListener("submit", event => {
        event.preventDefault();
        const start = $("#dateFrom").value;
        const end = $("#dateTo").value;
        if (!start || !end) { toast("Pick both a From and a To date.", "warning"); return; }
        if (end < start) { toast("The To date cannot be before the From date.", "warning"); return; }
        const params = new URLSearchParams({ start, end });
        runReport(`/reports/dates?${params}`,
                  `Events from ${formatDate(start)} to ${formatDate(end)}`,
                  "No bookings fall in that date range.");
    });

    $("#capacityReportForm").addEventListener("submit", event => {
        event.preventDefault();
        const min = $("#minCapacity").value;
        if (min === "" || Number(min) < 0) { toast("Enter a minimum capacity of zero or more.", "warning"); return; }
        runReport(`/reports/capacity?minCapacity=${encodeURIComponent(min)}`,
                  `Halls seating at least ${min} guests`,
                  "No bookings match that capacity.");
    });

    $("#statusReportForm").addEventListener("submit", event => {
        event.preventDefault();
        const status = $("#statusFilter").value;
        runReport(`/reports/status?status=${encodeURIComponent(status)}`,
                  `${status} bookings`,
                  `No ${status} bookings found.`);
    });

    $("#clearReportBtn").addEventListener("click", () => {
        $("#reportPanel").classList.add("d-none");
        $("#reportTable").innerHTML = "";
    });

    /* ------------------------------------------------------------
       Start-up
       ------------------------------------------------------------ */
    $$(".rail-link").forEach(btn => btn.addEventListener("click", () => {
        showView(btn.dataset.view);
        if (btn.dataset.view === "booking" && !$("#bookingId").value) {
            $("#customerName").focus();
        }
    }));

    $("#eventDate").min = todayPlusDays(1);
    $("#availDate").min = "";   // availability can be checked for any date
    showView("dashboard");
    refreshAll();
})();
