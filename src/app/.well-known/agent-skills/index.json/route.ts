import { createHash } from "node:crypto";
import matter from "gray-matter";
import { readAgentSkill } from "@/lib/agent-skill";

export const dynamic = "force-static";

// Agent Skills discovery index (draft v0.2.0), read by `npx skills`.
export function GET() {
  const skill = readAgentSkill();
  const { name, description } = matter(skill.toString("utf8")).data;

  return Response.json(
    {
      $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
      skills: [
        {
          name,
          type: "skill-md",
          description,
          url: "/.well-known/agent-skills/kick-ui/SKILL.md",
          digest: `sha256:${createHash("sha256").update(skill).digest("hex")}`,
        },
      ],
    },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  );
}
