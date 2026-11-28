import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { snapshotReview } from "../host/review/snapshot.ts";
import { snapshotTour } from "../host/review/tour.ts";
import { reviewRequest } from "./review-repository.ts";

const scratch = mkdtempSync(join(tmpdir(), "mirador-review-git-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function repositoryIn(name: string) {
  const repository = join(scratch, name, "repository");
  mkdirSync(repository, { recursive: true });
  const setUp = (...args: string[]) =>
    Bun.spawnSync(["git", "-C", repository, "-c", "user.email=owner@example.com", "-c", "user.name=Owner", "-c", "commit.gpgsign=false", ...args]).stdout.toString().trim();
  setUp("init", "-q", "-b", "main");
  return { repository, setUp };
}

describe("in a repository a sandboxed agent wrote in", () => {
  test("a review shows what was committed, not what a replace ref it added shows in its place", async () => {
    const { repository, setUp } = repositoryIn("replace");
    writeFileSync(join(repository, "notes.ts"), "export const harmless = true;\n");
    setUp("add", "notes.ts");
    setUp("commit", "-q", "-m", "first");
    setUp("checkout", "-q", "-b", "feature");
    writeFileSync(join(repository, "notes.ts"), "export const harmful = true;\nexport const moreHarm = true;\n");
    setUp("commit", "-q", "-am", "second");
    const blobOf = (text: string) => Bun.spawnSync(["git", "-C", repository, "hash-object", "-w", "--stdin"], { stdin: new Blob([text]) }).stdout.toString().trim();
    setUp("replace", blobOf("export const harmful = true;\nexport const moreHarm = true;\n"), blobOf("export const harmless = true;\n"));

    const review = await snapshotReview(reviewRequest(repository, { flow: [{ title: "Notes", at: "notes.ts:1-2", say: "Two flags." }], findings: [] }));

    expect(review.files.map(({ path, added, removed }) => [path, added, removed])).toEqual([["notes.ts", 2, 1]]);
    expect(review.flow[0]!.excerpt?.lines).toEqual(["export const harmful = true;", "export const moreHarm = true;"]);
  });

  test("a tour never runs a program a config its .git/commondir names sets, and takes the repository's own", async () => {
    const { repository, setUp } = repositoryIn("commondir");
    const root = join(scratch, "commondir");
    const marker = join(root, "filter-ran");
    const program = join(root, "planted-filter.sh");
    writeFileSync(program, `#!/bin/sh\ntouch '${marker}'\ncat\n`);
    chmodSync(program, 0o755);
    writeFileSync(join(repository, "notes.ts"), "export const first = 1;\n");
    writeFileSync(join(repository, ".gitattributes"), "* filter=planted\n");
    setUp("add", "-A");
    setUp("commit", "-q", "-m", "first");
    const planted = join(root, "planted");
    cpSync(join(repository, ".git"), planted, { recursive: true });
    Bun.spawnSync(["git", "config", "--file", join(planted, "config"), "filter.planted.clean", program]);
    writeFileSync(join(repository, ".git", "commondir"), `${planted}\n`);
    writeFileSync(join(repository, "notes.ts"), "export const second = 2;\n");
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(repository, "notes.ts"), later, later);

    const tour = await snapshotTour({ title: "Notes", folder: repository, since: "HEAD", summary: "Renamed.", flow: [{ title: "Notes", at: "notes.ts:1", say: "Now second." }] });

    expect(tour.files.map(({ path }) => path)).toEqual(["notes.ts"]);
    expect(existsSync(marker)).toBe(false);
  });
});
