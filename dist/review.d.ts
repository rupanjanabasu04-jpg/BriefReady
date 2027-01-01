export interface Finding {
  status: "Confirmed" | "Unclear" | "Missing" | "Excluded";
  key: string;
  quote: string;
  message: string;
  start?: number;
  end?: number;
  target?: string;
  suggested?: boolean;
  resolved?: string;
  corroborated?: boolean;
  duplicate?: boolean;
  reply?: boolean;
}
export function analyze(text: string): Finding[];
export function outputs(rows: Finding[]): string[];
export function replyChanges(rows: Finding[], text: string): Finding[];
export function mergeDraftEdits(
  edits: Record<number, string>,
  before: Finding[],
  after: Finding[],
): Record<number, string>;

export function dateValues(text: string): string[];

export function requestError(text: string, rows: Finding[]): string;
export function namedTasks(text: string): string[];
export function scopeIncludes(exclusion: string, task: string): boolean;
