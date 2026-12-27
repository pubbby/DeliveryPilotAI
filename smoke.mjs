import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import Excel from "exceljs";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(6000);
  p.on("pageerror", console.log);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const ready = () => p.getByText("Product launch sync").first().waitFor();
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3000");
  const password = crypto.randomUUID();
  const base = new URL(p.url()).origin;
  assert.equal((await p.request.get(base + "/api")).status(), 401);
  assert.equal((await p.request.post(base + "/api/audio")).status(), 401);
  assert.equal((await p.request.post(base + "/api")).status(), 401);
  await p.locator("[name=password]").fill(password);
  await p.locator("[name=confirm]").fill(password);
  if (process.env.PILOT_SETUP_KEY)
    await p.locator("[name=setupKey]").fill(process.env.PILOT_SETUP_KEY);
  await click("Create password & sign in");
  await ready();
  await p.getByText("Welcome back, Shanmukh!").waitFor();
  const saved = (await p.context().cookies()).find(
    (c) => c.name === "pilot_session",
  );
  assert.ok(saved.httpOnly);
  await click("Sign out");
  await p.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  assert.equal(
    (
      await p.request.get(base + "/api", {
        headers: { cookie: "pilot_session=" + saved.value },
      })
    ).status(),
    401,
  );
  await p.setViewportSize({ width: 375, height: 812 });
  await p.screenshot({ path: "/tmp/login.png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.locator("[name=password]").fill("incorrect password");
  await click("Sign in");
  await p.getByText(/Check your name/).waitFor();
  await p.locator("[name=password]").fill(password);
  await click("Sign in");
  await p.setViewportSize({ width: 1440, height: 960 });
  await ready();
  await p.screenshot({ path: "/tmp/d.png" });
  await click("New Meeting");
  await click("Use sample meeting");
  await click("Analyze Meeting");
  await p.getByText("Needs Attention", { exact: true }).waitFor();
  assert.equal(await p.locator("button.task").count(), 4);
  await p.locator("button.task").last().click();
  await p.getByLabel("Owner", { exact: true }).fill("Alice");
  await p.getByLabel("Due date", { exact: true }).fill("2027-03-22");
  await click("Apply changes");
  await click("Approve & save");
  await p.getByText("Changes saved").waitFor();
  await p.reload();
  await ready();
  await click("Action Center");
  await p.getByPlaceholder("Search actions…").fill("Alice");
  await p.locator(".task").getByText("Alice").waitFor();
  for (const ext of ["CSV", "XLSX"]) {
    const dl = p.waitForEvent("download");
    await click(ext);
    const file = await (await dl).path();
    if (ext === "CSV")
      assert.ok(fs.readFileSync(file, "utf8").includes("Alice"));
    else {
      const book = new Excel.Workbook();
      await book.xlsx.readFile(file);
      assert.equal(book.worksheets[0].getCell("E2").value, "Alice");
    }
  }
  await p.locator("button.task").first().click();
  await p.locator("dialog select").last().selectOption("Completed");
  await click("Save task");
  await p.locator("button.task").getByText("Completed").first().waitFor();
  await click("Settings");
  await p.getByText("Microsoft Teams", { exact: true }).waitFor();
  await p.getByText("Zoom", { exact: true }).waitFor();
  await p.locator("input[type=file]").setInputFiles({
    name: "Teams.vtt",
    mimeType: "text/vtt",
    buffer: Buffer.from(
      "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v Maya>I will test.</v>",
    ),
  });
  await p.getByText("Analyze Meeting", { exact: true }).waitFor();
  assert.equal(await p.locator("textarea").inputValue(), "Maya: I will test.");
  await click("Settings");
  await click("Dark");
  await p.waitForSelector("html[data-theme=Dark]");
  await click("Light");
  await p.waitForSelector("html[data-theme=Light]");
  await click("Dashboard");
  await p.setViewportSize({ width: 375, height: 812 });
  await p.screenshot({ path: "/tmp/m.png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p
    .getByText(/Digital Payments/)
    .first()
    .click();
  await p.getByText("Alice").waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log("passed");
} finally {
  await b.close();
}
