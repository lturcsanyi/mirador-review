import { describe, expect, test } from "bun:test";
import { describePostProgress } from "../web/post-progress.ts";

describe("describePostProgress", () => {
  test("falls back to generic indeterminate posting when the host sends no postProgress", () => {
    expect(describePostProgress(undefined)).toEqual({
      status: "Posting to GitHub…",
      counter: null,
      failedCount: 0,
      jumpLabel: "Posting…",
      buttonLabel: "Posting…",
      percent: null,
    });
  });

  test("shows indeterminate setup stages with item counts when comments are queued", () => {
    expect(describePostProgress({ stage: "checking", postAs: "draft", done: 0, total: 3, failed: 0 })).toEqual({
      status: "Checking pull request…",
      counter: "0 / 3",
      failedCount: 0,
      jumpLabel: "Posting 0/3…",
      buttonLabel: "Posting…",
      percent: null,
    });
    expect(describePostProgress({ stage: "starting", postAs: "approve", done: 0, total: 0, failed: 0 })).toEqual({
      status: "Starting pending review…",
      counter: null,
      failedCount: 0,
      jumpLabel: "Posting…",
      buttonLabel: "Posting…",
      percent: null,
    });
  });

  test("omits redundant 1 of 1 numbering for a single comment, and fills the bar once items finish", () => {
    expect(
      describePostProgress({
        stage: "comment",
        postAs: "draft",
        done: 0,
        total: 1,
        failed: 0,
        currentId: "finding-1",
        currentLabel: "Magic number",
      }),
    ).toEqual({
      status: "Posting comment: Magic number",
      counter: "0 / 1",
      failedCount: 0,
      jumpLabel: "Posting 0/1…",
      buttonLabel: "Posting (0/1)…",
      percent: null,
    });

    expect(
      describePostProgress({
        stage: "comment",
        postAs: "draft",
        done: 2,
        total: 4,
        failed: 1,
        currentId: "finding-3",
        currentLabel: "Missing check",
      }),
    ).toEqual({
      status: "Posting comment 3 of 4: Missing check",
      counter: "2 / 4",
      failedCount: 1,
      jumpLabel: "Posting 2/4…",
      buttonLabel: "Posting (2/4)…",
      percent: 50,
    });
  });

  test("reserves a final step in the bar percentage when the review will also be submitted", () => {
    const midPost = describePostProgress({
      stage: "reply",
      postAs: "request-changes",
      done: 2,
      total: 4,
      failed: 0,
      currentId: "answer-1",
      currentLabel: "service.ts:2",
    });
    expect(midPost).toMatchObject({
      status: "Posting reply 3 of 4: service.ts:2",
      counter: "2 / 4",
      percent: 40,
    });

    const resolving = describePostProgress({
      stage: "resolving",
      postAs: "request-changes",
      done: 2,
      total: 4,
      failed: 0,
      currentId: "answer-1",
      currentLabel: "service.ts:2",
    });
    expect(resolving).toMatchObject({
      status: "Resolving conversation: service.ts:2",
      counter: "2 / 4",
      percent: 40,
    });

    const submitting = describePostProgress({
      stage: "submitting",
      postAs: "request-changes",
      done: 4,
      total: 4,
      failed: 0,
    });
    expect(submitting).toEqual({
      status: "Submitting review as a request for changes…",
      counter: "4 / 4",
      failedCount: 0,
      jumpLabel: "Submitting…",
      buttonLabel: "Submitting…",
      percent: 80,
    });
  });

  test("keeps submitting indeterminate when approving with no comments", () => {
    expect(describePostProgress({ stage: "submitting", postAs: "approve", done: 0, total: 0, failed: 0 })).toEqual({
      status: "Submitting review as an approval…",
      counter: null,
      failedCount: 0,
      jumpLabel: "Submitting…",
      buttonLabel: "Submitting…",
      percent: null,
    });
    expect(describePostProgress({ stage: "submitting", postAs: "comment", done: 1, total: 1, failed: 0 })).toMatchObject({
      status: "Submitting review as a comment…",
      percent: 50,
    });
  });
});
