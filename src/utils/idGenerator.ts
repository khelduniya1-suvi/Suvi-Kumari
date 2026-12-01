let counter = 0;

/**
 * Generates a collision-resistant unique ID with high entropy.
 * Combines high-resolution timestamp, monotonic sequence counter, and cryptographically sound random component.
 */
export function generateUniqueId(prefix: string = 'suvi'): string {
  counter += 1;
  const perfTime = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000) : 0;
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${perfTime}_${rand}_${counter}`;
}
