export function isFocusLost(): boolean {
  const focusedElement = document.activeElement;
  return (
    focusedElement === null ||
    focusedElement === document.body ||
    focusedElement.closest('dialog:not([open])') !== null ||
    focusedElement.matches(':disabled')
  );
}
