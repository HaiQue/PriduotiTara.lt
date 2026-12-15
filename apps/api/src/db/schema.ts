import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  timestamp,
  boolean,
  doublePrecision,
  serial,
  uniqueIndex,
  index,
  jsonb,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['admin', 'business', 'collector']);
export const splitModeEnum = pgEnum('split_mode', ['equal', 'custom']);
export const collectorStatusEnum = pgEnum('collector_status', ['pending', 'active', 'inactive']);
export const pickupStatusEnum = pgEnum('pickup_status', ['pending', 'assigned', 'en_route', 'picked_up', 'delivered', 'cancelled']);
export const pickupWindowEnum = pgEnum('pickup_window', ['asap', 'today_evening', 'scheduled']);
export const payoutKindEnum = pgEnum('payout_kind', ['client', 'collector']);
export const payoutStatusEnum = pgEnum('payout_status', ['pending', 'paid']);
export const leadStatusEnum = pgEnum('lead_status', ['new', 'approved', 'rejected']);
/** Savarankiškai užsiregistravęs verslas laukia administratoriaus patvirtinimo. */
export const businessStatusEnum = pgEnum('business_status', ['pending', 'active']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const businesses = pgTable('businesses', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  type: text('type').notNull().default('Kita'),
  phone: text('phone').notNull().default(''),
  status: businessStatusEnum('status').notNull().default('active'),
  createdAt: createdAt(),
});

/** Verslo padalinys – konkreti paėmimo vieta. */
export const locations = pgTable(
  'locations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    address: text('address').notNull().default(''),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    pickupNote: text('pickup_note').notNull().default(''),
    scheduleNote: text('schedule_note').notNull().default(''),
    splitMode: splitModeEnum('split_mode').notNull().default('equal'),
    createdAt: createdAt(),
  },
  (t) => [index('locations_business_idx').on(t.businessId)],
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: roleEnum('role').notNull(),
    businessId: uuid('business_id').references(() => businesses.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)],
);

export const sessions = pgTable('sessions', {
  /** sha256(token) – pats žetonas saugomas tik slapuke. */
  id: text('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

/** Gavėjai, tarp kurių dalijama kliento dalis (pvz. 4 darbuotojai). */
export const recipients = pgTable(
  'recipients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    role: text('role').notNull().default(''),
    email: text('email'),
    /** Šifruotas (lib/crypto.ts). */
    iban: text('iban'),
    pct: integer('pct').notNull().default(0),
    active: boolean('active').notNull().default(true),
    /** Nuoroda, per kurią darbuotojas pats įveda savo IBAN. */
    inviteToken: text('invite_token'),
    createdAt: createdAt(),
  },
  (t) => [index('recipients_location_idx').on(t.locationId), uniqueIndex('recipients_invite_idx').on(t.inviteToken)],
);

export const collectors = pgTable('collectors', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email'),
  /** Šifruotas (lib/crypto.ts). */
  iban: text('iban'),
  area: text('area').notNull().default(''),
  status: collectorStatusEnum('status').notNull().default('pending'),
  online: boolean('online').notNull().default(false),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

export const pickups = pgTable(
  'pickups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    number: serial('number').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'cascade' }),
    bags: text('bags').notNull(),
    window: pickupWindowEnum('window').notNull().default('asap'),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    note: text('note').notNull().default(''),
    status: pickupStatusEnum('status').notNull().default('pending'),
    collectorId: uuid('collector_id').references(() => collectors.id, { onDelete: 'set null' }),
    units: integer('units'),
    depositCents: integer('deposit_cents'),
    /** Taromato kvito numeris – įrodymas, kiek priduota. */
    receiptNo: text('receipt_no'),
    createdAt: createdAt(),
    assignedAt: timestamp('assigned_at', { withTimezone: true }),
    pickedUpAt: timestamp('picked_up_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (t) => [
    index('pickups_location_idx').on(t.locationId),
    index('pickups_status_idx').on(t.status),
    index('pickups_delivered_idx').on(t.deliveredAt),
  ],
);

/** Klientas patvirtino laikotarpio pasidalijimą. */
export const splitConfirmations = pgTable(
  'split_confirmations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'cascade' }),
    period: text('period').notNull(),
    confirmedBy: uuid('confirmed_by').references(() => users.id, { onDelete: 'set null' }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('split_conf_location_period_idx').on(t.locationId, t.period)],
);

export const payouts = pgTable(
  'payouts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    period: text('period').notNull(),
    kind: payoutKindEnum('kind').notNull(),
    locationId: uuid('location_id').references(() => locations.id, { onDelete: 'set null' }),
    collectorId: uuid('collector_id').references(() => collectors.id, { onDelete: 'set null' }),
    recipientId: uuid('recipient_id').references(() => recipients.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    /** Šifruotas (lib/crypto.ts). */
    iban: text('iban').notNull(),
    pct: doublePrecision('pct'),
    amountCents: integer('amount_cents').notNull(),
    status: payoutStatusEnum('status').notNull().default('pending'),
    createdAt: createdAt(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    paidBy: uuid('paid_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [index('payouts_period_idx').on(t.period)],
);

/** Paraiškos iš viešo puslapio formos. */
export const leads = pgTable('leads', {
  id: uuid('id').primaryKey().defaultRandom(),
  company: text('company').notNull(),
  contact: text('contact').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull(),
  businessType: text('business_type').notNull(),
  volume: text('volume').notNull(),
  address: text('address').notNull().default(''),
  status: leadStatusEnum('status').notNull().default('new'),
  createdAt: createdAt(),
});

/** Svarbių veiksmų žurnalas (pinigai, gavėjai, paskyros) – kas, ką ir kada. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('audit_entity_idx').on(t.entity, t.entityId), index('audit_created_idx').on(t.createdAt)],
);
