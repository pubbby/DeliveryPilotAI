import { z } from "zod";
export const priorities = ["Unspecified", "High", "Medium", "Low"] as const;
export const states = ["To Do", "In Progress", "Blocked", "Completed"] as const;
export const kinds = [
  "Discussion",
  "Decision",
  "Risk",
  "Issue",
  "Dependency",
  "Open question",
  "Clarification",
] as const;
const str = z.string(),
  required = str.trim().min(1);
export const task = z.object({
  title: required,
  description: str,
  owner: required.nullable(),
  due: z.iso.date().nullable(),
  priority: z.enum(priorities),
  status: z.enum(states),
  dependencies: str,
  evidence: str,
  ambiguous: z.boolean(),
});
export const insight = z.object({
  kind: z.enum(kinds),
  description: required,
  evidence: required,
});
export const result = z.object({
  summary: required,
  tasks: z.array(task),
  insights: z.array(insight),
});
export const input = z.object({
  title: required.max(200),
  date: z.iso.date(),
  participants: str,
  type: z.enum(["Text", "Audio"]),
  transcript: required.max(60000),
});
const stamp = { id: z.uuid(), created: str, updated: str };
export const meeting = input.extend({
  ...stamp,
  mode: str,
  summary: required,
  tasks: z.array(task.extend(stamp)),
  insights: z.array(insight.extend({ id: z.uuid(), confirmed: z.boolean() })),
  sample: z.boolean(),
});
export type Meeting = z.infer<typeof meeting>;
export type Task = Meeting["tasks"][number];
export function gaps(t: Task) {
  return [
    !t.owner && "Missing owner",
    !t.due && "Missing deadline",
    t.ambiguous && "Confirm commitment",
  ]
    .filter(Boolean)
    .join(", ");
}
export function local(transcript: string) {
  const tasks: z.infer<typeof task>[] = [],
    insights: z.infer<typeof insight>[] = [];
  for (const line of transcript.split(/[\r\n]+/)) {
    const [, speaker = "", body] = line.match(
      /^(?:([\w .-]{1,45}):\s*)?(.*)$/,
    )!;
    for (const evidence of body
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      function add(kind: (typeof kinds)[number]) {
        insights.push({ kind, description: evidence, evidence });
      }
      if (/not agreed|not decided|not yet agreed|no decision/i.test(evidence))
        add("Clarification");
      else if (/agreed|decided|decision:/i.test(evidence)) add("Decision");
      else if (evidence.endsWith("?")) add("Open question");
      else {
        const a = evidence.match(
          /^(.*?)\b(will|shall|needs? to|must|should|might|can try to|'ll)\s+(.+)/i,
        );
        if (a && !/^(not|never)\b/i.test(a[3])) {
          const [, subject, verb, rest] = a,
            passive = /^be /i.test(rest);
          const date = rest.match(
            /\b(?:by|on|before) (\d{4}-\d\d-\d\d|\d{1,2} [A-Za-z]+ \d{4}|[A-Za-z]+ \d{1,2},? \d{4})/i,
          )?.[1];
          const owner = subject.trim().replace(/^The /i, "");
          const title = (
            passive
              ? rest.split(",")[0].slice(3) +
                " " +
                subject.replace(/ also $/i, "")
              : rest.split(/ by |, but /)[0]
          ).trim();
          tasks.push({
            title:
              title.charAt(0).toUpperCase() + title.slice(1).replace(/\.$/, ""),
            description: evidence,
            owner:
              passive ||
              owner.length > 50 ||
              /^(we|someone|they|you|it|who)$/i.test(owner)
                ? null
                : /^I$/i.test(owner)
                  ? speaker || null
                  : owner || null,
            due:
              date && isFinite(Date.parse(date))
                ? new Date(date.includes("-") ? date : date + " UTC")
                    .toISOString()
                    .slice(0, 10)
                : null,
            priority: "Unspecified",
            status: "To Do",
            dependencies: "",
            evidence: line.trim(),
            ambiguous:
              /should|might|try/i.test(verb) || /maybe/i.test(evidence),
          });
        } else
          add(
            /error|issue|failed|bug/i.test(evidence)
              ? "Issue"
              : /risk|not confirmed|delay/i.test(evidence)
                ? "Risk"
                : "Discussion",
          );
      }
      if (/until|depends|pending|awaiting|not confirmed/i.test(evidence))
        add("Dependency");
    }
  }
  return result.parse({
    tasks,
    insights,
    summary:
      insights
        .slice(0, 3)
        .map((i) => i.description)
        .join(" ") || transcript.slice(0, 450),
  });
}
