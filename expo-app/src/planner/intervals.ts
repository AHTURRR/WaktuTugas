import { TimeInterval, createInterval } from './models';

export function mergeIntervals(
  intervals: readonly TimeInterval[],
): TimeInterval[] {
  const sorted = [...intervals].sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
  const merged: TimeInterval[] = [];
  for (const item of sorted) {
    const last = merged[merged.length - 1];
    if (!last || item.start.getTime() > last.end.getTime()) {
      merged.push(item);
    } else if (item.end.getTime() > last.end.getTime()) {
      merged[merged.length - 1] = createInterval(last.start, item.end);
    }
  }
  return merged;
}

export function subtractIntervals(
  allowed: readonly TimeInterval[],
  busy: readonly TimeInterval[],
): TimeInterval[] {
  const result: TimeInterval[] = [];
  const blocks = mergeIntervals(busy);
  for (const slot of mergeIntervals(allowed)) {
    let cursor = slot.start;
    for (const block of blocks) {
      if (block.end.getTime() <= cursor.getTime()) continue;
      if (block.start.getTime() >= slot.end.getTime()) break;
      if (block.start.getTime() > cursor.getTime()) {
        result.push(createInterval(cursor, block.start));
      }
      if (block.end.getTime() > cursor.getTime()) {
        cursor = block.end;
      }
      if (cursor.getTime() >= slot.end.getTime()) break;
    }
    if (cursor.getTime() < slot.end.getTime()) {
      result.push(createInterval(cursor, slot.end));
    }
  }
  return result;
}
