/**
 * Lets one async action run at a time. A call made while an earlier one is still running does
 * nothing and resolves to `undefined`; once the earlier one finishes (or fails), calls work again.
 * It guards a button against a double-click: React shows the busy state only after the next
 * render, and a second click can arrive before that.
 */
export function createSingleFlight() {
  let busy = false;
  return async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (busy) return undefined;
    busy = true;
    try {
      return await action();
    } finally {
      busy = false;
    }
  };
}
