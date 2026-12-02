import { PoolClient } from "pg";
import { query } from "../../config/db";

export type BookingStatus = "confirmed" | "cancelled";

export interface BookingRecord {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

export interface UserBookingView {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
}

interface BookingEventJoinRow {
  id: number;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
}

const BOOKING_COLUMNS = `
  id,
  event_id,
  attendee_id,
  tickets_booked,
  total_price,
  status,
  created_at,
  updated_at
`;

interface CreateBookingParams {
  eventId: number;
  attendeeId: number;
  ticketsBooked: number;
  totalPrice: string;
}

export const adjustEventSeats = async (
  client: PoolClient,
  eventId: number,
  seatDelta: number
): Promise<void> => {
  await client.query(
    `UPDATE events
     SET available_seats = available_seats + $1,
         updated_at = NOW()
     WHERE id = $2`,
    [seatDelta, eventId]
  );
};

export const createBooking = async (
  client: PoolClient,
  params: CreateBookingParams
): Promise<BookingRecord> => {
  const result = await client.query<BookingRecord>(
    `INSERT INTO bookings (
       event_id,
       attendee_id,
       tickets_booked,
       total_price,
       status
     )
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING ${BOOKING_COLUMNS}`,
    [params.eventId, params.attendeeId, params.ticketsBooked, params.totalPrice]
  );

  return result.rows[0];
};

export const findBookingsByAttendeeId = async (
  attendeeId: number
): Promise<UserBookingView[]> => {
  const result = await query<BookingEventJoinRow>(
    `SELECT
       b.id,
       e.id AS event_id,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

export const findBookingByIdForUpdate = async (
  client: PoolClient,
  id: number
): Promise<BookingRecord | null> => {
  const result = await client.query<BookingRecord>(
    `SELECT ${BOOKING_COLUMNS}
     FROM bookings
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );
  return result.rows[0] ?? null;
};

export const markBookingCancelled = async (
  client: PoolClient,
  id: number
): Promise<BookingRecord> => {
  const result = await client.query<BookingRecord>(
    `UPDATE bookings
     SET status = 'cancelled',
         updated_at = NOW()
     WHERE id = $1
     RETURNING ${BOOKING_COLUMNS}`,
    [id]
  );
  return result.rows[0];
};
