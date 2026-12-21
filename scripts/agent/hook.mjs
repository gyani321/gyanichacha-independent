// Never store the transcript, session ID, tool input or command text.
import { fileURLToPath } from "node:url";
import { inspect, git, paths } from "./recovery.mjs";
import { mkdirSync, lstatSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
let event;
try {
  let input = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    if (input.length + chunk.length > 2_000_000) throw Error();
    input += chunk;
  }
  const data = JSON.parse(input);
  event = data.hook_event_name;
  if (event === "PreToolUse") {
    const command = data.tool_input?.command ?? data.tool_input?.cmd;
    if (
      typeof command === "string" &&
      /\b(?:git(?:\.exe)?\b[^\n;&|]*?\b(?:push|commit|clean|reset|rebase|restore|stash|switch|checkout)\b|firebase(?:\.cmd)?\s+(?:deploy|use|firestore:delete|auth:import|projects:create)|gcloud|vercel|Remove-Item|Stop-Process|taskkill|rm\s+-|npm(?:\.cmd)?\s+run\s+\S*(?:cloud|deploy|reset))/i.test(
        command,
      )
    )
      console.log(
        JSON.stringify({
          systemMessage:
            "Check scope and explicit approval before Git writes, destructive actions or cloud commands. Preserve owner work.",
        }),
      );
  } else if (["SessionStart", "PreCompact", "Stop", "Interrupt", "SessionEnd"].includes(event)) {
    const head = git("rev-parse", "HEAD");
    let id = null;
    try {
      id = inspect(undefined, head).id;
    } catch {
      /* invalid or moved */
    }
    const stamp = {
      event,
      time: new Date().toISOString(),
      head,
      checkpoint: id,
      workingPaths: paths().length,
    };
    const dir = ".agent-local";
    mkdirSync(dir, { recursive: true });
    if (lstatSync(dir).isSymbolicLink()) throw Error();
    const temp = dir + "/" + randomUUID() + ".tmp";
    writeFileSync(temp, JSON.stringify(stamp) + "\n", { flag: "wx" });
    renameSync(temp, dir + "/last-" + event + ".json");
    const reminder = !id
      ? "Recovery mismatch. Reconcile source, HEAD and all four records before continuing."
      : event === "SessionStart"
        ? "Verified " + id + ". Read current task and resume at first unfinished item."
        : event === "PreCompact"
          ? "Save semantic progress, evidence and services before compaction."
          : "";
    if (event === "SessionStart")
      console.log(
        JSON.stringify({
          hookSpecificOutput: { hookEventName: event, additionalContext: reminder },
        }),
      );
    else if (reminder && event !== "Interrupt" && event !== "SessionEnd")
      console.log(JSON.stringify({ systemMessage: reminder }));
  }
} catch {
  if (event !== "Interrupt" && event !== "SessionEnd")
    console.log(
      JSON.stringify({
        systemMessage: "Local workflow hook unavailable. Check recovery manually.",
      }),
    );
}
