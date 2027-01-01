import Swal from 'sweetalert2';

/** Asks before a theme switch wipes custom colours, widget order and undo history. */
export async function confirmThemeSwitch(
  themeLabel: string,
  isSameTheme = false
): Promise<boolean> {
  const result = await Swal.fire({
    title: isSameTheme ? `Reset ${themeLabel} to defaults?` : `Switch to ${themeLabel}?`,
    text: isSameTheme
      ? 'This resets your colours and widget order to the theme defaults, and clears undo history.'
      : 'Switching theme resets your colours and widget order to the theme defaults, and clears undo history.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#2563eb',
    cancelButtonColor: '#64748b',
    confirmButtonText: isSameTheme ? 'Reset colours' : 'Switch theme',
    cancelButtonText: 'Keep current',
  });
  return Boolean(result.isConfirmed);
}

/** Asks before leaving the builder with unsaved changes. */
export async function confirmDiscardChanges(): Promise<boolean> {
  const result = await Swal.fire({
    title: 'Discard unsaved changes?',
    text: 'You have changes that have not been saved. If you leave now they will be lost.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#64748b',
    confirmButtonText: 'Discard changes',
    cancelButtonText: 'Keep editing',
  });
  return Boolean(result.isConfirmed);
}

/** Offers a local copy that is newer than the saved layout. Resolves true to restore. */
export async function confirmRestoreDraft(savedAt: number): Promise<boolean> {
  const when = new Date(savedAt).toLocaleString();
  const result = await Swal.fire({
    title: 'Restore unsaved changes?',
    text: `This screen has unsaved changes from ${when} that are newer than the saved version.`,
    icon: 'question',
    showDenyButton: true,
    confirmButtonColor: '#2563eb',
    denyButtonColor: '#64748b',
    confirmButtonText: 'Restore',
    denyButtonText: 'Discard',
    allowOutsideClick: false,
    allowEscapeKey: false,
  });
  return Boolean(result.isConfirmed);
}
