import { query } from "../../config/db";
import { CreateEventInput } from "./event.validation";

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
