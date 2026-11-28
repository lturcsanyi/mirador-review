import { statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * An agent in a sandboxed workspace can write in its repository, so this plugin's git runs as Mirador's own does (its
 * host/git-environment.ts): none of the repository's programs, neither fsmonitor nor any hook.
 */
export const GIT_WITHOUT_REPOSITORY_PROGRAMS = ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null"];

/**
 * Git takes its config from the folder a repository's `.git/commondir` names, which the agent can write; naming the
 * repository's own `.git` folder as its common folder keeps git from reading that file. A `.git` file, a linked
 * worktree's or a submodule's, is left to git, and a `.git` folder without a HEAD is passed over, as git does.
 */
function ownCommonFolderOf(directory: string): { GIT_COMMON_DIR?: string } {
  for (let folder = resolve(directory); ; folder = dirname(folder)) {
    const gitEntry = statSync(join(folder, ".git"), { throwIfNoEntry: false });
    if (gitEntry?.isFile()) return {};
    if (gitEntry?.isDirectory() && statSync(join(folder, ".git", "HEAD"), { throwIfNoEntry: false })) return { GIT_COMMON_DIR: join(folder, ".git") };
    if (dirname(folder) === folder) return {};
  }
}

/**
 * The repository as its commits were made: its own common folder, and objects as written, never what a replace ref the
 * agent may add shows in their place, so a review or a tour can't show harmless content for harmful.
 */
export const repositoryAsCommitted = (directory: string) => ({ ...ownCommonFolderOf(directory), GIT_NO_REPLACE_OBJECTS: "1" });
