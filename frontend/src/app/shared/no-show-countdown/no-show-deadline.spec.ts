import { withNoShowDeadline } from './no-show-deadline';

describe('withNoShowDeadline', () => {
  const receivedAt = new Date('2026-11-30T09:30:00Z').getTime();

  function ticketWithMillisecondsUntilNoShow(millisecondsUntilNoShow: number | null) {
    return { ticketCode: 'R-014', millisecondsUntilNoShow };
  }

  it('counts from the moment the answer was received', () => {
    const ticket = withNoShowDeadline(ticketWithMillisecondsUntilNoShow(90_000), receivedAt);

    expect(ticket.noShowDeadline).toBe(receivedAt + 90_000);
  });

  it('keeps the other fields of the ticket', () => {
    const ticket = withNoShowDeadline(ticketWithMillisecondsUntilNoShow(90_000), receivedAt);

    expect(ticket.ticketCode).toBe('R-014');
    expect(ticket.millisecondsUntilNoShow).toBe(90_000);
  });

  it('gives no deadline when the ticket is not called', () => {
    const ticket = withNoShowDeadline(ticketWithMillisecondsUntilNoShow(null), receivedAt);

    expect(ticket.noShowDeadline).toBeNull();
  });

  it('gives the deadline at the moment of receipt when no time is left', () => {
    const ticket = withNoShowDeadline(ticketWithMillisecondsUntilNoShow(0), receivedAt);

    expect(ticket.noShowDeadline).toBe(receivedAt);
  });
});
