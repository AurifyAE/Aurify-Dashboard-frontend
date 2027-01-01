/** Escape a string for safe interpolation into SweetAlert2 `html` content. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Turn a publish API error into a message a merchant can act on. */
export function publishErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (/must be active/i.test(message)) {
    return 'Your merchant account is not active yet, so screens cannot go live. Please contact support to activate your account, then try again.';
  }
  if (/register merchant/i.test(message)) {
    return 'Complete your merchant registration before publishing a screen.';
  }
  return message || 'Failed to publish the screen. Please try again.';
}
