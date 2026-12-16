import headless from "@sparticuz/chromium";
import { chromium } from "playwright-core";
let b = await chromium.launch({
  executablePath: await headless.executablePath(),
  args: ["--no-sandbox"],
});
let p = await b.newPage({ viewport: { width: 1440, height: 960 } });
await p.emulateMedia({ reducedMotion: "reduce" });
p.on("dialog", (d) => d.accept());
p.on("pageerror", (e) => console.log(e));
p.on(
  "console",
  (m) => m.type() === "error" && console.log(m.text().slice(0, 300)),
);
await p.goto(process.env.PREVIEW || "http://127.0.0.1:3090");
await p.waitForTimeout(1500);
await p.screenshot({ path: "/tmp/home.png" });
console.log((await p.locator("body").innerText()).slice(0, 500));
import assert from "node:assert/strict";
import excel from "exceljs";
const { Workbook } = excel;
p.setDefaultTimeout(12000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const pop = p.locator("dialog");
await click("Watch Mode");
await pop.getByLabel("Episode", { exact: true }).fill("22");
await pop.getByLabel("Timestamp").fill("01:34");
await pop
  .getByPlaceholder("What caught your attention?")
  .fill("Flower in the wind");
await pop.getByRole("button", { name: "Scene", exact: true }).click();
await click("Save & Continue");
await p.waitForTimeout(500);
assert.equal(
  await pop.getByLabel("Episode", { exact: true }).inputValue(),
  "22",
);
await click("Close");
await p.reload();
await p.getByText("Flower in the wind").first().waitFor();
await p.getByText("Flower in the wind").first().click();
await pop.getByLabel("Convert to permanent record").selectOption("Scene");
await pop.getByRole("checkbox").first().check();
await click("Save record");
await p.locator("#search").fill("Flower in the wind");
await p.locator(".record").first().waitFor();
await click("Export");
await p.evaluate(() => {
  window.print = () => {
    window.printedText = document.getElementById("brief").innerText;
  };
});
await click("PDF");
assert.match(await p.evaluate(() => window.printedText), /Flower in the wind/);
for (let format of ["CSV", "XLSX", "DOCX", "MD", "Timestamped clips"]) {
  let promise = p.waitForEvent("download");
  await click(format);
  let file = await promise;
  console.log(file.suggestedFilename());
  const bytes = (await import("node:fs")).readFileSync(await file.path());
  if (["DOCX", "XLSX"].includes(format))
    assert.equal(bytes.subarray(0, 2).toString(), "PK");
  else assert.match(bytes.toString(), /Flower in the wind/);
}
await click("Close");
await click("Import Excel");
let w = new Workbook();
if (process.env.WORKBOOK) {
  await pop.locator("input[type=file]").setInputFiles(process.env.WORKBOOK);
  await pop.getByText("Map columns").waitFor();
}
if (process.env.WORKBOOK)
  await w.xlsx.readFile(process.env.WORKBOOK, { ignoreNodes: ["tableParts"] });
let sheet =
  w.getWorksheet("Anime Catalogue") || w.addWorksheet("Anime Catalogue");
if (!sheet.rowCount) sheet.addRow(["Anime", "Season"]);
let first = sheet.rowCount > 3 ? 5 : 2;
sheet.getCell("A" + first).value = "Test anime";
sheet.getCell("A" + (first + 1)).value = "Test anime";
await pop.locator("input[type=file]").setInputFiles({
  name: "test.xlsx",
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  buffer: await w.xlsx.writeBuffer(),
});
await p.waitForTimeout(1200);
console.log((await pop.innerText()).slice(-300));
await pop.getByText("Test anime · Duplicate").waitFor();
await click("Import 1 records including links");
await pop.waitFor({ state: "hidden" });
await p.reload();
await p.locator("#search").fill("Test anime");
await p
  .locator(".record")
  .getByText("Test anime", { exact: true })
  .first()
  .waitFor();
await click("Dashboard");
for (let width of [1024, 768, 390]) {
  await p.setViewportSize({ width, height: 950 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: "/tmp/p" + width + ".png" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
}
console.log("UI workflow passed");
await b.close();
