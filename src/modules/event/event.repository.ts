import { PoolClient } from "pg";
import { query } from "../../config/db";
import { CreateEventInput, UpdateEventInput } from "./event.validation";

export interface EventRecord {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizer extends EventRecord {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

interface EventJoinRow extends EventRecord {
  organizer_name: string;
  organizer_email: string;
}

const EVENT_COLUMNS = `
  id,
  title,
  description,
  category,
  date,
  location,
  total_seats,
  available_seats,
  price,
  organizer_id,
  created_at,
  updated_at
`;

const escapeLikePattern = (term: string): string => {
  return term.replace(/[\\%_]/g, "\\$&");
};

export const createEvent = async (
  organizerId: number,
  input: CreateEventInput
): Promise<EventRecord> => {
  const result = await query<EventRecord>(
    `INSERT INTO events (
       title,
       description,
       category,
       date,
       location,
       total_seats,
       available_seats,
       price,
       organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [
      input.title,
      input.description,
      input.category,
      new Date(input.date).toISOString(),
      input.location,
      input.total_seats,
      input.price.toFixed(2),
      organizerId,
    ]
  );

  return result.rows[0];
};

export const findAllEvents = async (search?: string): Promise<EventRecord[]> => {
  const normalizedSearch = search?.trim();
  if (normalizedSearch) {
    const pattern = `%${escapeLikePattern(normalizedSearch)}%`;
    const result = await query<EventRecord>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE title ILIKE $1 ESCAPE '\\'
          OR description ILIKE $1 ESCAPE '\\'
       ORDER BY created_at DESC, id DESC`,
      [pattern]
    );
    return result.rows;
  }

  const result = await query<EventRecord>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};

export const findEventByIdWithOrganizer = async (
  id: number
): Promise<EventWithOrganizer | null> => {
  const result = await query<EventJoinRow>(
    `SELECT
       e.id,
       e.title,
       e.description,
       e.category,
       e.date,
       e.location,
       e.total_seats,
       e.available_seats,
       e.price,
       e.organizer_id,
       e.created_at,
       e.updated_at,
       u.name AS organizer_name,
       u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export const findEventByIdForUpdate = async (
  client: PoolClient,
  id: number
): Promise<EventRecord | null> => {
  const result = await client.query<EventRecord>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );
  return result.rows[0] ?? null;
};

export const getConfirmedTicketsCount = async (
  client: PoolClient,
  eventId: number
): Promise<number> => {
  const result = await client.query<{ sold: number }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return result.rows[0].sold;
};

export const updateEventById = async (
  client: PoolClient,
  id: number,
  input: UpdateEventInput,
  availableSeats?: number
): Promise<EventRecord> => {
  const fields: string[] = [];
  const values: unknown[] = [];

  const addField = (column: string, value: unknown) => {
    values.push(value);
    fields.push(`${column} = $${values.length}`);
  };

  if (input.title !== undefined) addField("title", input.title);
  if (input.description !== undefined) addField("description", input.description);
  if (input.category !== undefined) addField("category", input.category);
  if (input.date !== undefined) addField("date", new Date(input.date).toISOString());
  if (input.location !== undefined) addField("location", input.location);
  if (input.total_seats !== undefined) addField("total_seats", input.total_seats);
  if (availableSeats !== undefined) addField("available_seats", availableSeats);
  if (input.price !== undefined) addField("price", input.price.toFixed(2));

  fields.push("updated_at = NOW()");
  values.push(id);

  const result = await client.query<EventRecord>(
    `UPDATE events
     SET ${fields.join(", ")}
     WHERE id = $${values.length}
     RETURNING ${EVENT_COLUMNS}`,
    values
  );

  return result.rows[0];
};

export const hasConfirmedBookings = async (
  client: PoolClient,
  eventId: number
): Promise<boolean> => {
  const result = await client.query(
    `SELECT 1
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'
     LIMIT 1`,
    [eventId]
  );
  return result.rows.length > 0;
};

export const deleteEventById = async (
  client: PoolClient,
  id: number
): Promise<void> => {
  await client.query(`DELETE FROM events WHERE id = $1`, [id]);
};
