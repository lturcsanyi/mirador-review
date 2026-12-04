import { describe, expect, test } from "bun:test";
import type { ReviewFinding, ReviewFlowStep } from "../shared/review.ts";
import {
  findingsFilterCounts,
  findingsForStep,
  findingsToBulkUpdate,
  highestSeverity,
  matchesFindingsFilter,
  tabCountLabel,
  verdictTone,
} from "../web/review-triage.ts";

const makeFinding = (partial: Partial<ReviewFinding> & Pick<ReviewFinding, "id" | "severity">): ReviewFinding => ({
  checked: "confirmed",
  at: { path: "src/app.ts", line: 10, endLine: 10 },
  title: partial.id,
  body: "Detail",
  excerpt: { startLine: 9, lines: ["a", "b", "c"] },
  decision: "keep",
  ...partial,
});

describe("review triage helpers", () => {
  test("verdictTone classifies request changes, approve, and neutral verdicts without altering their text", () => {
    expect(verdictTone("Request changes: missing auth check.")).toBe("request-changes");
    expect(verdictTone("Approve: looks clean.")).toBe("approve");
    expect(verdictTone("Approve once tests pass.")).toBe("approve");
    expect(verdictTone("Looks fine overall — two minor questions.")).toBe("neutral");
  });

  test("tabCountLabel shows total when all items are kept, and kept/total once any item is dropped", () => {
    expect(tabCountLabel(3, 3)).toBe("3");
    expect(tabCountLabel(0, 0)).toBe("0");
    expect(tabCountLabel(2, 3)).toBe("2/3");
    expect(tabCountLabel(0, 3)).toBe("0/3");
  });

  test("findingsFilterCounts and matchesFindingsFilter group findings by status and severity", () => {
    const findings = [
      makeFinding({ id: "finding-1", severity: "blocker", decision: "keep" }),
      makeFinding({ id: "finding-2", severity: "nit", decision: "drop" }),
      makeFinding({ id: "finding-3", severity: "issue", decision: "keep" }),
    ];
    expect(findingsFilterCounts(findings)).toEqual({
      all: 3,
      kept: 2,
      dropped: 1,
      bySeverity: { blocker: 1, issue: 1, question: 0, nit: 1 },
    });
    expect(findings.filter((f) => matchesFindingsFilter(f, "kept")).map((f) => f.id)).toEqual(["finding-1", "finding-3"]);
    expect(findings.filter((f) => matchesFindingsFilter(f, "dropped")).map((f) => f.id)).toEqual(["finding-2"]);
    expect(findings.filter((f) => matchesFindingsFilter(f, "blocker")).map((f) => f.id)).toEqual(["finding-1"]);
  });

  test("findingsToBulkUpdate skips already-posted findings and items already in the target state", () => {
    const findings = [
      makeFinding({ id: "finding-1", severity: "blocker", decision: "drop" }),
      makeFinding({ id: "finding-2", severity: "nit", decision: "keep" }),
      makeFinding({ id: "finding-3", severity: "nit", decision: "keep", postedAs: { threadId: "t-1" } }),
      makeFinding({ id: "finding-4", severity: "issue", decision: "drop", postedAs: { threadId: "t-2" } }),
    ];
    expect(findingsToBulkUpdate(findings, "drop-nits")).toEqual([{ id: "finding-2", decision: "drop" }]);
    expect(findingsToBulkUpdate(findings, "keep-all")).toEqual([{ id: "finding-1", decision: "keep" }]);
  });

  test("findingsForStep matches findings overlapping a flow step's excerpt and sorts by severity", () => {
    const step: ReviewFlowStep = {
      title: "Capture payment",
      at: { path: "checkout.ts", line: 12, endLine: 14 },
      say: "Retries capture.",
      excerpt: { startLine: 10, lines: ["10", "11", "12", "13", "14", "15"] },
    };
    const findings = [
      makeFinding({ id: "finding-1", severity: "nit", at: { path: "checkout.ts", line: 10, endLine: 10 } }),
      makeFinding({ id: "finding-2", severity: "blocker", at: { path: "checkout.ts", line: 12, endLine: 12 } }),
      makeFinding({ id: "finding-3", severity: "issue", at: { path: "checkout.ts", line: 40, endLine: 41 } }),
      makeFinding({ id: "finding-4", severity: "blocker", at: { path: "other.ts", line: 12, endLine: 12 } }),
    ];
    const matched = findingsForStep(step, findings);
    expect(matched.map((f) => f.id)).toEqual(["finding-2", "finding-1"]);
    expect(highestSeverity(matched)).toBe("blocker");
    expect(highestSeverity([])).toBeNull();
  });
});
