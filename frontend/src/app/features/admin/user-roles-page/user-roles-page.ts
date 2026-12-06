import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  EMPTY,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  skip,
  startWith,
  switchMap,
} from 'rxjs';

import { NOT_FOUND_STATUS, UNAUTHORIZED_STATUS, isHttpStatus } from '../../../core/api-failure';
import { FailureMessage } from '../../../core/failure-message';
import { UserPage, UserRole, UserRow } from '../../../core/models/user-role.model';
import { AuthService } from '../../../core/services/auth.service';
import { UserRoleService } from '../../../core/services/user-role.service';
import { isolateText } from '../../../core/translations/isolate-text';
import { PageHeader } from '../../../shared/page-header/page-header';
import {
  PendingRoleChange,
  RoleChangeConfirmation,
} from './role-change-confirmation/role-change-confirmation';
import { isFocusLost } from './lost-focus';
import { roleChangeFailureMessageOf, userListFailureMessageOf } from './role-change-errors';
import { ROLE_LABEL_KEYS, needsConfirmation } from './role-labels';
import { UserRoleRow } from './user-role-row/user-role-row';

const PAGE_SIZE = 20;
const SEARCH_DELAY_MILLIS = 300;

interface UserListQuery {
  search: string;
  page: number;
}

interface RoleChangeTarget {
  user: UserRow;
  newRole: UserRole;
}

interface RoleChangedNotice {
  isolatedName: string;
  roleKey: string;
}

