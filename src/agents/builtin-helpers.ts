import { NoOrgError } from '../domain/errors';
import type { AgentDescriptor } from '../domain/types';

export function descriptor(id: string, name: string, capabilities: string[]): AgentDescriptor {
  return { id, name, capabilities, maxConcurrentTasks: 2, contractVersion: 1 };
}

export function words(text: string): string[] {
  // Keep internal apostrophes and hyphens, but exclude surrounding punctuation.
  const token = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
  return text.toLowerCase().normalize('NFC').match(token) ?? [];
}

export function keyTerms(text: string): string[] {
  return rankTerms(words(text));
}

function rankTerms(tokens: string[]): string[] {
  const counts = new Map<string, number>();
  for (const word of tokens) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([word]) => word);
}

export function textAnalysis(text: string) {
  const tokens = words(text);
  const sentenceCount = text
    .split(/[.!?]+/)
    .map(part => part.trim())
    .filter(Boolean).length;
  return {
    wordCount: tokens.length,
    sentenceCount,
    keyTerms: rankTerms(tokens),
    findings: [`Input contains ${tokens.length} words across ${sentenceCount} sentences.`],
  };
}

export function narrative(text: string, operation: string) {
  const normalized = text.trim();
  return { text: `${operation}: ${normalized}`, keyPoints: keyTerms(normalized) };
}

export function recordsFromInput(input: unknown): Array<Record<string, unknown>> {
  if (
    Array.isArray(input) &&
    input.every(row => typeof row === 'object' && row !== null && !Array.isArray(row))
  )
    return input as Array<Record<string, unknown>>;
  if (typeof input === 'object' && input !== null && 'records' in input) {
    const records = (input as { records?: unknown }).records;
    if (
      Array.isArray(records) &&
      records.every(row => typeof row === 'object' && row !== null && !Array.isArray(row))
    )
      return records as Array<Record<string, unknown>>;
  }
  throw new NoOrgError(
    'INVALID_DATA_INPUT',
    'Expected an array of record objects or an object with records'
  );
}

export function dataAnalysis(input: unknown) {
  const records = recordsFromInput(input);
  const numeric = new Map<
    string,
    { count: number; minimum: number; maximum: number; sum: number }
  >();
  for (const row of records) {
    for (const [key, value] of Object.entries(row)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      const column = numeric.get(key);
      if (column === undefined) {
        numeric.set(key, { count: 1, minimum: value, maximum: value, sum: value });
      } else {
        column.count += 1;
        column.minimum = Math.min(column.minimum, value);
        column.maximum = Math.max(column.maximum, value);
        column.sum += value;
      }
    }
  }
  const numericColumns = Object.fromEntries(
    Array.from(
      numeric,
      ([key, { count, minimum, maximum, sum }]) =>
        [key, { count, minimum, maximum, mean: sum / count }] as const
    )
  );
  return {
    rows: records.length,
    numericColumns,
    findings: [`Analysed ${records.length} records and ${numeric.size} numeric columns.`],
    visualizationSuggestions:
      numeric.size > 0
        ? [
            'Use a distribution plot for numeric columns.',
            'Use a comparison plot for related numeric columns.',
          ]
        : ['Use a categorical frequency table for non-numeric fields.'],
  };
}
