export type AsReceivedFromServer<Ticket> = Omit<Ticket, 'noShowDeadline'>;

export function withNoShowDeadline<Ticket extends { millisecondsUntilNoShow: number | null }>(
  ticket: Ticket,
  receivedAt: number,
): Ticket & { noShowDeadline: number | null } {
  const millisecondsUntilNoShow = ticket.millisecondsUntilNoShow;
  return {
    ...ticket,
    noShowDeadline: millisecondsUntilNoShow === null ? null : receivedAt + millisecondsUntilNoShow,
  };
}
