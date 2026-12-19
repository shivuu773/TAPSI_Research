import { COLORS } from '../config';
import type { Label } from '../types';

export function labelFor(score: number, threshold: number): Label {
  return score > threshold ? 'Unsafe' : 'Safe';
}

export function colorFor(label: Label): string {
  return label === 'Unsafe' ? COLORS.unsafe : COLORS.safe;
}