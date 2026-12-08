import type { BackendComplaint } from '../../types/complaint';
import type { NotificationItem } from '../api/notifications.api';
import type { BackendVisitorVisit } from '../api/visitors.api';
import { societyDateKey } from '../calendar';

export interface IslandEvent {
  id: string;
  title: string;
  body: string;
  date: string;
  category: string;
  icon: string;
  priority: number;
  critical?: boolean;
  unread: boolean;
  notificationId?: string;
  complaintId?: string;
  visitId?: string;
  pendingApproval?: boolean;
  noticeId?: string;
  reference?: string;
  target: 'request' | 'visitors' | 'notices' | 'notifications';
  expiresAt?: number;
}
export function eligibleEvents(events: IslandEvent[], now = Date.now()): IslandEvent[] {
  const unique = new Map<string, IslandEvent>();
  for (const event of events) {
    if (event.expiresAt !== undefined && (!Number.isFinite(event.expiresAt) || event.expiresAt <= now)) continue;
    const previous = unique.get(event.id);
    if (!previous || event.date > previous.date) unique.set(event.id, event);
  }
  return [...unique.values()].sort((a, b) => a.priority - b.priority || Number(b.unread) - Number(a.unread) || b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
// Keep the full feed intact; this is only the two-item island preview.
// Emergency alerts must remain visible even when newer routine updates arrive.
export function latestIslandEvents(events: IslandEvent[], now = Date.now()): IslandEvent[] {
  const timestamp = (event: IslandEvent) => Date.parse(event.date) || 0;
  const sorted = eligibleEvents(events, now)
    .sort((a, b) => Number(Boolean(b.critical)) - Number(Boolean(a.critical)) || timestamp(b) - timestamp(a) || a.id.localeCompare(b.id));
  const seen = new Set<string>();
  return sorted.filter(item => {
    const key = item.visitId ? `visit:${item.visitId}:${item.title}:${item.body}` : item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 2);
}
export function nextEventId(events: readonly { id: string }[], current: string | null): string | null {
  if (!events.length) return null;
  const index = events.findIndex(event => event.id === current);
  return events[(index + 1) % events.length].id;
}
export function reconcileEventId(events: readonly { id: string }[], current: string | null, previous: readonly { id: string }[] = []): string | null {
  if (events.some(event => event.id === current)) return current;
  const oldIndex = previous.findIndex(event => event.id === current);
  for (let offset = 1; offset <= previous.length; offset++) {
    const candidate = previous[(Math.max(0, oldIndex) + offset) % previous.length];
    if (events.some(event => event.id === candidate.id)) return candidate.id;
  }
  return events[0]?.id ?? null;
}
export function buildIslandEvents(requests: BackendComplaint[], notifications: NotificationItem[], visits: BackendVisitorVisit[], includeReadNotifications = false): IslandEvent[] {
  const active = new Map(requests.filter(request => ['OPEN', 'IN_PROGRESS'].includes(request.status)).map(request => [request.id, request]));
  const today = societyDateKey(new Date());
  const pending = visits.filter(visit => {
    if (visit.visit_status !== 'PENDING') return false;
    // Match the resident visitor card's society-local expiration rule.
    const end = societyDateKey(visit.pass?.validity_end || visit.actual_entry_time || visit.expected_entry_time || visit.createdAt || '');
    return !end || !today || end >= today;
  });
  const pendingIds = new Set(pending.map(visit => visit.id));
  const result: IslandEvent[] = notifications.filter(notification => includeReadNotifications || !notification.is_read).flatMap(notification => {
    const type = notification.type.toUpperCase();
    const complaintId = typeof notification.data?.complaintId === 'string' ? notification.data.complaintId : undefined;
    const noticeId = typeof notification.data?.noticeId === 'string' ? notification.data.noticeId : undefined;
    const visitId = typeof notification.data?.visitId === 'string' ? notification.data.visitId : undefined;
    if (visitId && type.includes('VISITOR') && visits.some(visit => visit.id === visitId && visit.visit_status === 'PENDING') && !pendingIds.has(visitId)) return [];
    if (complaintId && !active.has(complaintId)) return [];
    if (complaintId && typeof notification.data?.status === 'string' && notification.data.status !== active.get(complaintId)?.status) return [];
    const importance = typeof notification.data?.priority === 'string' ? notification.data.priority.toUpperCase() : '';
    const critical = type === 'EMERGENCY' || (type === 'SECURITY' && importance === 'CRITICAL');
    const important = ['HIGH', 'IMPORTANT', 'CRITICAL'].includes(importance) || type === 'IMPORTANT';
    return [{ id: `notification:${notification.id}`, notificationId: notification.id, complaintId,
      title: notification.title, body: notification.body, date: notification.created_at, category: type,
      icon: type === 'EMERGENCY' || type === 'SECURITY' ? 'alert' : type.includes('VISITOR') ? 'visitor' : complaintId || type === 'MAINTENANCE' ? 'maintenance' : type.includes('PARCEL') ? 'parcel' : 'notice',
      priority: critical || (type === 'SECURITY' && important) ? 0 : type.includes('VISITOR') ? 1 : complaintId || type === 'MAINTENANCE' ? 2 : important ? 3 : 4, critical,
      unread: !notification.is_read,
      noticeId, visitId, pendingApproval: Boolean(visitId && pendingIds.has(visitId)),
      reference: complaintId || visitId,
      target: complaintId ? 'request' as const : type.includes('VISITOR') ? 'visitors' as const : noticeId ? 'notices' as const : 'notifications' as const,
      expiresAt: typeof notification.data?.expiresAt === 'string' ? Date.parse(notification.data.expiresAt) : undefined }];
  });
  for (const request of active.values()) {
    if (!result.some(event => event.complaintId === request.id)) {
      const status = request.status === 'OPEN'
        ? 'Request submitted'
        : request.assignedStaff
          ? `Technician: ${request.assignedStaff} · Work in progress`
          : request.assigned_to
            ? 'Technician assigned · Work in progress'
            : 'Work in progress';
      result.push({ id: `request:${request.id}`, complaintId: request.id, reference: request.id, title: request.subject, body: status, date: request.updated_at, category: 'MAINTENANCE', icon: 'maintenance', priority: request.priority === 'HIGH' ? 2 : 4, unread: false, target: 'request' });
    }
  }
  for (const visit of pending) {
    if (result.some(event => event.visitId === visit.id)) continue;
    result.push({ id: `visit:${visit.id}`, visitId: visit.id, pendingApproval: true, reference: visit.id, title: visit.visitor?.name ? `Visitor approval: ${visit.visitor.name}` : 'Visitor approval requested', body: visit.visit_purpose || 'Review pending visitor request', date: visit.updatedAt || visit.createdAt || '', category: 'VISITOR', icon: 'visitor', priority: 1, unread: true, target: 'visitors' });
  }
  return eligibleEvents(result);
}
