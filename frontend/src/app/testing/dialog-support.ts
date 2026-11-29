const FOCUSABLE_CONTROL_SELECTOR = 'button, input, select, textarea, a[href], [tabindex]';

export function installDialogSupportThatFocusesFirstControl(): void {
  installDialogSupport();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute('open', '');
    this.querySelector<HTMLElement>(FOCUSABLE_CONTROL_SELECTOR)?.focus();
  };
}

export function installDialogSupport(): void {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
