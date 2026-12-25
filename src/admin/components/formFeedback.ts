/** Focuses and reveals the first field marked invalid after React commits errors. */
export function focusFirstInvalidField(form: HTMLFormElement | null): void {
  if (form === null) return;
  window.requestAnimationFrame(() => {
    const target = form.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not([disabled])',
    ) ?? form.querySelector<HTMLElement>(
      'input:not([disabled]), textarea:not([disabled]), select:not([disabled])',
    );
    if (target === null) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
