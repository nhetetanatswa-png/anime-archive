import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { blank, matches, output, validate, score, csv } from "../app/core.ts";
test("filters, privacy, timestamps, ratings, CSV safety", () => {
  let t = blank("Tag", "Ambition"),
    u = blank("Tag", "Power"),
    s = blank("Scene", "Dream", { Time: "12:08", End: "12:07" }, [t.id, u.id]),
    n = blank("Personal", "secret");
  let all = [t, u, s, n];
  assert(matches(s, all, "ambition", [t.id, u.id], [], false));
  assert(!matches(s, all, "", [t.id], [u.id], false));
  assert(matches(s, all, "", [t.id, "missing"], [], true));
  assert(validate(s));
  s.fields.End = "12:09";
  assert(!validate(s));
  s.shared = true;
  assert.equal(output(all, all).length, 1);
  assert.equal(output(all, all)[0].Links, "");
  assert.equal(
    score(
      blank("Scorecard", "x", {
        Storytelling: "9",
        "Personal enjoyment": "1",
        "Emotional discomfort": "2",
      }),
    ),
    "9.0",
  );
  assert.equal(csv([["=3", 'a"b']]), '"\'=3","a""b"');
});
test("Postgres RLS and transactions", async () => {
  let pg = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    v = crypto.randomUUID();
  await pg.exec(`create schema auth;create role authenticated;create role anon; create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create schema storage;create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security; grant usage on schema auth,storage to authenticated;grant select,insert on storage.objects to authenticated;`);
  await pg.exec(
    readFileSync("supabase/migrations/202612160001_archive.sql", "utf8"),
  );
  await pg.exec(
    readFileSync("supabase/migrations/202612160002_access.sql", "utf8"),
  );
  await pg.exec(
    `insert into auth.users values('${a}'),('${b}'),('${v}');insert into members values('${a}','administrator'),('${b}','collaborator'),('${v}','viewer');set role authenticated;set test.uid='${a}'`,
  );
  let save = (...items) =>
    pg.query("select save_batch($1)", [JSON.stringify(items)]);
  let count = async (t) => (await pg.query("select * from " + t)).rows.length;
  let t = blank("Tag", "Loss"),
    r = blank("Inbox", "secret", { Image: a + "/hidden" }, [t.id]);
  t.shared = true;
  await save(t, r);
  await pg.exec(`insert into storage.objects values('research','${a}/hidden')`);
  assert.equal(await count("records"), 2);
  await assert.rejects(save({ ...r, version: 8 }));
  await save({ ...r, version: 1, title: "changed" });
  assert.equal(await count("revisions"), 1);
  await pg.exec(`set test.uid='${b}'`);
  for (let table of ["storage.objects", "links", "revisions"])
    assert.equal(await count(table), 0);
  assert.equal(await count("records"), 1);
  await assert.rejects(save({ ...r, version: 2 }));
  await save({ ...t, title: "Grief", version: 1 });
  await pg.exec(`set test.uid='${v}'`);
  await assert.rejects(save(blank("Scene", "bad")));
  await assert.rejects(save({ ...t, version: 2 }));
  await pg.exec(`set test.uid='${a}'`);
  await save({ ...r, version: 2, shared: true, kind: "Scene" });
  await pg.exec(`set test.uid='${v}'`);
  assert.equal(await count("storage.objects"), 1);
  assert.equal(await count("links"), 1);
  await assert.rejects(
    pg.query("select set_member($1,$2)", [b, "administrator"]),
  );
  await pg.exec(`set test.uid='${a}'`);
  let project = blank("Project", "sensitive");
  await save(project);
  await pg.query("select project_access($1,$2,true)", [project.id, v]);
  await pg.exec(`set test.uid='${v}'`);
  assert.equal(await count("search_archive('sensitive')"), 1);
  await pg.exec(`set test.uid='${b}'`);
  assert.equal(await count("search_archive('sensitive')"), 0);
  await pg.close();
});
