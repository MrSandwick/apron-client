import {
  HttpClient,
  HttpErrorResponse,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { GuestDetails, Hold, Slot } from '../../reservations/reservation.models';
import { ReservationService } from '../../reservations/reservation.service';
import { mockReservationsInterceptor } from './mock-reservations.interceptor';

// Tuesday 1 December 2026, 09:00 in Chicago (UTC-6)
const NOW = new Date('2026-12-01T15:00:00Z');
// Saturday
const DAY = '2026-12-05';
const SLOTS_URL = '/api/v1/reservations/slots';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const GUEST: GuestDetails = {
  firstName: 'Dana',
  lastName: 'Kim',
  phone: '(872) 346-1218',
  email: 'dana@example.com',
};

function setup(platform = 'browser') {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([mockReservationsInterceptor])),
      // Anything the mock lets through lands here
      provideHttpClientTesting(),
      { provide: PLATFORM_ID, useValue: platform },
    ],
  });
  return {
    client: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    service: TestBed.inject(ReservationService),
  };
}

// Subscribes, steps past the mock's delay and returns whatever came back
function settle<T>(source: Observable<T>): { value?: T; error?: HttpErrorResponse } {
  const result: { value?: T; error?: HttpErrorResponse } = {};
  source.subscribe({
    next: (value) => (result.value = value),
    error: (error: HttpErrorResponse) => (result.error = error),
  });
  vi.advanceTimersByTime(400);
  return result;
}

function slotsFor(service: ReservationService, date = DAY, partySize = 2): Slot[] {
  return settle(service.slots(date, partySize)).value!.slots;
}

// Holds the first open time on the test day
function holdTable(service: ReservationService, partySize = 2): Hold {
  const slot = slotsFor(service, DAY, partySize).find((s) => s.available)!;
  return settle(service.hold({ date: DAY, time: slot.time, partySize })).value!;
}

