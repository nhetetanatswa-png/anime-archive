"use client";
import { useState, useEffect, useRef } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  LayoutDashboard,
  LibraryBig,
  Bookmark,
  Inbox,
  Users,
  Clapperboard,
  Quote,
  Images,
  Tags,
  Lightbulb,
  Folder,
  BookOpen,
  Link2,
  Settings,
  Search,
  Plus,
  Play,
  ChevronRight,
  Maximize,
  Menu,
  X,
  Upload,
  Download,
  Archive,
  Flower2,
  CalendarDays,
  ArrowUpRight,
  Zap,
  MonitorPlay,
  NotebookPen,
  Lock,
  Eye,
  Sun,
  Moon,
  Check,
  Clock,
  Star,
  PanelLeft,
  Sparkles,
} from "lucide-react";
import { db, demo, check, read, save, vocabulary } from "./store";
import {
  blank,
  kinds,
  type Entry,
  related,
  fields,
  categories,
  ratings,
  matches,
  score,
  seconds,
  validate,
  tags,
} from "./core";
import { Importer, download } from "./transfer";
const menu: [string, typeof Search, string?][] = [
  ["Dashboard", LayoutDashboard],
  ["Watchlist", Bookmark, "Anime"],
  ["Research Inbox", Inbox, "Inbox"],
  ["Anime Catalogue", LibraryBig, "Anime"],
  ["Characters", Users, "Character"],
  ["Scene Vault", Clapperboard, "Scene"],
  ["Dialogue", Quote, "Scene"],
  ["Art Library", Images, "Art"],
  ["Theme Explorer", Tags],
  ["Essay Lab", Lightbulb, "Essay"],
  ["Projects", Folder, "Project"],
  ["Glossary", BookOpen, "Glossary"],
  ["Sources", Link2, "Source"],
  ["More records", NotebookPen],
  ["Archived", Archive],
  ["Settings", Settings],
];
function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 44 44" width="38" height="38">
        {[0, 72, 144, 216, 288].map((v) => (
          <path
            key={v}
            transform={"rotate(" + v + " 22 22)"}
            d="M22 20Q8 10 19 1L22 5L25 1Q36 10 22 20"
            fill="#ff1493"
          />
        ))}
      </svg>
      Anime Archive
    </div>
  );
}
function Photo({ path }: { path?: string }) {
  const [src, set] = useState("");
  useEffect(() => {
    set("");
    if (!path) return;
    if (path.startsWith("/art") || path.startsWith("data:image/"))
      set((window as any).previewAssets?.[path] || path);
    else if (db)
      db.storage
        .from("research")
        .createSignedUrl(path, 600)
        .then(({ data }) => set(data?.signedUrl || ""));
  }, [path]);
  return <img src={src || "/spring.webp"} alt="" />;
}
function Auth() {
  let [email, E] = useState(""),
    [msg, M] = useState("");
  return (
    <div className="center">
      <section className="panel auth">
        <Logo />
        <h2>Private workspace</h2>
        {db ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              M("Sending…");
              let { error } = await db!.auth.signInWithOtp({
                email,
                options: {
                  shouldCreateUser: false,
                  emailRedirectTo: location.origin,
                },
              });
              M(error?.message || "Check your inbox for a sign-in link.");
            }}
          >
            <label>
              Invited email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => E(e.target.value)}
              />
            </label>
            <button className="primary">Send sign-in link</button>
            {msg}
          </form>
        ) : (
          <p>
            Connect Supabase to open this private archive. See the setup guide.
          </p>
        )}
      </section>
    </div>
  );
}
export default function Page() {
  let [user, U] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!db) {
      U(demo ? "demo" : "");
      return;
    }
    let { data } = db.auth.onAuthStateChange((_, session) =>
      U(session?.user.id || ""),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      {user === undefined ? (
        <div className="center">Opening archive…</div>
      ) : user ? (
        <Workspace key={user} uid={user} />
      ) : (
        <Auth />
      )}
    </MotionConfig>
  );
}
type Session = { show: string; season: string; episode: string; draft?: Entry };
function Workspace({ uid }: { uid: string }) {
  let [rows, R] = useState<Entry[]>([]),
    [role, Role] = useState(""),
    [page, P] = useState("Dashboard"),
    [modal, M] = useState(""),
    [open, O] = useState(false),
    [focus, F] = useState(false),
    [dark, D] = useState(false),
    [q, Q] = useState(""),
    [inc, I] = useState<string[]>([]),
    [exc, E] = useState<string[]>([]),
    [any, A] = useState(false),
    [type, T] = useState(""),
    [filter, B] = useState<Record<string, string>>({}),
    [draft, H] = useState<Entry>(),
    [session, S] = useState<Session>({ show: "", season: "1", episode: "1" }),
    [error, Err] = useState(""),
    [notice, N] = useState(""),
    [busy, L] = useState(false),
    [history, V] = useState<Entry[]>([]),
    [term, J] = useState(""),
    [link, W] = useState(""),
    [sort, Y] = useState("Recent"),
    [file, G] = useState<File>(),
    [watch, Z] = useState(false),
    [ready, Ready] = useState(false),
    [spring, Spring] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    pending = useRef(Promise.resolve());
  function fail(e: unknown) {
    Err(e instanceof Error ? e.message : String(e));
  }
  useEffect(() => {
    (async () => {
      let state: Session | undefined;
      if (db) {
        let member = check(
          await db.from("members").select("role").maybeSingle(),
        );
        if (!member)
          throw Error("Membership required. Ask the administrator for access.");
        Role(member.role);
        state = check(
          await db.from("workspace_state").select("data").maybeSingle(),
        )?.data;
      } else {
        Role("administrator");
        state = JSON.parse(localStorage.currentDev || "null");
      }
      let all = await read();
      R(all);
      if (state) {
        S({ ...state, draft: undefined });
        if (!state.draft?.version || all.some((a) => a.id === state.draft!.id))
          H(state.draft);
      }
      let target = all.find((a) => a.id === location.hash.slice(1));
      if (target) start(target, false, true);
      else if (!state) {
        let a = all.find((x) => x.kind === "Anime" && !x.archived);
        if (a)
          S({
            show: a.id,
            season: a.fields.Season || "1",
            episode: a.fields.Episode || "1",
          });
      }
      Ready(true);
    })().catch(fail);
  }, []);
  let [recipient, Recipient] = useState(""),
    [newRole, setNewRole] = useState("viewer");
  let [merge, setMerge] = useState("");
  async function mergeTags(from: Entry) {
    let to = live.find((t) => t.id === merge);
    if (
      !to ||
      to.id === from.id ||
      !confirm(
        "Move visible references to " +
          to.title +
          " and archive " +
          from.title +
          "?",
      )
    )
      return;
    let changed = rows
      .filter((a) => related(a, from.id) && a.id !== from.id)
      .map((a) => ({
        ...a,
        edges: a.edges
          .filter(
            (e) => e[0] !== from.id || (!related(a, to.id) && a.id !== to.id),
          )
          .map(([id, r]): [string, string] => [id === from.id ? to.id : id, r]),
      }));
    await commit([...changed, { ...from, archived: true }]);
    setMerge("");
  }
  let [hits, setHits] = useState<string[]>([]);
  useEffect(() => {
    setHits([]);
    if (!db || !q.trim()) return;
    let active = true,
      timer = setTimeout(async () => {
        let response = await db!.rpc("search_archive", { words: q });
        if (active && !response.error) setHits(response.data || []);
      }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q]);
  let write = !!role && role !== "viewer";
  useEffect(() => {
    if (!ready || !write) return;
    let data = {
      ...session,
      draft:
        draft && (!draft.owner || draft.owner === uid || draft.shared)
          ? draft
          : undefined,
    };
    pending.current = pending.current
      .then(async () => {
        if (db)
          check(await db.from("workspace_state").upsert({ owner: uid, data }));
        else localStorage.currentDev = JSON.stringify(data);
      })
      .catch(fail);
  }, [draft, session, ready, write]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!notice) return;
    let id = setTimeout(() => N(""), 3000);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("#search")?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  let live = rows.filter((a) => !a.archived),
    of = (kind: string) => live.filter((a) => a.kind === kind),
    anime = of("Anime"),
    inbox = of("Inbox"),
    projects = of("Project"),
    topics = of("Tag"),
    current = anime.find((a) => a.id === session.show) || anime[0],
    showFor = (a: Entry) => anime.find((t) => related(a, t.id)),
    nav = menu.find((m) => m[0] === page),
    home = page === "Dashboard";
  function reset() {
    Q("");
    I([]);
    E([]);
    T("");
    B({});
    A(false);
  }
  function go(p: string) {
    reset();
    P(p);
    O(false);
    M("");
    F(false);
    window.scrollTo(0, 0);
  }
  function close() {
    if (
      draft &&
      (!write ||
        (!draft.version &&
          draft.kind === "Inbox" &&
          !draft.fields.Note &&
          !draft.fields.Time &&
          !draft.title) ||
        JSON.stringify(rows.find((a) => a.id === draft.id)) ===
          JSON.stringify(draft))
    )
      H(undefined);
    M("");
    Err("");
    Z(false);
  }
  function start(a: Entry, w = false, replace = false) {
    if (
      draft &&
      draft.id !== a.id &&
      write &&
      JSON.stringify(rows.find((r) => r.id === draft.id)) !==
        JSON.stringify(draft) &&
      !confirm("Replace the unfinished draft? Cancel to keep it.")
    )
      return;
    H(a);
    dialog.current?.scrollTo(0, 0);
    V([]);
    J("");
    W("");
    Z(w);
    G(undefined);
    M("edit");
    Err("");
    O(false);
  }
  function capture(a = current, w = false, again = false) {
    let same = session.show === a?.id,
      s = a?.fields || {},
      season = same ? session.season : s.Season || "1",
      episode = same ? session.episode : s.Episode || "1";
    let item = blank(
      "Inbox",
      "",
      { Category: "Observation", Season: season, Episode: episode },
      a ? [a.id] : [],
    );
    if (
      draft?.kind === "Inbox" &&
      !again &&
      (!w || (a && related(draft, a.id)))
    ) {
      start(draft, w);
      return;
    }
    start(item, w, again);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    L(true);
    Err("");
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      L(false);
    }
  }
  async function commit(items: Entry[], more = false) {
    await run(async () => {
      for (let a of items) {
        let err = validate(a);
        if (err) throw Error(err);
      }
      await save(items);
      R(await read());
      N(
        items.length > 1
          ? "Saved " + items.length + " records"
          : "Saved to " +
              (items[0].kind === "Inbox" ? "Research Inbox" : "archive"),
      );
      if (modal === "edit") H(undefined);
      if (more) capture(current, watch, true);
      else close();
    });
  }
  function change(k: string, v: string) {
    if (draft) H({ ...draft, fields: { ...draft.fields, [k]: v } });
  }
  function toggle(a: Entry) {
    if (draft)
      H({
        ...draft,
        edges: related(draft, a.id)
          ? draft.edges.filter((e) => e[0] !== a.id)
          : [...draft.edges, [a.id, a.kind === "Tag" ? "Explicit" : "Related"]],
      });
  }
  let d = draft,
    editable =
      write &&
      (!d?.owner || uid === d.owner || rows.find((a) => a.id === d.id)?.shared),
    f = d?.fields || {},
    quick = d?.kind === "Inbox";
  useEffect(() => {
    if (!quick || !d) return;
    let a = showFor(d);
    if (a)
      S({ show: a.id, season: f.Season || "1", episode: f.Episode || "1" });
  }, [d]);
  async function submit(more = false) {
    if (!d) return;
    let a = {
      ...d,
      fields: { ...f },
      title:
        d.title.trim() ||
        (quick
          ? f.Note?.trim().slice(0, 72) || f.Category || "Observation"
          : ""),
    };
    if (validate(a)) {
      Err(validate(a));
      return;
    }
    if (file) {
      if (file.size > 8388608) {
        Err("Image size limit is 8 MB");
        return;
      }
      try {
        L(true);
        if (db) {
          let path = uid + "/" + crypto.randomUUID();
          check(await db.storage.from("research").upload(path, file));
          a.fields.Image = path;
        } else
          a.fields.Image = await new Promise<string>((res, rej) => {
            let r = new FileReader();
            r.onload = () => res(String(r.result));
            r.onerror = rej;
            r.readAsDataURL(file);
          });
      } catch (e) {
        fail(e);
        return;
      } finally {
        L(false);
      }
    }
    await commit([a], more);
  }
  let result = (
    page === "Archived" ? rows.filter((a) => a.archived) : live
  ).filter(
    (a) =>
      (!nav?.[2] || a.kind === nav[2]) &&
      (page !== "Dialogue" || a.fields.Dialogue) &&
      (page !== "Watchlist" || a.fields.Status !== "Completed") &&
      (!type || a.kind === type) &&
      Object.entries(filter).every(
        ([k, v]) =>
          !v ||
          (k === "Linked"
            ? related(a, v) ||
              a.id === v ||
              !!live.find((t) => t.id === v && related(t, a.id))
            : k === "Contributor"
              ? a.owner === v
              : k === "Minimum rating"
                ? Number(score(a)) >= Number(v)
                : k === "Maximum rating"
                  ? Number(score(a)) <= Number(v)
                  : k === "Modified"
                    ? a.modified?.startsWith(v)
                    : a.fields[k]?.toLowerCase() === v.toLowerCase()),
      ) &&
      matches(a, live, hits.includes(a.id) ? "" : q, inc, exc, any),
  );
  if (sort === "Title") result.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "Rating")
    result.sort((a, b) => (+score(b) || 0) - (+score(a) || 0));
  function chip(t: Entry) {
    return (
      <button
        key={t.id}
        className="chip"
        onClick={() => {
          go("Theme Explorer");
          I([t.id]);
        }}
      >
        {t.title}
      </button>
    );
  }
  let headline = (title: string, to: string, Icon: typeof Inbox) => (
    <div className="between">
      <h2>
        <Icon />
        {title}
      </h2>
      <button className="text" onClick={() => go(to)}>
        View all <ChevronRight />
      </button>
    </div>
  );
  function mini(a: Entry, i: number) {
    let show = showFor(a),
      Icon = [NotebookPen, Users, Clapperboard, Lightbulb][i % 4];
    return (
      <button key={a.id} className="mini" onClick={() => start(a)}>
        <span className={"tile t" + (i % 4)}>
          <Icon />
        </span>
        <span className="grow">
          <strong>{a.title}</strong>
          <small>
            {[
              show?.title,
              a.fields.Episode && "Ep. " + a.fields.Episode,
              a.fields.Time || a.fields.Status || a.kind,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <ChevronRight />
      </button>
    );
  }
  function card(a: Entry) {
    let f = a.fields,
      ep = session.show === a.id ? session.episode : f.Episode || "1",
      total = +f["Total episodes"],
      watched = +f.Watched || 0;
    return (
      <div className="show" key={a.id}>
        <button aria-label={"Open " + a.title} onClick={() => start(a)}>
          <Photo path={f.Image} />
        </button>
        <button className="grow" onClick={() => start(a)}>
          <strong>{a.title}</strong>
          <small>
            Season {a.id === session.show ? session.season : f.Season || 1} ·
            Episode {ep}
            {total ? " of " + total : ""}
          </small>
          <progress value={watched} max={total || 1} />
        </button>
        {write && (
          <button
            className="play"
            aria-label={"Watch " + a.title}
            onClick={() => capture(a, true)}
          >
            <Play fill="currentColor" />
          </button>
        )}
      </div>
    );
  }
  let watching = anime.filter(
    (a) =>
      ["Assigned", "Watching"].includes(a.fields.Status) ||
      a.fields.Priority === "Assigned",
  );
  let stats: [string, string, typeof Inbox, number][] = [
    ["Anime", "Anime Catalogue", LibraryBig, anime.length],
    ["Scenes", "Scene Vault", Clapperboard, of("Scene").length],
    ["Characters", "Characters", Users, of("Character").length],
    ["Essay ideas", "Essay Lab", Lightbulb, of("Essay").length],
  ];
  let alert = error ? (
    <div role="alert">
      {error}
      <button onClick={() => Err("")}>
        <X />
      </button>
    </div>
  ) : null;
  let options = (list: string[]) =>
    list.map((x) => <option key={x}>{x}</option>);
  let add = (kind: string) =>
    start(
      blank(
        kind,
        "",
        kind === "Anime"
          ? { Status: "Assigned", Season: "1", Episode: "1" }
          : {},
      ),
    );
  let tagInput = (t: Entry, included: boolean) => (
    <button
      key={t.id}
      className={
        "chip " + (inc.includes(t.id) ? "on" : exc.includes(t.id) ? "off" : "")
      }
      onClick={() => {
        if (included) {
          E(exc.filter((x) => x !== t.id));
          I(
            inc.includes(t.id) ? inc.filter((x) => x !== t.id) : [...inc, t.id],
          );
        } else {
          I(inc.filter((x) => x !== t.id));
          E(
            exc.includes(t.id) ? exc.filter((x) => x !== t.id) : [...exc, t.id],
          );
        }
      }}
    >
      {t.title}
    </button>
  );
  return (
    <div
      className={
        "app " +
        (focus ? "focus " : "") +
        (dark ? "dark " : "") +
        (spring ? "spring " : "")
      }
    >
      <div className="sky" />
      {!focus &&
        Array.from({ length: 14 }, (_, i) => (
          <i
            className="petal"
            key={i}
            style={{
              left: i * 7 + "%",
              animationDelay: -i * 2.7 + "s",
              animationDuration: 14 + (i % 5) * 4 + "s",
            }}
          />
        ))}
      {open && (
        <button
          aria-label="Close navigation"
          className="shade"
          onClick={() => O(false)}
        />
      )}
      <aside className={open ? "visible" : ""}>
        <Logo />
        <nav>
          {menu.map(([p, Icon], i) => (
            <div key={p}>
              {[0, 3, 9, 14].includes(i) && (
                <small>
                  {
                    (
                      {
                        0: "Workspace",
                        3: "Research",
                        9: "Production",
                        14: "Manage",
                      } as Record<number, string>
                    )[i]
                  }
                </small>
              )}
              <button
                className={p === page ? "active" : ""}
                onClick={() => go(p)}
              >
                <Icon />
                {p}
                {i === 2 && <b>{inbox.length}</b>}
              </button>
            </div>
          ))}
        </nav>
        <div className="account">
          <img src="/art3.webp" alt="" />
          <div>
            <strong>{demo ? "Yuki" : role || "Member"}</strong>
            <small>{demo ? "Local preview" : "Private workspace"}</small>
          </div>
          <button aria-label="Settings" onClick={() => go("Settings")}>
            <Settings />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile glass"
            aria-label="Menu"
            onClick={() => O(true)}
          >
            <Menu />
          </button>
          <div className="search glass">
            <Search />
            <input
              id="search"
              value={q}
              placeholder="Search your archive…"
              onChange={(e) => {
                if (page !== "Search") {
                  reset();
                  P("Search");
                }
                Q(e.target.value);
              }}
            />
            <kbd>⌘ K</kbd>
          </div>
          <button
            className="glass"
            aria-label="Toggle theme"
            onClick={() => D(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="glass"
            title="Focus mode"
            aria-label="Focus mode"
            onClick={() => F(!focus)}
          >
            <Maximize />
          </button>
          {!home && write && (
            <button className="primary" onClick={() => capture()}>
              <Zap /> <span>Quick Capture</span>
            </button>
          )}
        </header>
        {!modal && alert}
        {notice && !modal && <output>{notice}</output>}
        {!ready ? (
          <section className="panel">
            {error ? (
              <button onClick={() => db?.auth.signOut()}>Sign out</button>
            ) : (
              "Loading research…"
            )}
          </section>
        ) : (
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {home ? (
              <>
                <div className="hero">
                  <div className="date">
                    <CalendarDays />
                    {new Date().toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                  <h1>
                    Welcome back{demo ? ", Yuki" : ""}
                    <span>.</span>
                  </h1>
                  <p>
                    {inbox.length
                      ? "You have " +
                        inbox.length +
                        " capture" +
                        (inbox.length === 1 ? "" : "s") +
                        " waiting in your research inbox."
                      : "Your research workspace is ready."}
                  </p>
                  {write && (
                    <div className="row">
                      <button className="primary" onClick={() => capture()}>
                        <Zap fill="currentColor" />
                        Quick Capture
                      </button>
                      <button
                        className="glass"
                        onClick={() =>
                          current ? capture(current, true) : add("Anime")
                        }
                      >
                        <Play fill="currentColor" />
                        {current ? "Watch Mode" : "Add anime"}
                      </button>
                    </div>
                  )}
                  {d && write && (
                    <button className="glass resume" onClick={() => start(d)}>
                      Resume draft · {d.kind}
                    </button>
                  )}
                </div>
                <div className="stats">
                  {stats.map(([label, p, Icon, count], i) => (
                    <button key={p} className="panel" onClick={() => go(p)}>
                      <span className={"tile t" + i}>
                        <Icon />
                      </span>
                      <span>
                        <strong>{count}</strong>
                        <small>{label}</small>
                      </span>
                      <ArrowUpRight />
                    </button>
                  ))}
                </div>
                <div className="columns">
                  <section className="panel">
                    {headline("Continue watching", "Watchlist", MonitorPlay)}
                    {(watching.length ? watching : anime).slice(0, 3).map(card)}
                    {!anime.length && write && (
                      <button onClick={() => add("Anime")}>
                        <Plus />
                        Add your first anime
                      </button>
                    )}
                  </section>
                  <section className="panel">
                    {headline("Research Inbox", "Research Inbox", Inbox)}
                    {inbox.slice(0, 4).map(mini)}
                    {!inbox.length && <p>New observations will appear here.</p>}
                  </section>
                  <section className="panel">
                    {headline("Active projects", "Projects", Folder)}
                    {projects
                      .filter((a) => a.fields.Status !== "Completed")
                      .slice(0, 4)
                      .map(mini)}
                    {!projects.length && (
                      <p>Plan your next video essay here.</p>
                    )}
                  </section>
                  <section className="panel">
                    {headline("Recent activity", "More records", Clock)}
                    {live
                      .filter((a) => a.modified)
                      .slice(0, 4)
                      .map(mini)}
                  </section>
                </div>
              </>
            ) : page === "Settings" ? (
              <section className="panel stack">
                <h2>Workspace settings</h2>
                {db && <p>Your member ID · {uid}</p>}
                {db && role === "administrator" && (
                  <details>
                    <summary>Member access</summary>
                    <p>
                      Invite the person in Supabase Auth first. Enter their user
                      ID to activate or change membership.
                    </p>
                    <input
                      aria-label="Member UUID"
                      placeholder="Member UUID"
                      value={recipient}
                      onChange={(e) => Recipient(e.target.value)}
                    />
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                    >
                      {options(["viewer", "collaborator", "administrator"])}
                    </select>
                    <button
                      onClick={() =>
                        run(async () => {
                          check(
                            await db!.rpc("set_member", {
                              member_id: recipient,
                              new_role: newRole,
                            }),
                          );
                          N("Membership updated");
                        })
                      }
                    >
                      Apply role
                    </button>
                  </details>
                )}
                <p>
                  {demo
                    ? "Development preview · saved only in this browser. Use sample data only."
                    : "Signed in · " + role}
                </p>
                <button onClick={() => Spring(!spring)}>
                  Switch to {spring ? "sunset" : "spring"} artwork
                </button>
                {write && (
                  <button onClick={() => M("import")}>
                    <Upload />
                    Import Excel
                  </button>
                )}
                {role === "administrator" && !topics.length && (
                  <button
                    onClick={() =>
                      commit(vocabulary().map((a) => ({ ...a, shared: true })))
                    }
                  >
                    Install shared tag & glossary vocabulary
                  </button>
                )}
                {db && (
                  <button onClick={() => db?.auth.signOut()}>Sign out</button>
                )}
              </section>
            ) : (
              <section className="panel stack">
                <div className="between">
                  <h2>{page}</h2>
                  <div className="row">
                    {write && (
                      <>
                        <button
                          aria-label="Import Excel"
                          onClick={() => M("import")}
                        >
                          <Upload />
                        </button>
                        <button aria-label="Export" onClick={() => M("export")}>
                          <Download />
                        </button>
                        <button
                          className="primary"
                          onClick={() =>
                            add(
                              nav?.[2] ||
                                type ||
                                (page === "Theme Explorer"
                                  ? "Tag"
                                  : "Observation"),
                            )
                          }
                        >
                          <Plus />
                          New
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="row wrap">
                  {!nav?.[2] && (
                    <select
                      aria-label="Record type"
                      value={type}
                      onChange={(e) => T(e.target.value)}
                    >
                      <option value="">All types</option>
                      {options(kinds)}
                    </select>
                  )}
                  <select
                    aria-label="Linked record"
                    value={filter.Linked || ""}
                    onChange={(e) => B({ ...filter, Linked: e.target.value })}
                  >
                    <option value="">Anime, character or project</option>
                    {live
                      .filter((a) =>
                        ["Anime", "Character", "Project"].includes(a.kind),
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label="Sort"
                    value={sort}
                    onChange={(e) => Y(e.target.value)}
                  >
                    {options(["Recent", "Title", "Rating"])}
                  </select>
                  <button onClick={reset}>Clear filters</button>
                </div>
                <details open={page === "Theme Explorer"}>
                  <summary>
                    Tags & filters · {inc.length + exc.length} selected
                  </summary>
                  <div className="row wrap">
                    <button
                      className={!any ? "on" : ""}
                      onClick={() => A(false)}
                    >
                      Match all
                    </button>
                    <button className={any ? "on" : ""} onClick={() => A(true)}>
                      Match any
                    </button>
                  </div>
                  <div className="scroll wrap">
                    {topics.map((t) => tagInput(t, true))}
                  </div>
                  <details>
                    <summary>Exclude tags</summary>
                    <div className="scroll wrap">
                      {topics.map((t) => tagInput(t, false))}
                    </div>
                  </details>
                  <div className="grid2">
                    {[
                      "Episode",
                      "Season",
                      "Genre",
                      "Archetypes",
                      "Tone",
                      "Clip type",
                      "Visual category",
                      "Category",
                      "Status",
                      "Verification",
                      "Contributor",
                      "Modified",
                      "Minimum rating",
                      "Maximum rating",
                    ].map((k) => (
                      <label key={k}>
                        {k}
                        <input
                          type={k === "Modified" ? "date" : "text"}
                          value={filter[k] || ""}
                          onChange={(e) =>
                            B({ ...filter, [k]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                  </div>
                </details>
                <p>{result.length} matching records</p>
                <div className={page === "Art Library" ? "grid2" : ""}>
                  {result.map((a) =>
                    page === "Watchlist" ? (
                      card(a)
                    ) : (
                      <div className="record" key={a.id}>
                        <button className="grow" onClick={() => start(a)}>
                          {a.fields.Image && <Photo path={a.fields.Image} />}
                          <small>
                            {[
                              a.kind,
                              showFor(a)?.title,
                              a.fields.Category,
                              a.fields.Time,
                              a.shared ? "Shared" : "Private",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                          <strong>
                            {page === "Dialogue" ? a.fields.Dialogue : a.title}
                          </strong>
                          <p>
                            {a.kind === "Scorecard"
                              ? "Critical " +
                                score(a) +
                                " · Production " +
                                score(a, 9, 11)
                              : a.fields.Note ||
                                a.fields.Definition ||
                                a.fields.Thesis ||
                                a.fields.Synopsis ||
                                a.fields.Deadline}
                          </p>
                        </button>
                        <div className="wrap">{tags(a, live).map(chip)}</div>
                      </div>
                    ),
                  )}
                </div>
              </section>
            )}
          </motion.div>
        )}
      </main>
      <dialog
        ref={dialog}
        onCancel={close}
        className={(watch ? "watch " : "") + "panel"}
      >
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {modal === "import" ? (
          <Importer all={rows} submit={(items) => commit(items)} />
        ) : modal === "export" ? (
          <>
            <h2>Export findings</h2>
            <p>
              Only shared results in the current view are included. PDF opens
              the print dialog.
            </p>
            {["pdf", "docx", "xlsx", "csv", "md", "clips"].map((x) => (
              <button
                key={x}
                onClick={() =>
                  run(async () => {
                    const fresh = await read();
                    const currentRows = fresh.filter((a) => !a.archived);
                    const subset = result
                      .map((old) =>
                        currentRows.find(
                          (a) => a.id === old.id && a.version === old.version,
                        ),
                      )
                      .filter((a): a is Entry => !!a);
                    await download(x, subset, currentRows);
                  })
                }
              >
                <Download />
                {x === "clips" ? "Timestamped clips" : x.toUpperCase()}
              </button>
            ))}
          </>
        ) : (
          d && (
            <>
              <h2>
                {quick ? (
                  <>
                    <Zap />
                    {watch ? "Watch Mode" : "Quick Capture"}
                  </>
                ) : (
                  d.kind
                )}
              </h2>
              {d.version > 0 && (
                <details>
                  <summary>Record actions</summary>
                  <small>
                    Contributor · {d.owner} · v{d.version}
                  </small>
                  <button
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(
                          location.origin + "/#" + d.id,
                        );
                        N("Link copied · requires access");
                      })
                    }
                  >
                    Copy private link
                  </button>
                  {write && (
                    <div className="wrap">
                      <button
                        onClick={() =>
                          start(blank("Personal", "", {}, [d.id]), false, true)
                        }
                      >
                        Add private note
                      </button>
                      {d.shared && (
                        <button
                          onClick={() =>
                            start(blank("Comment", "", {}, [d.id]), false, true)
                          }
                        >
                          Add comment
                        </button>
                      )}
                      {d.kind === "Essay" && (
                        <button
                          onClick={() =>
                            start(
                              blank(
                                "Project",
                                d.title,
                                { Status: "Planning" },
                                [d.id],
                              ),
                              false,
                              true,
                            )
                          }
                        >
                          Create linked project
                        </button>
                      )}
                    </div>
                  )}
                  {db &&
                    d.owner === uid &&
                    d.kind === "Project" &&
                    !d.shared && (
                      <>
                        <p>
                          Give one member read access to this project. Linked
                          private materials remain private.
                        </p>
                        <input
                          placeholder="Member UUID"
                          value={recipient}
                          onChange={(e) => Recipient(e.target.value)}
                        />
                        {[true, false].map((enabled) => (
                          <button
                            key={String(enabled)}
                            onClick={() =>
                              run(async () => {
                                check(
                                  await db!.rpc("project_access", {
                                    project: d.id,
                                    member_id: recipient,
                                    enabled,
                                  }),
                                );
                                N("Project access updated");
                              })
                            }
                          >
                            {enabled ? "Grant access" : "Revoke access"}
                          </button>
                        ))}
                      </>
                    )}
                </details>
              )}
              <fieldset disabled={!editable || busy}>
                {!quick && (
                  <>
                    <label>
                      Title
                      <input
                        value={d.title}
                        onChange={(e) => H({ ...d, title: e.target.value })}
                      />
                    </label>
                    <label>
                      Record type
                      <select
                        disabled={d.kind === "Personal"}
                        value={d.kind}
                        onChange={(e) =>
                          H({ ...d, kind: e.target.value, shared: false })
                        }
                      >
                        {options(kinds)}
                      </select>
                    </label>
                  </>
                )}
                {d.kind !== "Anime" && (
                  <label>
                    Anime
                    <select
                      value={showFor(d)?.id || ""}
                      onChange={(e) => {
                        let a = anime.find((t) => t.id === e.target.value);
                        H({
                          ...d,
                          fields: {
                            ...f,
                            Season: a?.fields.Season || "1",
                            Episode: a?.fields.Episode || "1",
                          },
                          edges: [
                            ...d.edges.filter(
                              (x) => !anime.some((t) => t.id === x[0]),
                            ),
                            ...(a
                              ? [[a.id, "Related"] as [string, string]]
                              : []),
                          ],
                        });
                      }}
                    >
                      <option value="">No anime selected</option>
                      {anime.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="grid3">
                  {["Season", "Episode", "Time"].map((k) => (
                    <label key={k}>
                      {k === "Time" ? "Timestamp" : k}
                      <input
                        placeholder={k === "Time" ? "00:00:00" : "1"}
                        inputMode={k === "Time" ? "text" : "numeric"}
                        value={f[k] || ""}
                        onChange={(e) => change(k, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                {quick && (
                  <div className="wrap">
                    {categories.map((k) => (
                      <button
                        key={k}
                        className={f.Category === k ? "on" : ""}
                        onClick={() => change("Category", k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                )}
                {watch && (
                  <button
                    onClick={() =>
                      H({
                        ...d,
                        fields: {
                          ...f,
                          Time: "",
                          Episode: String(Number(f.Episode || 1) + 1),
                        },
                      })
                    }
                  >
                    Next episode <ChevronRight />
                  </button>
                )}
                {!categories.includes(f.Category) || !quick ? (
                  <label>
                    Category
                    <input
                      list="custom"
                      value={f.Category || ""}
                      onChange={(e) => change("Category", e.target.value)}
                    />
                    <datalist id="custom">
                      {options(
                        Array.from(
                          new Set(
                            live.map((a) => a.fields.Category).filter(Boolean),
                          ),
                        ),
                      )}
                    </datalist>
                  </label>
                ) : (
                  <button
                    className="text"
                    onClick={() => change("Category", "")}
                  >
                    Custom category
                  </button>
                )}
                {d.kind === "Anime" && Number(f["Total episodes"]) > 0 && (
                  <details>
                    <summary>
                      Episode checklist · {f.Watched || 0} watched
                    </summary>
                    <div className="wrap">
                      {Array.from(
                        { length: Math.min(3000, Number(f["Total episodes"])) },
                        (_, idx) => {
                          let n = String(idx + 1),
                            done = new Set(
                              f.CompletedEpisodes !== undefined
                                ? f.CompletedEpisodes.split(",").filter(Boolean)
                                : Array.from(
                                    {
                                      length: Math.min(
                                        3000,
                                        Number(f.Watched || 0),
                                      ),
                                    },
                                    (_, i) => String(i + 1),
                                  ),
                            );
                          return (
                            <button
                              key={n}
                              className={done.has(n) ? "on" : ""}
                              onClick={() => {
                                if (done.has(n)) done.delete(n);
                                else done.add(n);
                                H({
                                  ...d,
                                  fields: {
                                    ...f,
                                    Watched: String(done.size),
                                    CompletedEpisodes: [...done].join(","),
                                  },
                                });
                              }}
                            >
                              {n}
                            </button>
                          );
                        },
                      )}
                    </div>
                  </details>
                )}
                {d.kind === "Project" && (
                  <details>
                    <summary>
                      Production checklist ·{" "}
                      {(f.Milestones || "").split("|").filter(Boolean).length}
                      /12
                    </summary>
                    {[
                      "Brief",
                      "Central argument",
                      "Supporting arguments",
                      "Counterarguments",
                      "Character studies",
                      "Clip shortlist",
                      "Research sources",
                      "Mood board",
                      "Thumbnail",
                      "Illustration",
                      "Review",
                      "Handover",
                    ].map((k) => {
                      let done = (f.Milestones || "")
                        .split("|")
                        .filter(Boolean);
                      return (
                        <label key={k} className="row">
                          <input
                            type="checkbox"
                            checked={done.includes(k)}
                            onChange={() =>
                              change(
                                "Milestones",
                                (done.includes(k)
                                  ? done.filter((t) => t !== k)
                                  : [...done, k]
                                ).join("|"),
                              )
                            }
                          />
                          {k}
                        </label>
                      );
                    })}
                  </details>
                )}
                <label>
                  {quick ? "Observation" : "Notes"}
                  <textarea
                    placeholder="What caught your attention?"
                    value={f.Note || ""}
                    onChange={(e) => change("Note", e.target.value)}
                  />
                </label>
                {!quick && (
                  <details open={d.kind === "Scorecard"}>
                    <summary>{d.kind} details</summary>
                    {d.kind === "Scorecard" && (
                      <h3>
                        Critical {score(d)} · Production {score(d, 9, 11)}
                      </h3>
                    )}
                    {f.End && (
                      <p>
                        Duration · {seconds(f.End) - seconds(f.Time)} seconds
                      </p>
                    )}
                    <div className="grid2">
                      {Array.from(
                        new Set([
                          ...fields[d.kind].split("|"),
                          ...Object.keys(f).filter(
                            (k) =>
                              ![
                                "CompletedEpisodes",
                                "Milestones",
                                "Season",
                                "Episode",
                                "Time",
                                "Image",
                                "Note",
                                "Category",
                                "Verification",
                                "Evidence",
                                "Interpretation",
                              ].includes(k),
                          ),
                        ]),
                      )
                        .filter(Boolean)
                        .map((k) => (
                          <label key={k}>
                            {k}
                            {d.kind === "Scorecard" && ratings.includes(k) ? (
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={f[k] || ""}
                                onChange={(e) => change(k, e.target.value)}
                              />
                            ) : k === "Status" && d.kind === "Anime" ? (
                              <select
                                value={f.Status || ""}
                                onChange={(e) => change(k, e.target.value)}
                              >
                                {options([
                                  "",
                                  "Assigned",
                                  "Watching",
                                  "Paused",
                                  "Completed",
                                  "Dropped",
                                ])}
                              </select>
                            ) : (
                              <textarea
                                rows={2}
                                value={f[k] || ""}
                                onChange={(e) => change(k, e.target.value)}
                              />
                            )}
                          </label>
                        ))}
                    </div>
                  </details>
                )}
                <details>
                  <summary>Evidence & interpretation</summary>
                  <label>
                    Verification
                    <select
                      value={f.Verification || "Draft"}
                      onChange={(e) => change("Verification", e.target.value)}
                    >
                      {options(["Draft", "Verified", "Approved"])}
                    </select>
                  </label>
                  {["Evidence", "Interpretation"].map((k) => (
                    <label key={k}>
                      {k}
                      <textarea
                        value={f[k] || ""}
                        onChange={(e) => change(k, e.target.value)}
                      />
                    </label>
                  ))}
                </details>
                <label>
                  Tags
                  <input
                    placeholder="Search or create a tag"
                    value={term}
                    onChange={(e) => J(e.target.value)}
                  />
                </label>
                <div className="wrap">
                  {[
                    ...tags(d, topics),
                    ...topics
                      .filter(
                        (t) =>
                          !related(d, t.id) &&
                          t.title.toLowerCase().includes(term.toLowerCase()),
                      )
                      .slice(0, 7),
                  ].map((t) => (
                    <button
                      className={"chip " + (related(d, t.id) ? "on" : "")}
                      key={t.id}
                      onClick={() => {
                        toggle(t);
                        J("");
                      }}
                    >
                      {t.title}
                    </button>
                  ))}
                  {term.trim() &&
                    !topics.some(
                      (t) =>
                        t.title.toLowerCase() === term.trim().toLowerCase(),
                    ) && (
                      <button
                        onClick={() =>
                          run(async () => {
                            let t = blank("Tag", term.trim());
                            await save([t]);
                            R(await read());
                            toggle(t);
                            J("");
                          })
                        }
                      >
                        + {term}
                      </button>
                    )}
                </div>
                {tags(d, topics).length > 0 && (
                  <details>
                    <summary>Theme interpretation</summary>
                    {tags(d, topics).map((t) => (
                      <label key={t.id}>
                        {t.title}
                        <select
                          value={d.edges.find((e) => e[0] === t.id)?.[1]}
                          onChange={(e) =>
                            H({
                              ...d,
                              edges: d.edges.map((x) =>
                                x[0] === t.id ? [t.id, e.target.value] : x,
                              ),
                            })
                          }
                        >
                          {options([
                            "Explicit",
                            "Implied",
                            "Personal interpretation",
                            "Related",
                          ])}
                        </select>
                      </label>
                    ))}
                  </details>
                )}
                <label>
                  Screenshot or reference
                  <input
                    type="file"
                    disabled={!!d.owner && d.owner !== uid}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => G(e.target.files?.[0])}
                  />
                </label>
                {f.Image && (
                  <div className="preview">
                    <Photo path={f.Image} />
                    <button onClick={() => change("Image", "")}>
                      Remove image
                    </button>
                  </div>
                )}
                {d.kind === "Tag" && d.version > 0 && (
                  <details>
                    <summary>
                      Merge tag · {live.filter((a) => related(a, d.id)).length}{" "}
                      visible references
                    </summary>
                    <select
                      value={merge}
                      onChange={(e) => setMerge(e.target.value)}
                    >
                      <option value="">Select destination</option>
                      {topics
                        .filter((t) => t.id !== d.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                    </select>
                    <button disabled={!merge} onClick={() => mergeTags(d)}>
                      Move references and archive
                    </button>
                  </details>
                )}
                <details>
                  <summary>Linked records · {d.edges.length}</summary>
                  <input
                    placeholder="Find a project, character or source…"
                    value={link}
                    onChange={(e) => W(e.target.value)}
                  />
                  <div className="scroll">
                    {live
                      .filter(
                        (t) =>
                          t.id !== d.id &&
                          !["Tag", "Anime"].includes(t.kind) &&
                          (related(d, t.id) ||
                            t.title.toLowerCase().includes(link.toLowerCase())),
                      )
                      .map((t) => (
                        <button key={t.id} onClick={() => toggle(t)}>
                          {related(d, t.id) && <Check />}
                          {t.kind} · {t.title}
                        </button>
                      ))}
                  </div>
                </details>
                {!quick && d.kind !== "Personal" && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={d.shared}
                      disabled={!!d.owner && d.owner !== uid}
                      onChange={(e) => H({ ...d, shared: e.target.checked })}
                    />
                    Share this record, all fields and image with members
                  </label>
                )}
                {quick && d.version > 0 && (
                  <label>
                    Convert to permanent record
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value)
                          H({
                            ...d,
                            kind: e.target.value,
                            fields: {
                              ...f,
                              ...(f.Category === "Dialogue"
                                ? { Dialogue: f.Note }
                                : {}),
                            },
                          });
                      }}
                    >
                      <option value="">Keep in Inbox</option>
                      {options(kinds.filter((t) => t !== "Inbox"))}
                    </select>
                  </label>
                )}
                {d.version > 0 && (
                  <div className="row wrap">
                    <button
                      onClick={() => commit([{ ...d, archived: !d.archived }])}
                    >
                      {d.archived ? "Restore" : "Archive"}
                    </button>
                    {uid === d.owner && (
                      <button
                        onClick={() =>
                          run(async () =>
                            V(
                              db
                                ? check(
                                    await db
                                      .from("revisions")
                                      .select("snapshot")
                                      .eq("record_id", d.id)
                                      .order("version", { ascending: false }),
                                  )!.map((r) => r.snapshot)
                                : JSON.parse(localStorage.historyDev || "{}")[
                                    d.id
                                  ] || [],
                            ),
                          )
                        }
                      >
                        History · v{d.version}
                      </button>
                    )}
                    {history.map((a) => (
                      <button
                        key={a.version}
                        onClick={() =>
                          H({
                            ...a,
                            edges: a.edges || [],
                            version: d.version,
                            shared: d.shared,
                          })
                        }
                      >
                        Load v{a.version}
                      </button>
                    ))}
                  </div>
                )}
              </fieldset>
              {live
                .filter((t) => related(t, d.id))
                .map((t) => (
                  <button key={t.id} onClick={() => start(t, false, true)}>
                    Linked from {t.kind} · {t.title}
                  </button>
                ))}
              {editable && (
                <footer>
                  <button
                    disabled={busy}
                    onClick={() => {
                      H(undefined);
                      close();
                    }}
                  >
                    Discard
                  </button>
                  {quick && (
                    <button disabled={busy} onClick={() => submit()}>
                      Save
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => submit(quick)}
                  >
                    {quick ? "Save & Continue" : "Save record"}
                  </button>
                </footer>
              )}
            </>
          )
        )}
        {busy && <p>Saving…</p>}
        {alert}
        {notice && <output>{notice}</output>}
      </dialog>
    </div>
  );
}
