export function transcriptText(source: string) {
  const lines = source
    .replace(/^\uFEFF/, "")
    .replace(/\r/g, "")
    .trim();
  const timed = lines.includes("-->");
  const text = timed
    ? lines
        .split(/\n\s*\n/)
        .flatMap((block) => {
          const rows = block.split("\n");
          const i = rows.findIndex((x) => /\d+:\d+.*-->/.test(x));
          if (i < 0) return [];
          return rows
            .slice(i + 1)
            .join(" ")
            .replace(/<v(?:\.[^ >]+)*\s+([^>]+)>/g, "$1: ")
            .replace(/<[^>]*>/g, "")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&")
            .trim();
        })
        .filter(Boolean)
        .join("\n")
    : lines;
  if (!text || text.length > 60000)
    throw Error("Use a nonempty transcript with up to 60,000 characters.");
  return text;
}
