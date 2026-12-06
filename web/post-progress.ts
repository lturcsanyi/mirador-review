import type { PostProgress, SubmittedAs } from "../shared/review.ts";

const submittingAsWords: Record<SubmittedAs, string> = {
  comment: "as a comment",
  approve: "as an approval",
  "request-changes": "as a request for changes",
};

export interface PostProgressDisplay {
  status: string;
  /** Completed out of total comments/replies (e.g. "2 / 5"), or null when there are none to count. */
  counter: string | null;
  failedCount: number;
  /** Short label for the top bar's Review & post button while posting runs. */
  jumpLabel: string;
  /** Short label for the disabled submit button in the Post panel. */
  buttonLabel: string;
  /** 0–100 fill percentage once at least one item has finished, or null for an indeterminate bar. */
  percent: number | null;
}

/** Formats an in-progress post to GitHub for the Post panel's progress bar and the top bar pill. */
export function describePostProgress(progress: PostProgress | undefined): PostProgressDisplay {
  if (!progress) {
    return {
      status: "Posting to GitHub…",
      counter: null,
      failedCount: 0,
      jumpLabel: "Posting…",
      buttonLabel: "Posting…",
      percent: null,
    };
  }
  const { stage, postAs, done, total, failed, currentLabel } = progress;
  const counter = total > 0 ? `${done} / ${total}` : null;
  const totalSteps = total + (postAs !== "draft" ? 1 : 0);
  const percent = total > 0 && done > 0 ? Math.min(100, Math.round((done / totalSteps) * 100)) : null;

  if (stage === "checking") {
    return {
      status: "Checking pull request…",
      counter,
      failedCount: failed,
      jumpLabel: total > 0 ? `Posting 0/${total}…` : "Posting…",
      buttonLabel: "Posting…",
      percent: null,
    };
  }
  if (stage === "starting") {
    return {
      status: "Starting pending review…",
      counter,
      failedCount: failed,
      jumpLabel: total > 0 ? `Posting 0/${total}…` : "Posting…",
      buttonLabel: "Posting…",
      percent: null,
    };
  }
  if (stage === "submitting") {
    return {
      status: postAs === "draft" ? "Submitting review…" : `Submitting review ${submittingAsWords[postAs]}…`,
      counter,
      failedCount: failed,
      jumpLabel: "Submitting…",
      buttonLabel: "Submitting…",
      percent,
    };
  }

  const index = Math.min(done + 1, Math.max(total, 1));
  const subject = currentLabel ? `: ${currentLabel}` : "…";
  const status =
    stage === "resolving"
      ? currentLabel
        ? `Resolving conversation: ${currentLabel}`
        : "Resolving conversation…"
      : total > 1
        ? `Posting ${stage} ${index} of ${total}${subject}`
        : `Posting ${stage}${subject}`;

  return {
    status,
    counter,
    failedCount: failed,
    jumpLabel: total > 0 ? `Posting ${done}/${total}…` : "Posting…",
    buttonLabel: total > 0 ? `Posting (${done}/${total})…` : "Posting…",
    percent,
  };
}
