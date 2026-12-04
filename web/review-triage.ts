import {
  findingSeverities,
  verdictInBrief,
  type FindingDecision,
  type FindingSeverity,
  type ReviewFinding,
  type ReviewFlowStep,
} from "../shared/review.ts";

export type VerdictTone = "approve" | "request-changes" | "neutral";

/** Maps a review's verdict heading to a semantic colour tone without changing its wording. */
export function verdictTone(verdict: string): VerdictTone {
  const brief = verdictInBrief(verdict).toLowerCase();
  if (brief.startsWith("request changes")) return "request-changes";
  if (brief.startsWith("approve")) return "approve";
  return "neutral";
}

/** Shows the total when all items are kept, or "kept/total" once any item is dropped so 0 kept never looks like 0 found. */
export function tabCountLabel(kept: number, total: number): string {
  return kept < total ? `${kept}/${total}` : String(total);
}

export type FindingsFilter = "all" | "kept" | "dropped" | FindingSeverity;

export function matchesFindingsFilter(finding: ReviewFinding, filter: FindingsFilter): boolean {
  if (filter === "all") return true;
  if (filter === "kept") return finding.decision === "keep";
  if (filter === "dropped") return finding.decision === "drop";
  return finding.severity === filter;
}

export interface FindingsFilterCounts {
  all: number;
  kept: number;
  dropped: number;
  bySeverity: Record<FindingSeverity, number>;
}

export function findingsFilterCounts(findings: ReviewFinding[]): FindingsFilterCounts {
  const bySeverity: Record<FindingSeverity, number> = { blocker: 0, issue: 0, question: 0, nit: 0 };
  let kept = 0;
  let dropped = 0;
  for (const finding of findings) {
    bySeverity[finding.severity] += 1;
    if (finding.decision === "keep") kept += 1;
    else dropped += 1;
  }
  return { all: findings.length, kept, dropped, bySeverity };
}

export type BulkTriageAction = "keep-all" | "drop-nits";

/** Minimal unposted finding updates needed for a bulk triage action. */
export function findingsToBulkUpdate(
  findings: ReviewFinding[],
  action: BulkTriageAction,
): { id: string; decision: FindingDecision }[] {
  if (action === "keep-all") {
    return findings
      .filter((finding) => !finding.postedAs && finding.decision === "drop")
      .map((finding) => ({ id: finding.id, decision: "keep" }));
  }
  return findings
    .filter((finding) => !finding.postedAs && finding.severity === "nit" && finding.decision === "keep")
    .map((finding) => ({ id: finding.id, decision: "drop" }));
}

const severityRank: Record<FindingSeverity, number> = Object.fromEntries(
  findingSeverities.map((severity, index) => [severity, index]),
) as Record<FindingSeverity, number>;

/** Findings in the same file whose lines overlap a flow step's anchor or shown excerpt, most severe first. */
export function findingsForStep(step: ReviewFlowStep, findings: ReviewFinding[]): ReviewFinding[] {
  const excerptEnd =
    step.excerpt.startLine + Math.max(0, step.excerpt.lines.length - 1) + (step.excerpt.elision?.lineCount ?? 0);
  const start = Math.min(step.at.line, step.excerpt.startLine);
  const end = Math.max(step.at.endLine, excerptEnd);
  return findings
    .filter((finding) => finding.at.path === step.at.path && finding.at.endLine >= start && finding.at.line <= end)
    .sort((left, right) => severityRank[left.severity] - severityRank[right.severity]);
}

export function highestSeverity(findings: ReviewFinding[]): FindingSeverity | null {
  let best: FindingSeverity | null = null;
  for (const finding of findings) {
    if (best === null || severityRank[finding.severity] < severityRank[best]) best = finding.severity;
  }
  return best;
}
