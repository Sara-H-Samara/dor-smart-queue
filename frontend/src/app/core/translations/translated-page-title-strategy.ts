import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { Subject, switchMap } from 'rxjs';

@Injectable()
export class TranslatedPageTitleStrategy extends TitleStrategy {
  private readonly browserTitle = inject(Title);
  private readonly translocoService = inject(TranslocoService);
  private readonly requestedTitleKeys = new Subject<string>();

  constructor() {
    super();
    this.requestedTitleKeys
      .pipe(switchMap((titleKey) => this.translocoService.selectTranslate<string>(titleKey)))
      .subscribe((pageName) => this.browserTitle.setTitle(`Dor - ${pageName}`));
  }

  override updateTitle(routerState: RouterStateSnapshot): void {
    const titleKey = this.buildTitle(routerState);
    if (titleKey !== undefined) {
      this.requestedTitleKeys.next(titleKey);
    }
  }
}
