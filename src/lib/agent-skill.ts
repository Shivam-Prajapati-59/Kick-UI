import fs from "node:fs";
import path from "node:path";

/** The published agent skill; the discovery index hashes exactly these bytes. */
export function readAgentSkill() {
  return fs.readFileSync(
    path.join(process.cwd(), "skills", "kick-ui", "SKILL.md"),
  );
}
