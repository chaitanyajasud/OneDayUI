const uniqueConstraintNumbers = new Set([2601, 2627]);

export function isUniqueConstraintError(error) {
  const pending = [error];
  const visited = new Set();

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || typeof current !== 'object' || visited.has(current)) continue;
    visited.add(current);

    if ([current.number, current.info?.number].some((number) => uniqueConstraintNumbers.has(Number(number)))) {
      return true;
    }
    if (current.originalError) pending.push(current.originalError);
    if (current.cause) pending.push(current.cause);
    if (Array.isArray(current.precedingErrors)) pending.push(...current.precedingErrors);
  }

  return false;
}
