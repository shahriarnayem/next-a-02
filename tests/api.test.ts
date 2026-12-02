import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import app from "../src/app";
import { pool } from "../src/config/db";
import { initSchema } from "../src/db/schema";

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Array<{ field: string; message: string }>;
}

let server: http.Server;
let baseUrl: string;

const createdUserIds: number[] = [];
const createdEventIds: number[] = [];

const request = async <T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<{ status: number; body: ApiResponse<T> }> => {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const body = (await res.json()) as ApiResponse<T>;
  return { status: res.status, body };
};

describe("EventHive API Integration Tests", () => {
  const runTag = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const org1Email = `org1_${runTag}@eventhive.com`;
  const org2Email = `org2_${runTag}@eventhive.com`;
  const att1Email = `att1_${runTag}@eventhive.com`;
  const att2Email = `att2_${runTag}@eventhive.com`;

  let org1Id = 0;
  let org1Token = "";
  let org2Token = "";
  let att1Token = "";
  let att2Token = "";

  let primaryEventId = 0;
  let freeEventId = 0;
  let pastEventId = 0;
  let bookingId = 0;

  before(async () => {
    await initSchema();
    server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://localhost:${port}/api/v1`;
  });

  after(async () => {
    if (createdEventIds.length > 0) {
      await pool.query("DELETE FROM bookings WHERE event_id = ANY($1)", [
        createdEventIds,
      ]);
      await pool.query("DELETE FROM events WHERE id = ANY($1)", [
        createdEventIds,
      ]);
    }
    if (createdUserIds.length > 0) {
      await pool.query("DELETE FROM users WHERE id = ANY($1)", [
        createdUserIds,
      ]);
    }
    server.closeAllConnections();
    server.close();
    await pool.end();
  });

  it("POST /api/v1/auth/signup registers organizer, defaults attendee, validates input, and rejects duplicate emails", async () => {
    const orgRes = await request<{
      id: number;
      name: string;
      email: string;
      role: string;
      password?: string;
    }>("/auth/signup", {
      method: "POST",
      body: {
        name: "Sarah Connor",
        email: org1Email,
        password: "securePassword123",
        role: "organizer",
      },
    });
    assert.equal(orgRes.status, 201);
    assert.equal(orgRes.body.success, true);
    assert.equal(orgRes.body.message, "User registered successfully");
    assert.equal(orgRes.body.data?.role, "organizer");
    assert.equal(orgRes.body.data?.password, undefined);
    org1Id = orgRes.body.data!.id;
    createdUserIds.push(org1Id);

    const org2Res = await request<{ id: number }>("/auth/signup", {
      method: "POST",
      body: {
        name: "Kyle Reese",
        email: org2Email,
        password: "securePassword123",
        role: "organizer",
      },
    });
    assert.equal(org2Res.status, 201);
    createdUserIds.push(org2Res.body.data!.id);

    const att1Res = await request<{ id: number; role: string }>("/auth/signup", {
      method: "POST",
      body: {
        name: "John Doe",
        email: att1Email,
        password: "securePassword123",
      },
    });
    assert.equal(att1Res.status, 201);
    assert.equal(att1Res.body.data?.role, "attendee");
    createdUserIds.push(att1Res.body.data!.id);

    const att2Res = await request<{ id: number }>("/auth/signup", {
      method: "POST",
      body: {
        name: "Jane Doe",
        email: att2Email,
        password: "securePassword123",
        role: "attendee",
      },
    });
    assert.equal(att2Res.status, 201);
    createdUserIds.push(att2Res.body.data!.id);

    const dupRes = await request("/auth/signup", {
      method: "POST",
      body: {
        name: "Duplicate",
        email: org1Email,
        password: "securePassword123",
      },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.success, false);

    const badRoleRes = await request("/auth/signup", {
      method: "POST",
      body: {
        name: "Invalid Role",
        email: `bad_${runTag}@eventhive.com`,
        password: "securePassword123",
        role: "admin",
      },
    });
    assert.equal(badRoleRes.status, 400);
    assert.equal(badRoleRes.body.success, false);
    assert.ok(Array.isArray(badRoleRes.body.errors));
  });

  it("POST /api/v1/auth/login authenticates valid credentials and uses unified 401 message", async () => {
    const org1Login = await request<{
      token: string;
      user: { id: number; name: string; email: string; role: string };
    }>("/auth/login", {
      method: "POST",
      body: { email: org1Email, password: "securePassword123" },
    });
    assert.equal(org1Login.status, 200);
    assert.equal(org1Login.body.message, "Login successful");
    assert.ok(org1Login.body.data?.token);
    assert.deepEqual(Object.keys(org1Login.body.data!.user).sort(), [
      "email",
      "id",
      "name",
      "role",
    ]);
    org1Token = org1Login.body.data!.token;

    const org2Login = await request<{ token: string }>("/auth/login", {
      method: "POST",
      body: { email: org2Email, password: "securePassword123" },
    });
    org2Token = org2Login.body.data!.token;

    const att1Login = await request<{ token: string }>("/auth/login", {
      method: "POST",
      body: { email: att1Email, password: "securePassword123" },
    });
    att1Token = att1Login.body.data!.token;

    const att2Login = await request<{ token: string }>("/auth/login", {
      method: "POST",
      body: { email: att2Email, password: "securePassword123" },
    });
    att2Token = att2Login.body.data!.token;

    const wrongPass = await request("/auth/login", {
      method: "POST",
      body: { email: org1Email, password: "wrongPassword" },
    });
    const wrongEmail = await request("/auth/login", {
      method: "POST",
      body: { email: `missing_${runTag}@eventhive.com`, password: "wrongPassword" },
    });
    assert.equal(wrongPass.status, 401);
    assert.equal(wrongEmail.status, 401);
    assert.equal(wrongPass.body.message, wrongEmail.body.message);
  });

  it("POST /api/v1/events enforces auth, role, both header formats, and initializes seats", async () => {
    const unauth = await request("/events", {
      method: "POST",
      body: {},
    });
    assert.equal(unauth.status, 401);

    const badToken = await request("/events", {
      method: "POST",
      headers: { Authorization: "Bearer invalid.jwt.token" },
      body: {},
    });
    assert.equal(badToken.status, 401);

    const attendeeCreate = await request("/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: {
        title: "Forbidden Event",
        description: "Desc",
        category: "tech",
        date: "2027-12-10T10:00:00.000Z",
        location: "Dhaka",
        total_seats: 10,
        price: 100,
      },
    });
    assert.equal(attendeeCreate.status, 403);

    const invalidPayload = await request("/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: {
        title: "Invalid",
        description: "Desc",
        category: "tech",
        date: "not-a-date",
        location: "Dhaka",
        total_seats: 0,
        price: -10,
      },
    });
    assert.equal(invalidPayload.status, 400);

    const created = await request<{
      id: number;
      available_seats: number;
      total_seats: number;
      price: string;
      organizer_id: number;
    }>("/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: {
        title: `TypeScript Advanced Architecture ${runTag}`,
        description: "Deep dive into modular patterns.",
        category: "tech",
        date: "2027-12-10T10:00:00.000Z",
        location: "Dhaka Tech Hub",
        total_seats: 10,
        price: 1500,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.message, "Event created successfully");
    assert.equal(created.body.data?.available_seats, 10);
    assert.equal(created.body.data?.price, "1500.00");
    assert.equal(created.body.data?.organizer_id, org1Id);
    primaryEventId = created.body.data!.id;
    createdEventIds.push(primaryEventId);

    const rawHeaderCreate = await request<{ id: number; price: string }>(
      "/events",
      {
        method: "POST",
        headers: { Authorization: org1Token },
        body: {
          title: `Community Meetup ${runTag}`,
          description: "Free community session",
          category: "community",
          date: "2027-12-15T10:00:00.000Z",
          location: "Online",
          total_seats: 5,
          price: 0,
        },
      }
    );
    assert.equal(rawHeaderCreate.status, 201);
    assert.equal(rawHeaderCreate.body.data?.price, "0.00");
    freeEventId = rawHeaderCreate.body.data!.id;
    createdEventIds.push(freeEventId);

    const pastCreate = await request<{ id: number }>("/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: {
        title: `Past Workshop ${runTag}`,
        description: "Already finished",
        category: "workshop",
        date: "2024-01-10T10:00:00.000Z",
        location: "Dhaka",
        total_seats: 10,
        price: 200,
      },
    });
    assert.equal(pastCreate.status, 201);
    pastEventId = pastCreate.body.data!.id;
    createdEventIds.push(pastEventId);
  });

  it("GET /api/v1/events and GET /api/v1/events/:id return events, support search, and include organizer", async () => {
    const allRes = await request<Array<{ id: number }>>("/events");
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.message, "Events retrieved successfully");
    assert.ok(allRes.body.data!.some((e) => e.id === primaryEventId));

    const searchRes = await request<Array<{ id: number }>>(
      `/events?search=${encodeURIComponent(`advanced architecture ${runTag}`)}`
    );
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data?.length, 1);
    assert.equal(searchRes.body.data?.[0].id, primaryEventId);

    const emptySearch = await request<unknown[]>(
      `/events?search=definitely_missing_${runTag}`
    );
    assert.equal(emptySearch.status, 200);
    assert.deepEqual(emptySearch.body.data, []);

    const singleRes = await request<{
      id: number;
      organizer: { id: number; name: string; email: string };
    }>(`/events/${primaryEventId}`);
    assert.equal(singleRes.status, 200);
    assert.equal(singleRes.body.message, "Event retrieved successfully");
    assert.deepEqual(singleRes.body.data?.organizer, {
      id: org1Id,
      name: "Sarah Connor",
      email: org1Email,
    });

    const invalidId = await request("/events/abc");
    assert.equal(invalidId.status, 400);

    const missingId = await request("/events/99999999");
    assert.equal(missingId.status, 404);
  });

  it("POST /api/v1/bookings validates rules, prevents overselling, and supports organizer booking another event", async () => {
    const ownBook = await request("/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: { event_id: primaryEventId, tickets_booked: 1 },
    });
    assert.equal(ownBook.status, 403);

    const pastBook = await request("/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: { event_id: pastEventId, tickets_booked: 1 },
    });
    assert.equal(pastBook.status, 400);

    const missingBook = await request("/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: { event_id: 99999999, tickets_booked: 1 },
    });
    assert.equal(missingBook.status, 404);

    const bookRes = await request<{
      id: number;
      total_price: string;
      status: string;
      tickets_booked: number;
    }>("/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: { event_id: primaryEventId, tickets_booked: 2 },
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.body.message, "Tickets booked successfully");
    assert.equal(bookRes.body.data?.total_price, "3000.00");
    assert.equal(bookRes.body.data?.status, "confirmed");
    bookingId = bookRes.body.data!.id;

    const org2Book = await request("/bookings", {
      method: "POST",
      headers: { Authorization: `Bearer ${org2Token}` },
      body: { event_id: primaryEventId, tickets_booked: 1 },
    });
    assert.equal(org2Book.status, 201);

    const [concA, concB] = await Promise.all([
      request("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${att1Token}` },
        body: { event_id: freeEventId, tickets_booked: 4 },
      }),
      request("/bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${att2Token}` },
        body: { event_id: freeEventId, tickets_booked: 4 },
      }),
    ]);
    const statuses = [concA.status, concB.status].sort();
    assert.deepEqual(statuses, [201, 400]);

    const evAfterConc = await request<{ available_seats: number }>(
      `/events/${freeEventId}`
    );
    assert.equal(evAfterConc.body.data?.available_seats, 1);
  });

  it("PATCH /api/v1/events/:id checks 404 before 403, updates fields dynamically, and recalculates available_seats", async () => {
    const notFoundAttendee = await request("/events/99999999", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: { title: "Missing" },
    });
    assert.equal(notFoundAttendee.status, 404);

    const otherOrg = await request(`/events/${primaryEventId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${org2Token}` },
      body: { title: "Unauthorized Edit" },
    });
    assert.equal(otherOrg.status, 403);

    const attendeeEdit = await request(`/events/${primaryEventId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att1Token}` },
      body: { title: "Attendee Edit" },
    });
    assert.equal(attendeeEdit.status, 403);

    const emptyBody = await request(`/events/${primaryEventId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: {},
    });
    assert.equal(emptyBody.status, 400);

    const belowSold = await request(`/events/${primaryEventId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: { total_seats: 2 },
    });
    assert.equal(belowSold.status, 400);

    const validPatch = await request<{
      title: string;
      total_seats: number;
      available_seats: number;
    }>(`/events/${primaryEventId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${org1Token}` },
      body: {
        title: `TypeScript Masterclass ${runTag}`,
        total_seats: 20,
      },
    });
    assert.equal(validPatch.status, 200);
    assert.equal(validPatch.body.message, "Event updated successfully");
    assert.equal(validPatch.body.data?.total_seats, 20);
    assert.equal(validPatch.body.data?.available_seats, 17);
  });

  it("GET /api/v1/bookings and PATCH /api/v1/bookings/:id/cancel enforce rules and restore seats", async () => {
    const historyRes = await request<
      Array<{
        id: number;
        event: { id: number; title: string; date: string; location: string };
        tickets_booked: number;
        total_price: string;
        status: string;
      }>
    >("/bookings", {
      headers: { Authorization: `Bearer ${att1Token}` },
    });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.message, "Bookings retrieved successfully");
    const matching = historyRes.body.data!.find((b) => b.id === bookingId);
    assert.ok(matching);
    assert.equal(matching.event.id, primaryEventId);
    assert.equal(matching.total_price, "3000.00");

    const otherCancel = await request(`/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att2Token}` },
    });
    assert.equal(otherCancel.status, 403);

    const missingCancel = await request("/bookings/99999999/cancel", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att1Token}` },
    });
    assert.equal(missingCancel.status, 404);

    const cancelOk = await request<{ status: string }>(
      `/bookings/${bookingId}/cancel`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${att1Token}` },
      }
    );
    assert.equal(cancelOk.status, 200);
    assert.equal(cancelOk.body.message, "Booking cancelled successfully");
    assert.equal(cancelOk.body.data?.status, "cancelled");

    const dupCancel = await request(`/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att1Token}` },
    });
    assert.equal(dupCancel.status, 409);

    const eventAfterCancel = await request<{ available_seats: number }>(
      `/events/${primaryEventId}`
    );
    assert.equal(eventAfterCancel.body.data?.available_seats, 19);

    const [pastBookingRow] = (
      await pool.query<{ id: number }>(
        `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
         VALUES ($1, (SELECT id FROM users WHERE email = $2), 1, 200.00, 'confirmed')
         RETURNING id`,
        [pastEventId, att1Email]
      )
    ).rows;
    const cancelPast = await request(`/bookings/${pastBookingRow.id}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${att1Token}` },
    });
    assert.equal(cancelPast.status, 400);
  });

  it("DELETE /api/v1/events/:id blocks active bookings and cascades cancelled bookings", async () => {
    const deleteBlocked = await request(`/events/${primaryEventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${org1Token}` },
    });
    assert.equal(deleteBlocked.status, 400);

    const org2Bookings = await request<
      Array<{ id: number; event: { id: number } }>
    >("/bookings", {
      headers: { Authorization: `Bearer ${org2Token}` },
    });
    const org2Booking = org2Bookings.body.data!.find(
      (b) => b.event.id === primaryEventId
    );
    assert.ok(org2Booking);
    const org2Cancel = await request(`/bookings/${org2Booking.id}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${org2Token}` },
    });
    assert.equal(org2Cancel.status, 200);

    const deleteOk = await request(`/events/${primaryEventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${org1Token}` },
    });
    assert.equal(deleteOk.status, 200);
    assert.equal(deleteOk.body.message, "Event deleted successfully");
    assert.equal(deleteOk.body.data, null);

    const afterDelete = await request(`/events/${primaryEventId}`);
    assert.equal(afterDelete.status, 404);
  });
});
