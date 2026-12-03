import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

/** Mirador's checkout, whose test host and helpers the specs use; by default it sits next to this one. */
export const miradorDir = process.env.MIRADOR_DIR ?? join(import.meta.dirname, "..", "..", "visualized-claude-sessions");
/** The plugin as the specs install it: scripts/e2e.sh builds a copy, so the owner's own Mirador never runs a test's build. */
const pluginDir = process.env.REVIEW_PLUGIN_DIR ?? join(import.meta.dirname, "..");

type Helpers = typeof import("../../visualized-claude-sessions/e2e/helpers.ts");
type TestHostModule = typeof import("../../visualized-claude-sessions/e2e/test-host.ts");
export type TestHost = InstanceType<TestHostModule["TestHost"]>;

export const helpers = (await import(join(miradorDir, "e2e", "helpers.ts"))) as Helpers;
export const testHost = (await import(join(miradorDir, "e2e", "test-host.ts"))) as TestHostModule;

/** Puts this plugin in `host`'s plugins folder, as installing it would; call it before the host starts. */
export function installThisPlugin(host: TestHost) {
  mkdirSync(join(host.dataDir, "plugins"), { recursive: true });
  symlinkSync(pluginDir, join(host.dataDir, "plugins", "review"));
}

/** Runs one of this plugin's tools as the agent does, through use_tool, since they are not in its tool list. */
export const callPluginTool = (host: TestHost, conversationId: string, tool: string, input: Record<string, unknown>) =>
  helpers.callCanvasTool(host, conversationId, "use_tool", { tool, input });

/** Waits for a review or tour to show and its frame to paint twice, as input right after it draws, or moves to full screen or beside the chat, can go nowhere. */
export async function untilWalkthroughPainted(page: Page) {
  await expect(helpers.walkthroughView(page).locator(".review")).toBeVisible();
  await helpers.untilFramePainted(page, page.locator(".canvas-panel:visible .canvas-body > .canvas-frame.plugin iframe"));
}

/** Puts the review or tour over the whole workspace or beside the chat with its own button, and waits until it is painted there. */
export async function placeWalkthrough(page: Page, where: "Full screen" | "Beside the chat") {
  await helpers.walkthroughView(page).getByRole("button", { name: where }).click();
  const canvasPane = expect(page.locator('[data-pane="canvas"]'));
  await (where === "Full screen" ? canvasPane : canvasPane.not).toHaveClass(/fullscreen/);
  await untilWalkthroughPainted(page);
}
