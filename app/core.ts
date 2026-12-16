export type Entry = {
  id: string;
  kind: string;
  title: string;
  fields: Record<string, string>;
  edges: [string, string][];
  version: number;
  shared: boolean;
  archived: boolean;
  owner?: string;
  modified?: string;
};
export const ratings =
  "Storytelling|Character complexity|Thematic depth|Philosophical depth|Emotional impact|Visual artistry|Originality|Personal enjoyment|Emotional discomfort|Essay potential|Visual asset usefulness".split(
    "|",
  );
export const categories =
  "Observation|Scene|Character|Dialogue|Visual reference|Essay idea|Question|Reaction|Criticism|New term".split(
    "|",
  );
export const fields: Record<string, string> = {
  Anime:
    "Status|Priority|Total episodes|Watched|Deadline|Genre|Subgenre|Studio|Director|Alternate titles|Japanese title|Year|Format|Demographic|Source material|Runtime|Platform|Version|Warnings|Synopsis|Premise|Worldbuilding|Storytelling|Narrative structure|Pacing|Character writing|Character development|Thematic depth|Philosophical depth|Emotional impact|Moral complexity|Visual direction|Sound direction|Originality|Execution|Strengths|Criticisms|Missed opportunities|Cultural significance|Essay potential|Paused reason|Completion date",
  Episode: "Summary|Completed|Supplementary sources",
  Personal:
    "Initial impressions|Discomfort|Artistic effectiveness|Preference|Expectations|Changed opinions|Unpopular opinions|Questions|Skipped sections|Research method",
  Scorecard: ratings.join("|"),
  Character:
    "Aliases|Role|Archetypes|Personality|Motivation|Psychological need|Core fear|Worldview|Formative experiences|Strengths|Weaknesses|Fatal flaw|Internal conflict|External conflict|Contradictions|Moral alignment|Character arc|Relationships|Parallels|Defining moments|Real-world parallels|Assessment|Essay potential",
  Scene:
    "End|Dialogue|Speaker|Recipient|Context|Version|Application|Tone|Narrative significance|Visual significance|Clip type|Usefulness|Essay relevance|Platform|Usage",
  Art: "Visual category|Palette|HEX|Composition|Lighting|Character design|Symbolism|Environment|Typography|Effects|Technique|Atmosphere|Application|Inspiration|Attribution|Rights|Collection",
  Essay:
    "Status|Question|Thesis|Supporting arguments|Counterarguments|External evidence|Concepts|Real-world parallels|Audience|Hook|Thumbnail|Research gaps|Originality|Feasibility|Relevance",
  Project:
    "Status|Assignments|Deadline|Script sections|Art deliverables|Thumbnail|Approval|Checklist|Feedback",
  Source:
    "Author|Source type|Publication date|URL|Access date|Summary|Quotations|Credibility|Limitations|Citation",
  Glossary: "Definition|Examples|Related terms|Source",
  Tag: "Description|Aliases|Related tags",
  Inbox: "Dialogue",
  Arc: "Start episode|Final episode",
  Saga: "",
  Trope: "",
  Comment: "",
  Observation: "",
};
export const kinds = Object.keys(fields);
export function blank(
  kind: string,
  title = "",
  data: Record<string, string> = {},
  links: string[] = [],
): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    title,
    fields: data,
    edges: links.filter(Boolean).map((id) => [id, "Related"]),
    shared: false,
    archived: false,
    version: 0,
  };
}
export function related(a: Entry, id: string) {
  return a.edges.some((e) => e[0] === id);
}
export function tags(a: Entry, all: Entry[]) {
  return all.filter((t) => t.kind === "Tag" && related(a, t.id));
}
export function score(a: Entry, start = 0, end = 7) {
  let n = ratings
    .slice(start, end)
    .map((k) => Number(a.fields[k]))
    .filter((v) => v >= 1 && v <= 10);
  return n.length ? (n.reduce((s, v) => s + v, 0) / n.length).toFixed(1) : "—";
}
export function seconds(t: string) {
  return /^([0-9]+:)?[0-5]?\d:[0-5]\d$/.test(t)
    ? t.split(":").reduce((s, v) => s * 60 + Number(v), 0)
    : NaN;
}
export function validate(a: Entry) {
  let f = a.fields;
  if (!a.title.trim()) return "A title is required";
  if (
    (f.Time && isNaN(seconds(f.Time))) ||
    (f.End && (isNaN(seconds(f.End)) || !(seconds(f.End) >= seconds(f.Time))))
  )
    return "Use mm:ss or hh:mm:ss and check the end time";
  if (
    ["Season", "Episode", "Total episodes", "Watched"].some(
      (k) => f[k] && !/^\d+$/.test(f[k]),
    )
  )
    return "Episode and season values must be whole numbers";
  if (
    a.kind === "Scorecard" &&
    ratings.some((k) => f[k] && !/^([1-9]|10)$/.test(f[k]))
  )
    return "Choose whole scores from 1 to 10";
  return "";
}
export function matches(
  a: Entry,
  all: Entry[],
  q: string,
  inc: string[],
  exclude: string[],
  any: boolean,
) {
  let ids = a.edges.map((e) => e[0]);
  return (
    (!inc.length ||
      (any
        ? inc.some((i) => ids.includes(i))
        : inc.every((i) => ids.includes(i)))) &&
    !exclude.some((i) => ids.includes(i)) &&
    [
      a.title,
      a.kind,
      ...Object.values(a.fields),
      ...all
        .filter((t) => ids.includes(t.id))
        .map((t) => t.title + " " + (t.fields.Aliases || "")),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  );
}
export function output(rows: Entry[], all: Entry[], clips = false) {
  let allowed = all.filter(
    (r) =>
      r.shared &&
      !r.archived &&
      !["Inbox", "Personal", "Draft"].includes(r.kind),
  );
  return rows
    .filter((a) => allowed.includes(a) && (!clips || a.kind === "Scene"))
    .map((a) => {
      let f = a.fields;
      let base = {
        Title: a.title,
        Anime:
          allowed.find((t) => t.kind === "Anime" && related(a, t.id))?.title ||
          "",
        Season: f.Season,
        Episode: f.Episode,
        Start: f.Time,
        End: f.End,
      };
      if (clips) return { ...base, Description: f.Note, Version: f.Version };
      let rest = Object.fromEntries(
        Object.entries(f).filter(
          ([k]) =>
            !/(image|private|personal notes|personal interpretation)/i.test(k),
        ),
      );
      return {
        ...rest,
        ...base,
        Type: a.kind,
        Links: allowed
          .filter((t) => related(a, t.id))
          .map((t) => t.title)
          .join(", "),
      };
    });
}
export const safe = (s: string) => (/^[\s]*[=+@-]/.test(s) ? "'" + s : s);
export const csv = (data: string[][]) =>
  data
    .map((r) =>
      r.map((v) => '"' + safe(v || "").replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
