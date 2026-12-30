
export function detectCluster(clicks, threshold, radius) {
  if (!Number.isInteger(threshold) || threshold < 1 || clicks.length < threshold) {
    return { triggered: false };
  }

  const recent = clicks.slice(-threshold);
  const first = recent[0];
  // Returning to the starting point must not hide an intervening excursion.
  let distance = 0;
  for (const point of recent) {
    distance = Math.max(distance, Math.hypot(first.x - point.x, first.y - point.y));
  }

  return {
    triggered: distance <= radius,
    distance,
    count: recent.length
  };
}

const controls = "button, a, input, select, textarea, [role='button']";

// A click can land on a label, icon or SVG nested inside the control.
function isBlocked(element) {
  return !!element.closest?.(':disabled, [aria-disabled="true" i], .disabled, .is-disabled, [inert]');
}

export function classifyTarget(target) {
  if (!target) {
    return {
      reason: "unknown-target",
      message: "A likely broken interaction was detected."
    };
  }

  if (isBlocked(target)) {
    return {
      reason: "disabled-element",
      message: "This control looks disabled or blocked."
    };
  }

  const interactive = target.closest?.(controls);
  if (!interactive) {
    return {
      reason: "dead-zone",
      message: "Users may be clicking a non-interactive area."
    };
  }

  return {
    reason: "blocked-or-confusing-flow",
    message: "A likely friction point was detected."
  };
}

export function findNearestWorkingElement(target) {
  if (!target?.getBoundingClientRect || typeof document === "undefined") return null;

  const targetRect = target.getBoundingClientRect();
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const el of document.querySelectorAll(controls)) {
    if (el === target || el.contains?.(target) || isBlocked(el)) continue;
    // A child of a display:none container can still have display:block.
    if (el.getClientRects?.().length === 0) continue;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") continue;

    const rect = el.getBoundingClientRect();
    const distance = Math.hypot(rect.left - targetRect.left, rect.top - targetRect.top);

    if (distance < bestDistance) {
      bestDistance = distance;
      best = el;
    }
  }

  return best;
}
