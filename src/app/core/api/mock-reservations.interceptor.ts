// Mock of the reservations API for development and the static Pages demo, so the booking flow runs
// without the Django server or Wix. It mirrors server/reservations and is on by default there. To
// reach the real API, run localStorage.setItem('apron-mock-reservations', 'off') in the browser
// console; removing that key turns the mock back on
import {
  HttpErrorResponse,
  HttpHeaders,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject, isDevMode } from '@angular/core';
import { Observable, mergeMap, of, throwError, timer } from 'rxjs';
import { RESTAURANT_TIME_ZONE, todayIso } from '../../reservations/reservation.format';
import { Reservation, ReservationStatus, Slot } from '../../reservations/reservation.models';
import { API_BASE_URL } from './api-config';

// localStorage: set to 'off' to reach the real API
const SWITCH_KEY = 'apron-mock-reservations';
// sessionStorage: reservations by id, so a reload finds them again
const STATE_KEY = 'apron-mock-reservations-state';
const DELAY_MS = 350;

const HOLD_MINUTES = 10;
const MAX_PARTY_SIZE = 20;
const MAX_DAYS_AHEAD = 90;
const MAX_NAME_LENGTH = 100;
const MAX_PHONE_LENGTH = 32;
const MAX_EMAIL_LENGTH = 254;
// Parties this size or larger wait for the restaurant's approval
const MANUAL_APPROVAL_FROM = 9;

// Opening hours as shown in pages/home/visit/visit.ts, in minutes after midnight
const OPENS = 11 * 60;
const WEEKNIGHT_CLOSE = 21 * 60 + 30;
const WEEKEND_CLOSE = 22 * 60;
// Closing time by weekday, Sunday first; only Friday and Saturday stay open later
const CLOSES = [
  WEEKNIGHT_CLOSE,
  WEEKNIGHT_CLOSE,
  WEEKNIGHT_CLOSE,
  WEEKNIGHT_CLOSE,
  WEEKNIGHT_CLOSE,
  WEEKEND_CLOSE,
  WEEKEND_CLOSE,
];
const SLOT_MINUTES = 30;
const LAST_SEATING_BEFORE_CLOSE = 60;

// Messages copied from the real API
const NOT_FOUND = 'Reservation not found.';
const NO_RESOURCE = 'The requested resource does not exist.';
const SLOT_TAKEN = 'That time is no longer available or the hold has expired. Please start again.';
const HOLD_EXPIRED = 'This hold has expired, please choose a time again';
const HOLD_USED = 'This hold has expired or was already used. Please start again.';
const CANCEL_DENIED = 'The reservation could not be cancelled with those details.';
const NOT_CANCELLABLE = 'This reservation cannot be cancelled.';

