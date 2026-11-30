import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AsReceivedFromServer,
  withNoShowDeadline,
} from '../../shared/no-show-countdown/no-show-deadline';
import { ActiveTicket, TakenTicket, TicketDistance } from '../models/ticket.model';

@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly ticketsUrl = `${environment.apiUrl}/api/tickets`;

  fetchMyActiveTicket(): Observable<ActiveTicket> {
    return this.http
      .get<AsReceivedFromServer<ActiveTicket>>(`${this.ticketsUrl}/me`)
      .pipe(map((ticket) => withNoShowDeadline(ticket, Date.now())));
  }

  takeTicket(serviceId: number, distance: TicketDistance): Observable<TakenTicket> {
    return this.http.post<TakenTicket>(this.ticketsUrl, { serviceId, distance });
  }

  cancelMyActiveTicket(): Observable<void> {
    return this.http.post<void>(`${this.ticketsUrl}/me/cancel`, null);
  }
}
