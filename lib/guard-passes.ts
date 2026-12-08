import type { PreApprovedPass, Visitor } from '../types';
import { societyDateKey } from './calendar';

export const GUARD_APPROVAL_WAIT_SECONDS = 600;

export function isTodayInSociety(value: string | undefined, now: number): boolean {
  const date = value ? societyDateKey(value) : null;
  const today = societyDateKey(new Date(now));
  return date !== null && today !== null && date === today;
}

// Actual recorded entry, never a scheduled visit or a mere approval.
// Count completed visits too, even after a guest has checked out.
export function isGuardEnteredToday(visitor: Visitor, now: number): boolean {
  const enteredAt = Date.parse(visitor.checkedInAtIso || '');
  return Number.isFinite(enteredAt) && enteredAt <= now && isTodayInSociety(visitor.checkedInAtIso, now);
}

export function guardApprovalRemaining(visitor: Visitor, now: number): number {
  const requestedAt = Date.parse(visitor.requestedAtIso || visitor.visitDate || '');
  if (!Number.isFinite(requestedAt)) return GUARD_APPROVAL_WAIT_SECONDS;
  return Math.max(0, Math.min(GUARD_APPROVAL_WAIT_SECONDS, Math.ceil((requestedAt + GUARD_APPROVAL_WAIT_SECONDS * 1000 - now) / 1000)));
}

export function formatGuardCountdown(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Keep only active pre-approved guest passes that have not passed their valid date.
 */
export function filterValidGuestPasses(
  passes: PreApprovedPass[],
  now: Date = new Date(),
): PreApprovedPass[] {
  return passes.filter(pass => pass.status === 'Active' && !!pass.visitId &&
    Number.isFinite(Date.parse(pass.startDate)) && Number.isFinite(Date.parse(pass.endDate)) &&
    Date.parse(pass.startDate) <= now.getTime() && now.getTime() < Date.parse(pass.endDate));
}

export function isGuardQueueVisitor(visitor: Visitor, now: number): boolean {
  if (visitor.status !== 'requested' && visitor.status !== 'approved') return false;
  if (!visitor.isPreApproved && !visitor.passStatus && !visitor.validityStart && !visitor.validityEnd) {
    return isTodayInSociety(visitor.visitDate || visitor.requestedAtIso, now);
  }
  const start = Date.parse(visitor.validityStart || '');
  const end = Date.parse(visitor.validityEnd || '');
  return visitor.passStatus === 'ACTIVE' && Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end;
}
