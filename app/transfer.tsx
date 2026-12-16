import { useState } from "react";
import {
  blank,
  fields,
  kinds,
  output,
  validate,
  csv,
  type Entry,
} from "./core";
export async function download(format: string, rows: Entry[], all: Entry[]) {
  let data: Record<string, string>[] = output(
    rows,
    all,
    format === "clips",
  ) as any;
  if (!data.length)
    throw Error(
      "No shared records match. Mark reviewed records as shared first.",
    );
  let headers = Array.from(new Set(data.flatMap(Object.keys))),
    matrix = [headers, ...data.map((d) => headers.map((k) => d[k] || ""))];
  let blob: Blob;
  if (format === "docx") {
    let { Document, Paragraph, Packer, HeadingLevel } = await import("docx");
    blob = await Packer.toBlob(
      new Document({
        sections: [
          {
            children: [
              new Paragraph({
                text: "Anime Archive • Research brief",
                heading: HeadingLevel.TITLE,
              }),
              ...data.flatMap((d) => [
                new Paragraph({
                  text: d.Title,
                  heading: HeadingLevel.HEADING_1,
                }),
                ...Object.entries(d)
                  .filter(([k, v]) => k !== "Title" && v)
                  .map(([k, v]) => new Paragraph(k + " — " + v)),
              ]),
            ],
          },
        ],
      }),
    );
  } else if (format === "xlsx") {
    let { Workbook } = await import("exceljs"),
      book = new Workbook(),
      s = book.addWorksheet("Research");
    s.addRows(matrix);
    s.getRow(1).font = { bold: true };
    s.columns.forEach((c) => (c.width = 30));
    blob = new Blob([await book.xlsx.writeBuffer()]);
  } else if (format === "pdf") {
    let div = document.createElement("article");
    div.id = "brief";
    div.innerText = "Anime Archive • Research brief";
    for (let row of data) {
      let h = document.createElement("h2");
      h.textContent = row.Title;
      div.append(h);
      for (let [k, v] of Object.entries(row))
        if (v && k !== "Title") {
          let p = document.createElement("p");
          p.textContent = k + " — " + v;
          div.append(p);
        }
    }
    document.body.append(div);
    window.print();
    div.remove();
    return;
  } else
    blob = new Blob([
      format === "md"
        ? data
            .map(
              (d) =>
                "## " +
                d.Title +
                "\n\n" +
                Object.entries(d)
                  .filter(([k, v]) => k !== "Title" && v)
                  .map(([k, v]) => "- **" + k + "** " + v)
                  .join("\n"),
            )
            .join("\n\n")
        : "\ufeff" + csv(matrix),
    ]);
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Archive." + (format === "clips" ? "clips.csv" : format);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const sheets: Record<string, string> = {
  "Quick Capture": "Inbox",
  "Anime Catalogue": "Anime",
  Characters: "Character",
  "Scene Library": "Scene",
  "Art Library": "Art",
  "Essay Ideas": "Essay",
  "Tag Dictionary": "Tag",
  Projects: "Project",
};
const aliases: Record<string, string> = {
  "Theme tags": "Tags",
  "Observation / quote": "Note",
  "Timestamp (HH:MM:SS)": "Time",
  "Start (HH:MM:SS)": "Time",
  "End (HH:MM:SS)": "End",
  Timestamp: "Time",
  "Scene description": "Note",
  "Capture type": "Category",
  "Episodes watched": "Watched",
  "Genre / subgenre": "Genre",
  "Source / version": "Version",
  "Video title": "Title",
  "Working title": "Title",
  "Reference link": "URL",
  Term: "Title",
};
export function Importer({
  all,
  submit,
}: {
  all: Entry[];
  submit: (items: Entry[]) => void;
}) {
  const [book, B] = useState<Record<string, string[][]>>({}),
    [sheet, S] = useState(""),
    [kind, K] = useState("Anime"),
    [header, H] = useState(1),
    [mapping, M] = useState<string[]>([]),
    [msg, E] = useState("");
  let grid = book[sheet] || [],
    cols = grid[header - 1] || [];
  function auto(g: string[][], n: number, k: string) {
    K(k);
    H(n);
    M(
      (g[n - 1] || []).map((c) =>
        c === k || (k === "Anime" && c === "Anime") ? "Title" : aliases[c] || c,
      ),
    );
  }
  function choose(b: typeof book, name: string) {
    S(name);
    let g = b[name],
      idx = g.findIndex((r) => new Set(r.filter(Boolean)).size > 1);
    auto(
      g,
      idx < 0 ? 1 : idx + 1,
      sheets[name] || (kinds.includes(name) ? name : "Anime"),
    );
  }
  let pending: Entry[] = [],
    pool = [...all],
    seen = new Set<string>();
  let preview = grid
    .slice(header)
    .filter((r) => r.some(Boolean))
    .map((row) => {
      let f: Record<string, string> = Object.create(null);
      mapping.forEach((col, i) => {
        if (
          col &&
          !["__proto__", "constructor", "prototype", "Image"].includes(col) &&
          row[i]
        )
          f[col] = row[i];
      });
      let title =
        f.Title ||
        f.Note?.slice(0, 70) ||
        f.Dialogue?.slice(0, 70) ||
        f["Art ID"] ||
        f["Scene ID"] ||
        f["Character ID"] ||
        (kind === "Scorecard" ? f.Anime : "");
      let a = blank(kind, title || "", f);
      let error = validate(a);
      let key = [kind, title, f.Anime, f.Season, f.Episode, f.Time]
        .join("|")
        .toLowerCase();
      if (
        !error &&
        (seen.has(key) ||
          all.some(
            (t) =>
              t.kind === kind &&
              t.title.toLowerCase() === title.toLowerCase() &&
              ["Season", "Episode", "Time", "Anime"].every(
                (k) => (t.fields[k] || "") === (f[k] || ""),
              ),
          ))
      )
        error = "Duplicate";
      if (!error) {
        seen.add(key);
        for (let [type, label] of [
          ["Anime", f.Anime],
          ...(f.Tags || "").split(/[;,]/).map((t) => ["Tag", t.trim()]),
        ]) {
          if (!label || kind === type) continue;
          let dest = pool.find(
            (t) =>
              t.kind === type && t.title.toLowerCase() === label.toLowerCase(),
          );
          if (!dest) {
            dest = blank(type, label);
            pending.push(dest);
            pool.push(dest);
          }
          if (!a.edges.some((e) => e[0] === dest.id))
            a.edges.push([dest.id, "Related"]);
        }
        pending.push(a);
      }
      return { title, error, f };
    });
  let duplicate = mapping.some((m, i) => m && mapping.indexOf(m) !== i);
  return (
    <>
      <h2>Import Excel</h2>
      <p>
        Append new private records one sheet at a time. Import the catalogue
        first. Existing items stay unchanged.
      </p>
      <input
        aria-label="Workbook"
        type="file"
        accept=".xlsx"
        onChange={async (e) => {
          let file = e.target.files?.[0];
          if (!file) return;
          try {
            E("Reading…");
            if (file.size > 10000000) throw Error("Limit 10 MB");
            let { Workbook } = await import("exceljs"),
              w = new Workbook();
            await w.xlsx.load(await file.arrayBuffer(), {
              ignoreNodes: ["tableParts"],
            });
            let b: typeof book = Object.create(null);
            for (let s of w.worksheets) {
              if (s.rowCount > 10001 || s.columnCount > 200)
                throw Error("Limit 10,001 rows and 200 columns");
              b[s.name] = Array.from({ length: s.rowCount }, (_, i) =>
                Array.from({ length: s.columnCount }, (_, j) => {
                  let c = s.getCell(i + 1, j + 1);
                  return c.value instanceof Date
                    ? c.value.toISOString().slice(11, 19)
                    : c.text.trim();
                }),
              );
            }
            B(b);
            choose(
              b,
              b["Anime Catalogue"] ? "Anime Catalogue" : Object.keys(b)[0],
            );
            E("");
          } catch (err) {
            E(String(err));
          }
        }}
      />
      {msg}
      {sheet && (
        <>
          <div className="row">
            <select
              aria-label="Sheet"
              value={sheet}
              onChange={(e) => choose(book, e.target.value)}
            >
              {Object.keys(book).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select
              aria-label="Destination"
              value={kind}
              onChange={(e) => auto(grid, header, e.target.value)}
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <label>
              Header row
              <input
                type="number"
                min="1"
                value={header}
                onChange={(e) => auto(grid, +e.target.value, kind)}
              />
            </label>
          </div>
          <details open>
            <summary>Map columns</summary>
            {cols.map((c, i) => (
              <label key={i} className="row">
                {c}
                <select
                  value={mapping[i]}
                  onChange={(e) =>
                    M(mapping.map((m, j) => (j === i ? e.target.value : m)))
                  }
                >
                  {Array.from(
                    new Set([
                      "",
                      "Title",
                      "Anime",
                      "Season",
                      "Episode",
                      "Time",
                      "Tags",
                      "Category",
                      "Note",
                      "Evidence",
                      "Interpretation",
                      ...fields[kind].split("|"),
                      c,
                    ]),
                  ).map((x) => (
                    <option key={x} value={x}>
                      {x || "Skip"}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </details>
          <h3>Preview · {preview.length} rows</h3>
          {duplicate && "Resolve duplicate column mappings."}
          <div className="scroll">
            {preview.map((p, i) => (
              <details key={i}>
                <summary>
                  {p.title || "Untitled"} · {p.error || "Ready"}
                </summary>
                {JSON.stringify(p.f)}
              </details>
            ))}
          </div>
          <button
            className="primary"
            disabled={duplicate || !pending.length}
            onClick={() => submit(pending)}
          >
            Import {pending.length} records including links
          </button>
        </>
      )}
    </>
  );
}
