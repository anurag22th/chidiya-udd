// "Keeping your finger on the ground": space on a keyboard, a finger on a
// touch screen. The mouse never counts, so it stays free for clicking buttons.

export function watchHold(onChange: (holding: boolean) => void): () => void {
  let space = false;
  const touches = new Set<number>();
  let holding = false;

  const emit = () => {
    const next = space || touches.size > 0;
    if (next !== holding) onChange((holding = next));
  };
  const releaseAll = () => {
    space = false;
    touches.clear();
    emit();
  };

  const controller = new AbortController();
  const options = { signal: controller.signal, passive: false };
  const on = <K extends keyof DocumentEventMap>(type: K, fn: (e: DocumentEventMap[K]) => void) =>
    document.addEventListener(type, fn, options);

  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    e.preventDefault(); // no scrolling, no "clicking" a focused button
    space = down;
    emit();
  };
  on('keydown', key(true));
  on('keyup', key(false));
  on('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || (e.target as Element).closest('button')) return;
    // Without this, redrawing the element under the finger would swallow the lift.
    document.body.setPointerCapture(e.pointerId);
    touches.add(e.pointerId);
    emit();
  });
  const lift = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    emit();
  };
  on('pointerup', lift);
  on('pointercancel', lift);
  on('contextmenu', (e) => e.preventDefault()); // long-press menu
  // Switching away counts as lifting.
  window.addEventListener('blur', releaseAll, options);
  on('visibilitychange', () => document.hidden && releaseAll());

  return () => controller.abort();
}
