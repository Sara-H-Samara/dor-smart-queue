import { TicketStatus } from '../../core/models/ticket.model';

export interface NoShowCountdownTiming {
  noShowDeadline: number;
  timeoutSeconds: number;
}

export function noShowCountdownTimingOf(ticket: {
  status: TicketStatus;
  noShowDeadline: number | null;
  noShowTimeoutSeconds: number | null;
}): NoShowCountdownTiming | null {
  if (
    ticket.status !== 'CALLED' ||
    ticket.noShowDeadline === null ||
    ticket.noShowTimeoutSeconds === null
  ) {
    return null;
  }
  return { noShowDeadline: ticket.noShowDeadline, timeoutSeconds: ticket.noShowTimeoutSeconds };
}