describe('mockReservationsInterceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('when it answers', () => {
    // The developer switch sends requests to the real API
    it('passes through when switched off in localStorage', () => {
      localStorage.setItem('apron-mock-reservations', 'off');
      const { service, backend } = setup();
      service.slots(DAY, 2).subscribe();
      backend.expectOne((r) => r.url === SLOTS_URL).flush({});
      backend.verify();
    });

    // Server rendering never uses the mock
    it('passes through on the server', () => {
      const { service, backend } = setup('server');
      service.slots(DAY, 2).subscribe();
      backend.expectOne((r) => r.url === SLOTS_URL).flush({});
      backend.verify();
    });

    // Only reservation URLs under the API base are mocked
    it('leaves other requests alone', () => {
      const { client, backend } = setup();
      client.get('/api/v1/menu').subscribe();
      client.get('/other/reservations/slots').subscribe();
      backend.expectOne('/api/v1/menu').flush({});
      backend.expectOne('/other/reservations/slots').flush({});
      backend.verify();
    });

    // The answer arrives after a short wait
    it('answers after a delay', () => {
      const { service, backend } = setup();
      let answered = false;
      service.slots(DAY, 2).subscribe(() => (answered = true));
      vi.advanceTimersByTime(300);
      expect(answered).toBe(false);
      vi.advanceTimersByTime(100);
      expect(answered).toBe(true);
      backend.verify();
    });

    // Unknown paths under reservations are a 404 problem
    it('answers 404 for an unknown route or a malformed id', () => {
      const { client, service } = setup();
      expect(settle(client.get('/api/v1/reservations/nope/extra')).error?.status).toBe(404);
      expect(settle(service.get('not-a-uuid')).error?.status).toBe(404);
    });
  });

  describe('slots', () => {
    // Half-hourly from opening to an hour before the Friday and Saturday close
    it('lists weekend times up to 9 PM', () => {
      const { service } = setup();
      const times = slotsFor(service, '2026-12-04').map((s) => s.time);
      expect(times.slice(0, 3)).toEqual(['11:00', '11:30', '12:00']);
      expect(times.at(-1)).toBe('21:00');
      expect(times.length).toBe(21);
    });

    // Sunday and weeknights close half an hour earlier
    it('lists Sunday and weekday times up to 8:30 PM', () => {
      const { service } = setup();
      for (const date of ['2026-12-06', '2026-12-07']) {
        const times = slotsFor(service, date).map((s) => s.time);
        expect(times.at(-1)).toBe('20:30');
        expect(times.length).toBe(20);
      }
    });

    // The offset follows Chicago's winter and summer clocks
    it('writes startDate with the Chicago offset', () => {
      const { service } = setup();
      expect(slotsFor(service)[0].startDate).toBe('2026-12-05T11:00:00-06:00');
      vi.setSystemTime(new Date('2027-06-01T12:00:00Z'));
      expect(slotsFor(service, '2027-06-05')[0].startDate).toBe('2027-06-05T11:00:00-05:00');
    });

    // Times already gone today are not listed
    it("omits today's past times", () => {
      const { service } = setup();
      // 15:15 in Chicago
      vi.setSystemTime(new Date('2026-12-01T21:15:00Z'));
      expect(slotsFor(service, '2026-12-01')[0].time).toBe('15:30');
    });

    // Availability repeats exactly, with about a quarter taken
    it('keeps availability stable with roughly one in four taken', () => {
      const { service } = setup();
      const all: Slot[] = [];
      for (let day = 10; day < 30; day++) {
        all.push(...slotsFor(service, `2026-12-${day}`));
      }
      const share = all.filter((s) => !s.available).length / all.length;
      expect(share).toBeGreaterThan(0.15);
      expect(share).toBeLessThan(0.35);
      expect(slotsFor(service, '2026-12-10')).toEqual(all.slice(0, 20));
    });

    // Large parties need the restaurant's approval
    it('marks parties of 9 or more for manual approval', () => {
      const { service } = setup();
      expect(slotsFor(service, DAY, 8).every((s) => !s.manualApproval)).toBe(true);
      expect(slotsFor(service, DAY, 9).every((s) => s.manualApproval)).toBe(true);
    });

    // The booking window runs from today to 90 days out
    it('rejects past dates and dates beyond 90 days', () => {
      const { service } = setup();
      const past = settle(service.slots('2026-11-30', 2)).error!;
      expect(past.status).toBe(422);
      expect(past.error).toEqual({
        type: '/problems/422',
        title: 'Unprocessable request',
        status: 422,
        detail: 'date: The date cannot be in the past.',
        errors: [{ field: 'date', message: 'The date cannot be in the past.' }],
      });
      expect(settle(service.slots('2027-03-01', 2)).value).toBeDefined();
      expect(settle(service.slots('2027-03-02', 2)).error?.error.errors).toEqual([
        { field: 'date', message: 'Bookings open up to 90 days ahead.' },
      ]);
    });

    // Every invalid field is listed together
    it('lists each invalid query field', () => {
      const { service } = setup();
      const error = settle(service.slots('2026-02-30', 21)).error!;
      expect(error.status).toBe(422);
      expect(error.error.errors.map((e: { field: string }) => e.field)).toEqual([
        'date',
        'partySize',
      ]);
    });
  });

  describe('holds', () => {
    // A hold is a 201 that lapses ten minutes after it is made
    it('creates a hold with a 201 and a ten minute expiry', () => {
      const { client, service } = setup();
      const slot = slotsFor(service).find((s) => s.available)!;
      const answeredAt = Date.now() + 350;
      const response = settle(
        client.post<Hold>(
          '/api/v1/reservations/holds',
          { date: DAY, time: slot.time, partySize: 2 },
          { observe: 'response' },
        ),
      ).value as HttpResponse<Hold>;
      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        revision: '1',
        expiresAt: new Date(answeredAt + 600_000).toISOString(),
        startDate: slot.startDate,
        partySize: 2,
      });
    });

    // A taken time is a conflict
    it('answers 409 for a taken slot', () => {
      const { service } = setup();
      let taken: { date: string; time: string } | undefined;
      for (let day = 10; day < 30 && !taken; day++) {
        const date = `2026-12-${day}`;
        const slot = slotsFor(service, date).find((s) => !s.available);
        if (slot) taken = { date, time: slot.time };
      }
      const error = settle(service.hold({ ...taken!, partySize: 2 })).error!;
      expect(error.status).toBe(409);
      expect(error.error.detail).toContain('no longer available');
    });

    // A time that has gone by is a field error
    it('answers 422 for a time already passed', () => {
      const { service } = setup();
      const error = settle(
        service.hold({ date: '2026-12-01', time: '08:00', partySize: 2 }),
      ).error!;
      expect(error.status).toBe(422);
      expect(error.error.errors).toEqual([
        { field: 'time', message: 'That time has already passed.' },
      ]);
    });

    // Badly formed input never creates a hold
    it('answers 422 for invalid fields', () => {
      const { service } = setup();
      const error = settle(service.hold({ date: DAY, time: '7pm', partySize: 0 })).error!;
      expect(error.status).toBe(422);
      expect(error.error.errors.map((e: { field: string }) => e.field)).toEqual([
        'time',
        'partySize',
      ]);
      expect(sessionStorage.getItem('apron-mock-reservations-state')).toBeNull();
    });
  });

  describe('lookup', () => {
    // State lives in sessionStorage, so a fresh app still finds the booking
    it('finds a reservation again after a reload', () => {
      const first = setup();
      const hold = holdTable(first.service);
      settle(first.service.confirm(hold.id, GUEST));

      TestBed.resetTestingModule();
      const { service } = setup();
      expect(settle(service.get(hold.id)).value).toEqual({
        id: hold.id,
        status: 'RESERVED',
        startDate: hold.startDate,
        partySize: 2,
      });
    });

    // Unknown ids and lapsed holds are gone
    it('answers 404 for an unknown id and an expired hold', () => {
      const { service } = setup();
      const unknown = settle(service.get(UNKNOWN_ID)).error!;
      expect(unknown.status).toBe(404);
      expect(unknown.error.detail).toBe('Reservation not found.');

      const hold = holdTable(service);
      expect(settle(service.get(hold.id)).value?.status).toBe('HELD');
      vi.advanceTimersByTime(11 * 60_000);
      expect(settle(service.get(hold.id)).error?.status).toBe(404);
    });
  });

  describe('confirm', () => {
    // Small parties are booked at once and no guest details come back
    it('reserves a held table', () => {
      const { service } = setup();
      const hold = holdTable(service);
      expect(settle(service.confirm(hold.id, GUEST)).value).toEqual({
        id: hold.id,
        status: 'RESERVED',
        startDate: hold.startDate,
        partySize: 2,
      });
    });

    // Nine or more wait for the restaurant
    it('reports REQUESTED for a manually approved party', () => {
      const { service } = setup();
      const hold = holdTable(service, 9);
      expect(settle(service.confirm(hold.id, GUEST)).value?.status).toBe('REQUESTED');
    });

    // Each rejected field gets the API's message, and the hold survives
    it('answers 422 with field errors', () => {
      const { service } = setup();
      const hold = holdTable(service);
      const bad = { firstName: ' ', phone: '12345', email: 'nope' };
      const error = settle(service.confirm(hold.id, bad)).error!;
      expect(error.status).toBe(422);
      expect(error.error.errors).toEqual([
        { field: 'firstName', message: 'This field may not be blank.' },
        { field: 'phone', message: 'Enter a valid US phone number.' },
        { field: 'email', message: 'Enter a valid email address.' },
      ]);
      expect(settle(service.confirm(hold.id, GUEST)).value?.status).toBe('RESERVED');
    });

    // Phone rules match the server's normalize_phone
    it('rejects phones the API would reject', () => {
      const { service } = setup();
      const hold = holdTable(service);
      for (const phone of ['(072) 346-1218', 'call me', '+44 20 7946 0958', '+872 346 1218']) {
        const error = settle(service.confirm(hold.id, { ...GUEST, phone })).error;
        expect(error?.error.errors[0].field).toBe('phone');
      }
    });

    // Common US spellings are all the same number when cancelling
    it('accepts common US phone formats', () => {
      const { service } = setup();
      const hold = holdTable(service);
      settle(service.confirm(hold.id, { ...GUEST, phone: '+1 872 346 1218' }));
      expect(settle(service.cancel(hold.id, '872-346-1218')).value?.status).toBe('CANCELED');
    });

    // Lapsed and unknown holds are both a conflict, as on the server
    it('answers 409 for an expired or unknown hold', () => {
      const { service } = setup();
      const hold = holdTable(service);
      vi.advanceTimersByTime(11 * 60_000);
      for (const id of [hold.id, UNKNOWN_ID]) {
        const error = settle(service.confirm(id, GUEST)).error!;
        expect(error.status).toBe(409);
        expect(error.error.detail).toBe('This hold has expired, please choose a time again');
      }
    });

    // A hold can only be confirmed once
    it('answers 409 for a hold already used', () => {
      const { service } = setup();
      const hold = holdTable(service);
      settle(service.confirm(hold.id, GUEST));
      const error = settle(service.confirm(hold.id, GUEST)).error!;
      expect(error.status).toBe(409);
      expect(error.error.detail).toContain('already used');
    });
  });

  describe('cancel', () => {
    // Holds a table and books it with the test guest
    function book(service: ReservationService): string {
      const hold = holdTable(service);
      settle(service.confirm(hold.id, GUEST));
      return hold.id;
    }

    // The matching phone cancels, and the booking reads as canceled afterwards
    it('cancels with the matching phone', () => {
      const { service } = setup();
      const id = book(service);
      expect(settle(service.cancel(id, '8723461218')).value).toEqual({ id, status: 'CANCELED' });
      expect(settle(service.get(id)).value?.status).toBe('CANCELED');
    });

    // The phone is validated first
    it('answers 422 for a bad phone', () => {
      const { service } = setup();
      const error = settle(service.cancel(book(service), 'abc')).error!;
      expect(error.status).toBe(422);
      expect(error.error.errors[0].field).toBe('phone');
    });

    // A wrong number gets the generic refusal
    it('answers 403 for a phone that does not match', () => {
      const { service } = setup();
      const error = settle(service.cancel(book(service), '(872) 346-9999')).error!;
      expect(error.status).toBe(403);
      expect(error.error.detail).toBe('The reservation could not be cancelled with those details.');
    });

    // A hold has no phone to match
    it('answers 403 for an unconfirmed hold', () => {
      const { service } = setup();
      const hold = holdTable(service);
      expect(settle(service.cancel(hold.id, GUEST.phone)).error?.status).toBe(403);
    });

    // Canceling twice is a conflict
    it('answers 409 when the reservation cannot be cancelled', () => {
      const { service } = setup();
      const id = book(service);
      settle(service.cancel(id, GUEST.phone));
      const error = settle(service.cancel(id, GUEST.phone)).error!;
      expect(error.status).toBe(409);
      expect(error.error.detail).toBe('This reservation cannot be cancelled.');
    });

    // Unknown ids are not found
    it('answers 404 for an unknown reservation', () => {
      const { service } = setup();
      expect(settle(service.cancel(UNKNOWN_ID, GUEST.phone)).error?.status).toBe(404);
    });
  });
});
