import { PoolClient } from "pg";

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
