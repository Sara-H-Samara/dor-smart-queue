import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { UserRole, UserRow } from '../../../../core/models/user-role.model';
import { IsolateTextPipe } from '../../../../core/translations/isolate-text.pipe';
import { ROLE_LABEL_KEYS } from '../role-labels';

@Component({
  selector: 'app-user-role-row',
  imports: [IsolateTextPipe, TranslocoPipe],
  templateUrl: './user-role-row.html',
  styleUrl: './user-role-row.scss',
})
export class UserRoleRow {
  readonly user = input.required<UserRow>();
  readonly isBusy = input(false);

  readonly roleChangeRequested = output<UserRole>();

  protected readonly roleLabelKeys = ROLE_LABEL_KEYS;
  protected readonly roles = Object.keys(ROLE_LABEL_KEYS) as UserRole[];

  private readonly roleSelect = viewChild<ElementRef<HTMLSelectElement>>('roleSelect');

  focusRoleSelect(): void {
    this.roleSelect()?.nativeElement.focus();
  }

  protected onRoleSelected(event: Event): void {
    const roleSelect = event.target as HTMLSelectElement;
    const chosenRole = roleSelect.value as UserRole;
    roleSelect.value = this.user().role;
    if (chosenRole !== this.user().role) {
      this.roleChangeRequested.emit(chosenRole);
    }
  }
}
