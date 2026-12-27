import { Meeting, Task, gaps } from "./model";
export async function download(
  ext: string,
  tasks: (Task & { meeting: Meeting })[],
  m?: Meeting,
) {
  const rows = [
    [
      "Meeting title",
      "Meeting date",
      "Task title",
      "Description",
      "Owner",
      "Due date",
      "Priority",
      "Status",
      "Dependencies",
      "Clarification required",
      "Evidence",
    ],
    ...tasks.map((t) => [
      t.meeting.title,
      t.meeting.date,
      t.title,
      t.description,
      t.owner || "Unassigned",
      t.due || "Unspecified",
      t.priority,
      t.status,
      t.dependencies,
      gaps(t) || "No",
      t.evidence,
    ]),
  ];
  let blob;
  if (ext === "CSV")
    blob = new Blob(
      [
        "\ufeff" +
          rows
            .map((row) =>
              row
                .map(
                  (s) =>
                    '"' +
                    (/^\s*[=+@-]/.test(s) ? "'" : "") +
                    s.replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    );
  else {
    const Excel = await import("exceljs");
    const book = new Excel.Workbook();
    const sheet = book.addWorksheet("Actions");
    sheet.addRows(rows);
    sheet.columns.forEach((c) => (c.width = 28));
    sheet.getRow(1).font = { bold: true };
    if (m)
      book
        .addWorksheet("Summary")
        .addRows([
          [m.title, m.summary],
          ...m.insights.map((i) => [i.kind, i.description, i.evidence]),
        ]);
    blob = new Blob([await book.xlsx.writeBuffer()]);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "DeliveryPilot." + ext.toLowerCase();
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function upload(file: File, w: (s: string) => void) {
  return new Promise<string>((resolve, reject) => {
    if (
      !/\.(wav|mp3|m4a)$/i.test(file.name) ||
      file.size > 24000000 ||
      !file.size
    )
      return reject(Error("Choose a valid audio file under 24 MB."));
    const x = new XMLHttpRequest();
    x.open("POST", "/api/audio");
    x.setRequestHeader("X-Pilot", "1");
    x.upload.onprogress = (e) =>
      w(
        e.loaded === e.total
          ? "Transcribing…"
          : "Uploading " + Math.round((100 * e.loaded) / e.total) + "%",
      );
    x.responseType = "json";
    x.onload = () =>
      x.response?.text
        ? resolve(x.response.text)
        : reject(Error(x.response?.error || "No speech detected."));
    x.onerror = () => reject(Error("Upload failed."));
    const body = new FormData();
    body.append("audio", file);
    x.send(body);
  });
}
