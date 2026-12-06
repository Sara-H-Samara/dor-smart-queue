import { Component, ElementRef, computed, effect, input, output, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { UserRole } from '../../../../core/models/user-role.model';
import { isolateText } from '../../../../core/translations/isolate-text';
import { ROLE_LABEL_KEYS } from '../role-labels';

export interface PendingRoleChange {
  fullName: string;
  oldRole: UserRole;
  newRole: UserRole;
}

@Component({
  selector: 'app-role-change-confirmation',
  imports: [TranslocoPipe],
  templateUrl: './role-change-confirmation.html',
  styleUrl: './role-change-confirmation.scss',
})
export class RoleChangeConfirmation {
  readonly pendingChange = input<PendingRoleChange | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly confirmationElement =
    viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>('cancelButton');
  private confirmPressed = false;

  protected readonly makesAdmin = computed(() => this.pendingChange()?.newRole === 'ADMIN');

  protected readonly keyPrefix = computed(() =>
    this.makesAdmin() ? 'admin.roleChange.makeAdmin' : 'admin.roleChange.removeAdmin',
  );

  protected readonly newRoleKey = computed(() => {
    const newRole = this.pendingChange()?.newRole;
    return newRole ? ROLE_LABEL_KEYS[newRole] : ROLE_LABEL_KEYS.STUDENT;
  });

  protected readonly isolatedName = computed(() =>
    isolateText(this.pendingChange()?.fullName ?? ''),
  );

  constructor() {
    effect(() => {
      const confirmation = this.confirmationElement().nativeElement;
      const hasPendingChange = this.pendingChange() !== null;
      if (hasPendingChange && !confirmation.open) {
        confirmation.showModal();
        this.cancelButton().nativeElement.focus();
      }
    });
  }

  protected confirm(): void {
    this.confirmPressed = true;
    this.confirmationElement().nativeElement.close();
  }

  protected cancel(): void {
    this.confirmationElement().nativeElement.close();
  }

  protected onEscapePressed(event: Event): void {
    event.preventDefault();
    this.cancel();
  }

  protected onConfirmationClicked(event: MouseEvent): void {
    const confirmation = this.confirmationElement().nativeElement;
    if (event.target !== confirmation) {
      return;
    }
    const box = confirmation.getBoundingClientRect();
    const clickedOutside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (clickedOutside) {
      this.cancel();
    }
  }

  protected onConfirmationClosed(): void {
    const wasConfirmed = this.confirmPressed;
    this.confirmPressed = false;
    if (wasConfirmed) {
      this.confirmed.emit();
    } else {
      this.cancelled.emit();
    }
  }
}