@Component({
  selector: 'app-user-roles-page',
  imports: [
    PageHeader,
    ReactiveFormsModule,
    RoleChangeConfirmation,
    RouterLink,
    TranslocoPipe,
    UserRoleRow,
  ],
  templateUrl: './user-roles-page.html',
  styleUrl: './user-roles-page.scss',
})
export class UserRolesPage {
  private readonly userRoleService = inject(UserRoleService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadRequests = new Subject<UserListQuery>();
  private readonly roleChangeTarget = signal<RoleChangeTarget | null>(null);
  private readonly userIdAwaitingFocus = signal<number | null>(null);
  private readonly roleRows = viewChildren(UserRoleRow);
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  private currentSearch = '';

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly users = signal<UserRow[]>([]);
  protected readonly currentPage = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly totalUsers = signal(0);
  protected readonly loadedSearch = signal('');
  protected readonly hasLoaded = signal(false);
  protected readonly isLoading = signal(false);
  protected readonly loadErrorMessage = signal<FailureMessage | null>(null);
  protected readonly changeErrorMessage = signal<FailureMessage | null>(null);
  protected readonly roleChangedNotice = signal<RoleChangedNotice | null>(null);
  protected readonly savingUserId = signal<number | null>(null);

  protected readonly pendingRoleChange = computed<PendingRoleChange | null>(() => {
    const target = this.roleChangeTarget();
    return target
      ? { fullName: target.user.fullName, oldRole: target.user.role, newRole: target.newRole }
      : null;
  });

  protected readonly rowsAreBusy = computed(
    () => this.isLoading() || this.savingUserId() !== null || this.roleChangeTarget() !== null,
  );

  protected readonly isFirstPage = computed(() => this.currentPage() === 0);
  protected readonly isLastPage = computed(() => this.currentPage() + 1 >= this.totalPages());
  protected readonly isolatedLoadedSearch = computed(() => isolateText(this.loadedSearch()));

  constructor() {
    this.loadUsersOnRequest();
    this.searchAfterTyping();
    this.requestLoad(0);
    afterRenderEffect(() => this.returnFocusToRoleSelect());
  }

  protected goToPreviousPage(): void {
    if (this.isFirstPage() || this.isLoading()) {
      return;
    }
    this.clearMessages();
    this.requestLoad(this.currentPage() - 1);
  }

  protected goToNextPage(): void {
    if (this.isLastPage() || this.isLoading()) {
      return;
    }
    this.clearMessages();
    this.requestLoad(this.currentPage() + 1);
  }

  protected retryLoading(): void {
    this.clearMessages();
    this.requestLoad(this.currentPage());
  }

  protected clearSearch(): void {
    this.searchControl.setValue('');
  }

  protected requestRoleChange(user: UserRow, newRole: UserRole): void {
    if (this.rowsAreBusy()) {
      return;
    }
    this.clearMessages();
    this.userIdAwaitingFocus.set(user.id);
    if (needsConfirmation(user.role, newRole)) {
      this.roleChangeTarget.set({ user, newRole });
      return;
    }
    this.saveRoleChange(user, newRole);
  }

  protected confirmRoleChange(): void {
    const target = this.roleChangeTarget();
    this.roleChangeTarget.set(null);
    if (target) {
      this.saveRoleChange(target.user, target.newRole);
    }
  }

  protected cancelRoleChange(): void {
    this.roleChangeTarget.set(null);
  }

  protected signOut(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }

  private loadUsersOnRequest(): void {
    this.loadRequests
      .pipe(
        switchMap((query) => {
          this.isLoading.set(true);
          return this.userRoleService.listUsers(query.search, query.page, PAGE_SIZE).pipe(
            map((userPage) => ({ query, userPage })),
            catchError((error: unknown) => {
              this.showLoadError(error);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ query, userPage }) => this.showLoadedPage(query, userPage));
  }

  private searchAfterTyping(): void {
    this.searchControl.valueChanges
      .pipe(
        map((text) => text.trim()),
        debounceTime(SEARCH_DELAY_MILLIS),
        startWith(''),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((search) => {
        this.currentSearch = search;
        this.clearMessages();
        this.requestLoad(0);
      });
  }

  private requestLoad(page: number): void {
    this.loadRequests.next({ search: this.currentSearch, page });
  }

  private showLoadedPage(query: UserListQuery, userPage: UserPage): void {
    this.users.set(userPage.users);
    this.currentPage.set(userPage.page);
    this.totalPages.set(userPage.totalPages);
    this.totalUsers.set(userPage.totalUsers);
    this.loadedSearch.set(query.search);
    this.hasLoaded.set(true);
    this.isLoading.set(false);
  }

  private showLoadError(error: unknown): void {
    this.isLoading.set(false);
    if (!isHttpStatus(error, UNAUTHORIZED_STATUS)) {
      this.loadErrorMessage.set(userListFailureMessageOf(error));
    }
  }

  private saveRoleChange(user: UserRow, newRole: UserRole): void {
    this.savingUserId.set(user.id);
    this.userRoleService
      .changeRole(user.id, newRole)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updatedUser) => {
          this.savingUserId.set(null);
          this.replaceRow(updatedUser);
          this.roleChangedNotice.set({
            isolatedName: isolateText(updatedUser.fullName),
            roleKey: ROLE_LABEL_KEYS[updatedUser.role],
          });
        },
        error: (error: unknown) => {
          this.savingUserId.set(null);
          this.showRoleChangeError(error);
        },
      });
  }

  private showRoleChangeError(error: unknown): void {
    if (isHttpStatus(error, UNAUTHORIZED_STATUS)) {
      return;
    }
    this.changeErrorMessage.set(roleChangeFailureMessageOf(error));
    if (isHttpStatus(error, NOT_FOUND_STATUS)) {
      this.requestLoad(this.currentPage());
    }
  }

  private returnFocusToRoleSelect(): void {
    const userId = this.userIdAwaitingFocus();
    if (userId === null || this.rowsAreBusy()) {
      return;
    }
    this.userIdAwaitingFocus.set(null);
    if (!isFocusLost()) {
      return;
    }
    const roleRow = this.roleRows().find((row) => row.user().id === userId);
    if (roleRow) {
      roleRow.focusRoleSelect();
    } else {
      this.searchInput().nativeElement.focus();
    }
  }

  private replaceRow(updatedUser: UserRow): void {
    this.users.update((rows) => rows.map((row) => (row.id === updatedUser.id ? updatedUser : row)));
  }

  private clearMessages(): void {
    this.loadErrorMessage.set(null);
    this.changeErrorMessage.set(null);
    this.roleChangedNotice.set(null);
  }
}
