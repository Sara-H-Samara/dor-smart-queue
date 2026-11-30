import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AsReceivedFromServer,
  withNoShowDeadline,
} from '../../shared/no-show-countdown/no-show-deadline';
import { CalledStudent, WaitingList } from '../models/staff-desk.model';

@Injectable({ providedIn: 'root' })
export class StaffDeskService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api`;

  fetchCurrentStudent(counterId: number): Observable<CalledStudent | null> {
    return this.http
      .get<AsReceivedFromServer<CalledStudent> | null>(
        `${this.apiUrl}/counters/${counterId}/current`,
      )
      .pipe(map((student) => this.withDeadlineFromNow(student)));
  }

  fetchWaitingList(counterId: number): Observable<WaitingList> {
    return this.http.get<WaitingList>(`${this.apiUrl}/counters/${counterId}/waiting`);
  }

  callNextStudent(counterId: number): Observable<CalledStudent | null> {
    return this.http
      .post<AsReceivedFromServer<CalledStudent> | null>(
        `${this.apiUrl}/counters/${counterId}/call-next`,
        null,
      )
      .pipe(map((student) => this.withDeadlineFromNow(student)));
  }

  markTicketDone(ticketId: number): Observable<CalledStudent> {
    return this.http.post<CalledStudent>(`${this.apiUrl}/tickets/${ticketId}/done`, null);
  }

  markTicketNoShow(ticketId: number): Observable<CalledStudent> {
    return this.http.post<CalledStudent>(`${this.apiUrl}/tickets/${ticketId}/no-show`, null);
  }

  private withDeadlineFromNow(
    student: AsReceivedFromServer<CalledStudent> | null,
  ): CalledStudent | null {
    return student === null ? null : withNoShowDeadline(student, Date.now());
  }
}
