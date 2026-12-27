/**
 * While a split opens / closes, the panes change size every frame. Terminals must not refit (and resize their PTY)
 * on each frame: that is what makes the animation stutter. XtermView skips refits while this is active and
 * refits once when the last animation ends.
 */
let activeAnimations = 0;

export const SPLIT_ANIMATION_END_EVENT = 'tinsider:split-animation-end';

export function isSplitAnimating(): boolean {
  return activeAnimations > 0;
}

export function beginSplitAnimation(): () => void {
  activeAnimations++;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    activeAnimations = Math.max(0, activeAnimations - 1);
    if (activeAnimations === 0) window.dispatchEvent(new Event(SPLIT_ANIMATION_END_EVENT));
  };
}
