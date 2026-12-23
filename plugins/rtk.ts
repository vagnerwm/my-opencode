import { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"

// RTK OpenCode plugin (V2 API) — rewrites shell commands to use rtk for token savings.
// Requires: rtk >= 0.23.0 in PATH.
//
// This is a thin delegating plugin: all rewrite logic lives in `rtk rewrite`,
// which is the single source of truth (src/discover/registry.rs).
// To add or change rewrite rules, edit the Rust registry — not this file.
//
// `rtk rewrite <cmd>` prints the rewritten command (exit 3) or nothing (exit 1)
// when there is no rewrite, so stdout is read regardless of the exit code.

const run = (file: string, args: string[]) =>
  new Promise<{ ok: boolean; stdout: string }>((resolve) => {
    execFile(file, args, { timeout: 5_000 }, (error, stdout) => {
      const missing = (error as NodeJS.ErrnoException | null)?.code === "ENOENT"
      resolve({ ok: !missing, stdout: String(stdout ?? "") })
    })
  })

export default Plugin.define({
  id: "rtk",
  async setup(ctx) {
    const probe = await run("rtk", ["--version"])
    if (!probe.ok) {
      console.warn("[rtk] rtk binary not found in PATH — plugin disabled")
      return
    }

    await ctx.shell.hook("create.before", async (event) => {
      const command = event.command
      if (typeof command !== "string" || !command) return
      try {
        const result = await run("rtk", ["rewrite", command])
        const rewritten = result.stdout.trim()
        if (rewritten && rewritten !== command) event.command = rewritten
      } catch {
        // rtk rewrite failed — pass through unchanged
      }
    })
  },
})
