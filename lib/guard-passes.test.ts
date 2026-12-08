import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterValidGuestPasses, formatGuardCountdown, guardApprovalRemaining, isGuardEnteredToday, isGuardQueueVisitor } from './guard-passes';
import type { Visitor } from '../types/visitor';

const start = Date.parse('2026-11-20T10:00:00Z');
const end = start + 3600000;
const guest: Visitor = {
  id: 'visit', name: 'Guest', phone: '', purpose: 'Guest', flat: 'A-101', status: 'approved',
  isPreApproved: true, passStatus: 'ACTIVE', validityStart: new Date(start).toISOString(), validityEnd: new Date(end).toISOString(),
};

test('guest leaves queue at exact expiry even if visit remains confirmed', () => {
  assert.equal(isGuardQueueVisitor(guest, end - 1), true);
  assert.equal(isGuardQueueVisitor(guest, end), false);
  assert.equal(isGuardQueueVisitor(guest, end + 1), false);
  assert.equal(guest.status, 'approved');
});

test('today entered counts actual check-ins and departures on the current IST day only', () => {
  const midnight = Date.parse('2026-12-08T18:30:00Z');
  const now = midnight + 60000;
  const entered: Visitor = { ...guest, status: 'checked-in', checkedInAtIso: new Date(midnight).toISOString() };
  assert.equal(isGuardEnteredToday(entered, now), true);
  assert.equal(isGuardEnteredToday({ ...entered, status: 'checked-out' }, now), true);
  assert.equal(isGuardEnteredToday({ ...entered, checkedInAtIso: new Date(midnight - 1).toISOString() }, now), false);
  assert.equal(isGuardEnteredToday({ ...entered, checkedInAtIso: new Date(now + 1000).toISOString() }, now), false);
  assert.equal(isGuardEnteredToday({ ...entered, checkedInAtIso: undefined, visitDate: new Date(now).toISOString() }, now), false);
  assert.equal(isGuardEnteredToday({ ...entered, checkedInAtIso: 'invalid' }, now), false);
  assert.equal(isGuardEnteredToday({ ...guest, visitDate: new Date(now).toISOString() }, now), false);
  assert.equal(isGuardQueueVisitor(entered, now), false);
});
test('walk-ins are restricted to the current Indian calendar day, including midnight UTC offset', () => {
  const visitor: Visitor = { ...guest, isPreApproved: false, passStatus: undefined, validityStart: undefined, validityEnd: undefined, status: 'requested', visitDate: '2026-12-08T18:29:59Z' };
  assert.equal(isGuardQueueVisitor(visitor, Date.parse('2026-12-08T18:29:59Z')), true);
  assert.equal(isGuardQueueVisitor(visitor, Date.parse('2026-12-08T18:30:00Z')), false);
  assert.equal(isGuardQueueVisitor({ ...visitor, status: 'approved' }, Date.parse('2026-12-08T18:30:00Z')), false);
  assert.equal(isGuardQueueVisitor({ ...visitor, visitDate: '2026-12-08T18:30:00Z' }, Date.parse('2026-12-08T18:29:59Z')), false);
  assert.equal(isGuardQueueVisitor({ ...visitor, visitDate: undefined }, Date.parse('2026-12-08T18:29:59Z')), false);
});
test('countdown uses original request timestamp, reaches zero at ten minutes and never restarts on refresh', () => {
  const visitor: Visitor = { ...guest, status: 'requested', requestedAtIso: new Date(start).toISOString() };
  assert.equal(guardApprovalRemaining(visitor, start), 600);
  assert.equal(formatGuardCountdown(guardApprovalRemaining(visitor, start + 1000)), '09:59');
  assert.equal(guardApprovalRemaining(visitor, start + 599999), 1);
  assert.equal(guardApprovalRemaining(visitor, start + 600000), 0);
  assert.equal(guardApprovalRemaining(visitor, start + 900000), 0);
});

test('future guest enters queue at validity start', () => {
  assert.equal(isGuardQueueVisitor(guest, start - 1), false);
  assert.equal(isGuardQueueVisitor(guest, start), true);
});

test('revoked, expired and invalid pass data never appear as ready for entry', () => {
  for (const patch of [{ passStatus: 'REVOKED' as const }, { passStatus: 'EXPIRED' as const }, { validityEnd: undefined }, { validityStart: 'invalid' }]) {
    assert.equal(isGuardQueueVisitor({ ...guest, ...patch }, start), false);
  }
});

test('ordinary walk-ins retain existing approval workflow', () => {
  const visitor: Visitor = { id: 'walk-in', name: 'Guest', phone: '', purpose: 'Visit', flat: 'A-101', status: 'requested', visitDate: new Date(start).toISOString(), requestedAtIso: new Date(start).toISOString() };
  assert.equal(isGuardQueueVisitor(visitor, end), true);
  assert.equal(isGuardQueueVisitor({ ...visitor, status: 'approved' }, end), true);
  for (const status of ['checked-in', 'checked-out', 'denied'] as const) assert.equal(isGuardQueueVisitor({ ...visitor, status }, end), false);
});

test('scanner list uses same exclusive expiry boundary', () => {
  const pass = {
    id: 'pass', visitId: guest.id, passCode: 'code', guestName: guest.name, phone: '', purpose: 'Guest', flat: 'A-101', resident: 'Host',
    startDate: guest.validityStart!, endDate: guest.validityEnd!, validityDisplay: '', gate: '', status: 'Active' as const,
  };
  assert.equal(filterValidGuestPasses([pass], new Date(end - 1)).length, 1);
  assert.equal(filterValidGuestPasses([pass], new Date(end)).length, 0);
});
