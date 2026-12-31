// "Keeping your finger on the ground": space on a keyboard, a finger on a
// touch screen. The mouse never counts, so it stays free for picking cards.

const DWELL_MS = 500;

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

/**
 * Picking without lifting: slide a finger or move the mouse onto an element with
 * data-pick and rest there. Only movement starts it, so a card appearing under a
 * resting cursor is not picked by accident.
 */
export function watchDwell(onPick: (value: string) => void): () => void {
  let current: HTMLElement | null = null;
  let timer = 0;

  const move = (e: PointerEvent) => {
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pick]') ?? null;
    if (target === current) return;
    clearTimeout(timer);
    current?.classList.remove('dwelling');
    current = target;
    if (!target) return;
    target.classList.add('dwelling');
    timer = window.setTimeout(() => {
      target.classList.remove('dwelling');
      onPick(target.dataset.pick!);
    }, DWELL_MS);
  };
  document.addEventListener('pointermove', move);

  return () => {
    clearTimeout(timer);
    document.removeEventListener('pointermove', move);
  };
}