const TITLES: Record<number, string> = {
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  422: 'Unprocessable request',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL =
  /^[\w!#$%&'*+/=?^`{|}~-]+(\.[\w!#$%&'*+/=?^`{|}~-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

interface StoredReservation {
  id: string;
  status: ReservationStatus;
  revision: string;
  startDate: string;
  partySize: number;
  // When an unconfirmed hold lapses
  expiresAt: string;
  // E.164 phone given at confirm, needed to cancel
  phone?: string;
}

interface FieldError {
  field: string;
  message: string;
}

interface Reply {
  status: number;
  body: unknown;
}

// Thrown by a route to answer with a problem+json error
class MockProblem {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly errors?: FieldError[],
  ) {}
}

// Thrown by a field parser with the message for that field
class Invalid {
  constructor(readonly message: string) {}
}

export const mockReservationsInterceptor: HttpInterceptorFn = (req, next) => {
  const prefix = `${inject(API_BASE_URL)}/reservations/`;
  const inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  if (!(isDevMode() || demoBuild()) || !inBrowser || !req.url.startsWith(prefix) || !switchedOn()) {
    return next(req);
  }
  const path = req.url.slice(prefix.length).split('?')[0];
  // Answer after a short wait, so loading states can be seen
  return timer(DELAY_MS).pipe(mergeMap(() => answer(req, path)));
};

// Set to true only by the static GitHub Pages build (angular.json "define"), where no API exists
declare const DEMO_MODE: boolean | undefined;

function demoBuild(): boolean {
  return typeof DEMO_MODE !== 'undefined' && DEMO_MODE;
}

// On unless switched off; unreadable storage leaves requests alone
function switchedOn(): boolean {
  try {
    return localStorage.getItem(SWITCH_KEY) !== 'off';
  } catch {
    return false;
  }
}

function answer(req: HttpRequest<unknown>, path: string): Observable<HttpResponse<unknown>> {
  const url = req.urlWithParams;
  try {
    const { status, body } = route(req, path);
    return of(new HttpResponse({ status, body, url }));
  } catch (err) {
    return throwError(() => (err instanceof MockProblem ? problemResponse(err, url) : err));
  }
}

function problemResponse({ status, detail, errors }: MockProblem, url: string): HttpErrorResponse {
  const title = TITLES[status] ?? 'Error';
  return new HttpErrorResponse({
    status,
    statusText: title,
    url,
    headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
    error: {
      type: `/problems/${status}`,
      title,
      status,
      detail,
      ...(errors ? { errors } : {}),
    },
  });
}

// Picks the handler for the part of the URL after /reservations/
function route(req: HttpRequest<unknown>, path: string): Reply {
  if (req.method === 'GET' && path === 'slots') {
    const query = new URL(req.urlWithParams, 'http://mock.invalid').searchParams;
    return listSlots(Object.fromEntries(query));
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
    string,
    unknown
  >;
  if (req.method === 'POST' && path === 'holds') {
    return createHold(body);
  }
  const [id, action, ...rest] = path.split('/');
  if (UUID.test(id) && rest.length === 0) {
    if (req.method === 'GET' && action === undefined) return getReservation(id);
    if (req.method === 'POST' && action === 'confirm') return confirmHold(id, body);
    if (req.method === 'POST' && action === 'cancel') return cancelReservation(id, body);
  }
  throw new MockProblem(404, NO_RESOURCE);
}

function listSlots(query: Record<string, unknown>): Reply {
  const { date, partySize } = validated(query, { date: parseDate, partySize: parsePartySize });
  return { status: 200, body: { date, partySize, slots: daySlots(date, partySize) } };
}

function createHold(body: Record<string, unknown>): Reply {
  const { date, time, partySize } = validated(body, {
    date: parseDate,
    time: parseTime,
    partySize: parsePartySize,
  });
  const start = localStart(date, time);
  if (!start) {
    throw unprocessable([{ field: 'time', message: 'That time does not exist on this date.' }]);
  }
  if (start.instant <= Date.now()) {
    throw unprocessable([{ field: 'time', message: 'That time has already passed.' }]);
  }
  // A time outside the opening hours is refused the same way as a taken one
  if (!daySlots(date, partySize).some((slot) => slot.time === time && slot.available)) {
    throw new MockProblem(409, SLOT_TAKEN);
  }
  const record: StoredReservation = {
    id: newId(),
    status: 'HELD',
    revision: '1',
    startDate: start.iso,
    partySize,
    expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString(),
  };
  save(record);
  const { id, revision, expiresAt, startDate } = record;
  return { status: 201, body: { id, revision, expiresAt, startDate, partySize } };
}

function getReservation(id: string): Reply {
  const record = find(id);
  if (!record) throw new MockProblem(404, NOT_FOUND);
  return { status: 200, body: summary(record) };
}

function confirmHold(id: string, body: Record<string, unknown>): Reply {
  const { phone } = validated(body, {
    firstName: (raw) => parseText(raw, MAX_NAME_LENGTH),
    lastName: parseLastName,
    phone: parsePhone,
    email: parseEmail,
  });
  const record = find(id);
  // An unknown hold and a lapsed one look the same, and both are a conflict here
  if (!record) throw new MockProblem(409, HOLD_EXPIRED);
  if (record.status !== 'HELD') throw new MockProblem(409, HOLD_USED);
  const confirmed: StoredReservation = {
    ...record,
    status: record.partySize >= MANUAL_APPROVAL_FROM ? 'REQUESTED' : 'RESERVED',
    revision: '2',
    phone,
  };
  save(confirmed);
  return { status: 200, body: summary(confirmed) };
}

function cancelReservation(id: string, body: Record<string, unknown>): Reply {
  const { phone } = validated(body, { phone: parsePhone });
  const record = find(id);
  if (!record) throw new MockProblem(404, NOT_FOUND);
  // A hold has no phone yet, so it is refused like a wrong number
  if (record.phone !== phone) throw new MockProblem(403, CANCEL_DENIED);
  if (record.status !== 'RESERVED' && record.status !== 'REQUESTED') {
    throw new MockProblem(409, NOT_CANCELLABLE);
  }
  save({ ...record, status: 'CANCELED', revision: '3' });
  return { status: 200, body: { id, status: 'CANCELED' } };
}

// The public view of a reservation: no guest details
function summary({ id, status, startDate, partySize }: StoredReservation): Reservation {
  return { id, status, startDate, partySize };
}

function readState(): Record<string, StoredReservation> {
  try {
    return JSON.parse(sessionStorage.getItem(STATE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function save(record: StoredReservation): void {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify({ ...readState(), [record.id]: record }));
  } catch {
    // Storage blocked or full; the booking just will not be remembered
  }
}

// A reservation that still exists; lapsed holds are gone, as Wix drops them
function find(id: string): StoredReservation | undefined {
  const record: StoredReservation | undefined = readState()[id];
  if (record?.status === 'HELD' && Date.parse(record.expiresAt) <= Date.now()) {
    return undefined;
  }
  return record;
}

// Every start from opening to the last seating, leaving out times already past
function daySlots(date: string, partySize: number): Slot[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const last = CLOSES[weekday] - LAST_SEATING_BEFORE_CLOSE;
  const slots: Slot[] = [];
  for (let minutes = OPENS; minutes <= last; minutes += SLOT_MINUTES) {
    const time = `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
    const start = localStart(date, time);
    if (!start || start.instant <= Date.now()) continue;
    slots.push({
      time,
      startDate: start.iso,
      // Roughly one in four is taken, the same one on every visit
      available: hash(`${date}|${time}|${partySize}`) % 4 !== 0,
      manualApproval: partySize >= MANUAL_APPROVAL_FROM,
    });
  }
  return slots;
}

// FNV-1a with a final mix, so similar inputs spread evenly
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Minutes the restaurant's clock is ahead of UTC at an instant (negative in Chicago)
function utcOffset(instant: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RESTAURANT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour') % 24,
    part('minute'),
  );
  return Math.round((wall - instant) / 60_000);
}

// A restaurant-local date and time as an instant and as ISO text with the Chicago offset;
// null for a time skipped by the spring clock change
function localStart(date: string, time: string): { instant: number; iso: string } | null {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const offset = utcOffset(wall - utcOffset(wall) * 60_000);
  const instant = wall - offset * 60_000;
  if (utcOffset(instant) !== offset) return null;
  const size = Math.abs(offset);
  const zone = `${offset < 0 ? '-' : '+'}${twoDigits(Math.floor(size / 60))}:${twoDigits(size % 60)}`;
  return { instant, iso: `${date}T${time}:00${zone}` };
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

// UUID v4 shape; crypto.randomUUID is missing on plain-http origins such as a LAN address
function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

// Parses every field and fails with one 422 listing all the invalid ones
function validated<T>(
  data: Record<string, unknown>,
  parsers: { [K in keyof T]: (raw: unknown) => T[K] },
): T {
  const result = {} as T;
  const errors: FieldError[] = [];
  for (const field of Object.keys(parsers) as (keyof T & string)[]) {
    try {
      result[field] = parsers[field](data[field]);
    } catch (err) {
      if (!(err instanceof Invalid)) throw err;
      errors.push({ field, message: err.message });
    }
  }
  if (errors.length) throw unprocessable(errors);
  return result;
}

// The detail repeats the first field error, as the API's does
function unprocessable(errors: FieldError[]): MockProblem {
  return new MockProblem(422, `${errors[0].field}: ${errors[0].message}`, errors);
}

function requireValue(raw: unknown): void {
  if (raw === undefined) throw new Invalid('This field is required.');
  if (raw === null) throw new Invalid('This field may not be null.');
}

// A trimmed, non-empty string no longer than the limit
function parseText(raw: unknown, maxLength: number): string {
  requireValue(raw);
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    throw new Invalid('Not a valid string.');
  }
  const value = String(raw).trim();
  if (!value) throw new Invalid('This field may not be blank.');
  if (value.length > maxLength) {
    throw new Invalid(`Ensure this field has no more than ${maxLength} characters.`);
  }
  return value;
}

// Optional, and allowed to be blank
function parseLastName(raw: unknown): string {
  if (raw === undefined || (typeof raw === 'string' && !raw.trim())) return '';
  return parseText(raw, MAX_NAME_LENGTH);
}

function parseEmail(raw: unknown): string {
  const value = parseText(raw, MAX_EMAIL_LENGTH);
  if (!EMAIL.test(value)) throw new Invalid('Enter a valid email address.');
  return value;
}

function parsePhone(raw: unknown): string {
  const value = normalizePhone(parseText(raw, MAX_PHONE_LENGTH));
  if (!value) throw new Invalid('Enter a valid US phone number.');
  return value;
}

// US number in any common format to E.164, as normalize_phone does on the server
function normalizePhone(text: string): string | null {
  if (!/^\+?[\d \t\n\r\f\v().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  } else if (text.startsWith('+') && digits.length !== 11) {
    // A plus sign means an explicit country code, and only +1 is supported
    return null;
  }
  // Area code and exchange cannot start with 0 or 1
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits}` : null;
}

// A real calendar date from today (restaurant time) to the end of the booking window
function parseDate(raw: unknown): string {
  requireValue(raw);
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(raw));
  const [year, month, day] = match ? match.slice(1).map(Number) : [0, 0, 0];
  const at = new Date(Date.UTC(year, month - 1, day));
  if (!match || at.getUTCMonth() !== month - 1 || at.getUTCDate() !== day) {
    throw new Invalid('Date has wrong format. Use one of these formats instead: YYYY-MM-DD.');
  }
  const date = at.toISOString().slice(0, 10);
  const today = todayIso();
  if (date < today) throw new Invalid('The date cannot be in the past.');
  const end = new Date(Date.parse(`${today}T00:00:00Z`) + MAX_DAYS_AHEAD * 86_400_000);
  if (date > end.toISOString().slice(0, 10)) {
    throw new Invalid(`Bookings open up to ${MAX_DAYS_AHEAD} days ahead.`);
  }
  return date;
}

function parseTime(raw: unknown): string {
  requireValue(raw);
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(String(raw));
  const [hour, minute] = match ? match.slice(1).map(Number) : [0, 0];
  if (!match || hour > 23 || minute > 59) {
    throw new Invalid('Time has wrong format. Use one of these formats instead: hh:mm.');
  }
  return `${twoDigits(hour)}:${twoDigits(minute)}`;
}

function parsePartySize(raw: unknown): number {
  requireValue(raw);
  if (!/^\s*[+-]?\d+(\.0*)?\s*$/.test(String(raw))) {
    throw new Invalid('A valid integer is required.');
  }
  const size = Number(raw);
  if (size < 1) throw new Invalid('Ensure this value is greater than or equal to 1.');
  if (size > MAX_PARTY_SIZE) {
    throw new Invalid(`Ensure this value is less than or equal to ${MAX_PARTY_SIZE}.`);
  }
  return size;
}
