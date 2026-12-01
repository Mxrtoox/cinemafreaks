/**
 * Moves focus to the first field (in the order given by `errors`) that has a problem.
 * Fields are found by their `name`.
 */
export function focusFirstError(form: HTMLFormElement, errors: object): void {
  const name = Object.keys(errors)[0];
  const field = name ? form.elements.namedItem(name) : null;
  if (!(field instanceof HTMLElement)) return;

  if (field.getAttribute("aria-hidden") === "true") {
    // The date picker keeps its value in a hidden input; what the user edits are the day/month/year sections.
    field.closest('[role="group"]')?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus();
  } else {
    field.focus();
  }
}

/** The text for `document.title`. */
export function pageTitle(page?: string): string {
  return page ? `${page} · Cinema Freaks` : "Cinema Freaks · films worth staying up for";
}
