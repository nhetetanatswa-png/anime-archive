import { createClient } from "@supabase/supabase-js";
import { blank, type Entry } from "./core";
import vocab from "./vocabulary.json";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const db = url && key ? createClient(url, key) : null;
export const demo =
  !url && !key &&
  (process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_ARCHIVE_DEMO === "true");
export function vocabulary() {
  return [
    ...Object.entries(vocab.tags).flatMap(([Category, ts]) =>
      ts.map((t) => blank("Tag", t, { Category })),
    ),
    ...Object.entries(vocab.terms).flatMap(([Category, ts]) =>
      ts.map((t) => blank("Glossary", t, { Category })),
    ),
  ];
}
function examples() {
  let list = vocabulary();
  let anime = [
    "Frieren: Beyond Journey’s End",
    "Death Note",
    "Vinland Saga",
  ].map((title, i) =>
    blank("Anime", title, {
      Image: "/art" + i + ".webp",
      Status: "Watching",
      Priority: "Assigned",
      Season: "1",
      Episode: ["12", "7", "16"][i],
      Watched: ["11", "6", "15"][i],
      "Total episodes": ["28", "37", "24"][i],
    }),
  );
  let notes = [
    "The weight of immortality",
    "Light’s shifting sense of justice",
    "The cost of revenge",
    "Silence as a storytelling device",
  ].map((title, i) =>
    blank(
      "Inbox",
      title,
      {
        Category: ["Observation", "Character", "Scene", "Question"][i],
        Time: "12:34",
        Episode: anime[i % 3].fields.Episode,
        Season: "1",
      },
      [
        anime[i % 3].id,
        list.find(
          (t) => t.title === ["Mortality", "Justice", "Revenge", "Grief"][i],
        )!.id,
      ],
    ),
  );
  let projects = [
    "The psychology of revenge",
    "When time changes everything",
  ].map((t, i) =>
    blank("Project", t, { Status: i ? "Planning" : "Researching" }, [
      anime[i ? 0 : 2].id,
    ]),
  );
  let records = [
    "Frieren",
    "Fern",
    "Himmel",
    "Light Yagami",
    "Ryuk",
    "Thorfinn",
    "Askeladd",
  ].map((t, i) =>
    blank("Character", t, {}, [anime[i < 3 ? 0 : i < 5 ? 1 : 2].id]),
  );
  let scenes = [
    "A promise remembered",
    "The passing seasons",
    "An unexpected discovery",
    "The notebook",
    "A storm at sea",
    "A quiet morning",
  ].map((t, i) =>
    blank(
      "Scene",
      t,
      {
        Episode: String(i + 1),
        Time: "02:14",
        End: "02:35",
        Note: "Illustrative reference · verify before use",
      },
      [anime[Math.floor(i / 2)].id, records[i].id, list[i].id],
    ),
  );
  let essays = [
    "When time changes everything",
    "Revenge and identity",
    "The limits of justice",
  ].map((t, i) => blank("Essay", t, {}, [anime[i].id]));
  return [
    ...notes,
    ...projects,
    ...anime,
    ...records,
    ...scenes,
    ...essays,
    ...list,
  ].map((r) => ({
    ...r,
    version: 1,
    shared: r.kind !== "Inbox",
    owner: "demo",
  }));
}
const local = "archive.dev.1";
export function check<T>(res: { error: { message: string } | null; data: T }) {
  if (res.error) throw Error(res.error.message);
  return res.data;
}
export async function read(): Promise<Entry[]> {
  if (demo) {
    if (!localStorage[local]) localStorage[local] = JSON.stringify(examples());
    return JSON.parse(localStorage[local]);
  }
  if (!db) throw Error("Configure Supabase first");
  let rows: Entry[] = [];
  for (let start = 0; ; start += 200) {
    let batch = check(
      await db
        .from("records")
        .select(
          "id,owner,version,kind,title,fields,modified,shared,archived,links!links_src_fkey(dst,relation)",
        )
        .order("modified", { ascending: false })
        .order("id")
        .range(start, start + 199),
    )!;
    rows.push(
      ...batch.map(
        ({ links, ...r }) =>
          ({
            ...r,
            edges: links.map((e: any) => [e.dst, e.relation]),
          }) as Entry,
      ),
    );
    if (batch.length < 200) return rows;
  }
}
export async function save(items: Entry[]) {
  if (db) {
    check(await db.rpc("save_batch", { items }));
    return;
  }
  if (!demo) throw Error("Offline");
  let rows = await read(),
    hist = JSON.parse(localStorage.historyDev || "{}");
  for (let a of items) {
    let old = rows.find((t) => t.id === a.id);
    if ((old?.version || 0) !== a.version) throw Error("Reload before editing");
    if (old) (hist[a.id] ??= []).unshift(old);
    rows = [
      {
        ...a,
        owner: "demo",
        version: a.version + 1,
        modified: new Date().toISOString(),
      },
      ...rows.filter((t) => t.id !== a.id),
    ];
  }
  localStorage[local] = JSON.stringify(rows);
  localStorage.historyDev = JSON.stringify(hist);
}
