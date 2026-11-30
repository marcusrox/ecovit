// Roof forms own their drafts; navigation asks the mounted editor to resolve them.
let guard: ((continueAction: () => void) => boolean) | null = null;
let replaying = false;
export function registerRoofTransition(handler: typeof guard) {
  guard = handler;
  return () => {
    if (guard === handler) guard = null;
  };
}
export function deferRoofTransition(action: () => void) {
  if (replaying || !guard) return false;
  return guard(() => {
    replaying = true;
    try {
      action();
    } finally {
      replaying = false;
    }
  });
}
