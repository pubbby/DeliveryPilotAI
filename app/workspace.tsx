"use client";
import Integrations from "./integrations";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  SquareCheckBig,
  History,
  Settings,
  Plus,
  PanelLeft,
  Moon,
  LogOut,
  CalendarDays,
  ArrowRight,
  ChevronRight,
  Trash2,
  Pencil,
  Clock3,
  TriangleAlert,
  FileText,
  Send,
  Search,
  Check,
  Copy,
  Download,
  Sparkles,
  AudioLines,
  X,
  Video,
  ClipboardList,
} from "lucide-react";
import { Meeting, Task, gaps, states, priorities, kinds } from "../lib/model";
import { sample } from "../lib/sample";
const dateKey = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmt = (s: string) =>
  new Date(s + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const blank = () => ({
  title: "",
  date: dateKey(),
  participants: "",
  transcript: "",
  type: "Text",
});
const stamp = () => ({
  id: crypto.randomUUID(),
  created: new Date().toISOString(),
  updated: new Date().toISOString(),
});
const pages = [
  "Dashboard",
  "Action Center",
  "Meeting History",
  "Settings",
  "New Meeting",
  "Meeting Intelligence",
];
const nav = [LayoutDashboard, SquareCheckBig, History, Settings];
const colors = ["purple", "blue", "red", "amber", "green"];
async function api(op?: string, data?: unknown) {
  const res = await fetch(
    "/api",
    op
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Pilot": "1" },
          body: JSON.stringify({ op, data }),
        }
      : {},
  );
  if (res.status === 401) location.replace("/");
  const r = await res.json();
  if (!res.ok) throw Error(r.error);
  return r;
}
export default function Home() {
  const [list, L] = useState<Meeting[]>([]),
    [theme, H] = useState("System"),
    [ai, A] = useState(false),
    [page, P] = useState(0),
    [small, S] = useState(false),
    [menu, M] = useState(false),
    [form, F] = useState(blank),
    [m, D] = useState<Meeting>(),
    [dirty, B] = useState(false),
    [busy, W] = useState("Loading workspace…"),
    [error, E] = useState(""),
    [q, Q] = useState(""),
    [filters, R] = useState<string[]>([]),
    [editing, T] = useState<Task>(),
    [msg, N] = useState(""),
    [compact, C] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [storage, setStorage] = useState("");
  function load(r: any) {
    setStorage(r.storage);
    L(r.meetings);
    H(r.theme);
    A(r.ai);
  }
  async function run(fn: () => Promise<void>, label = "Saving…") {
    W(label);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e instanceof Error ? e.message : "Please try again.");
    } finally {
      W("");
    }
  }
  useEffect(() => {
    run(async () => {
      load(await api());
      if (new URLSearchParams(location.search).has("integration")) P(3);
      C(localStorage.compact === "true");
    }, "Loading workspace…");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  function toast(s: string) {
    N(s);
    setTimeout(() => N(""), 2800);
  }
  function go(p: number, meeting?: Meeting, f: string[] = [], search = "") {
    if (dirty && !confirm("Discard unsaved changes?")) return;
    P(p);
    M(false);
    Q(search);
    R(f);
    D(meeting);
    B(false);
    E("");
    F(blank());
    window.scrollTo(0, 0);
  }
  function update(x: Partial<Meeting>) {
    D({ ...m!, ...x });
    B(true);
  }
  async function save(x: Meeting) {
    const data = { ...x, updated: new Date().toISOString() };
    load(await api("save", data));
    D(data);
    B(false);
    toast("Changes saved");
  }
  const today = dateKey(),
    all = list.flatMap((a) => a.tasks.map((t) => ({ ...t, meeting: a }))),
    open = all.filter((t) => t.status !== "Completed"),
    late = (t: Task) => !!t.due && t.due < today && t.status !== "Completed",
    up = open
      .filter((t) => t.due && t.due >= today)
      .sort((a, b) => a.due!.localeCompare(b.due!));
  const includes = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const filtered = all.filter(
    (t) =>
      includes([t.title, t.description, t.owner, t.meeting.title].join(" ")) &&
      filters.every(
        (v, i) =>
          !v ||
          v ===
            [t.owner || "Unassigned", t.priority, t.status, t.meeting.id][i] ||
          (i === 4 &&
            (v === "Overdue"
              ? late(t)
              : v === "Open"
                ? t.status !== "Completed"
                : !!gaps(t))),
      ),
  );
  const metrics = [
    list.length,
    open.length,
    all.filter(late).length,
    all.filter(gaps).length,
  ];
  function edit(t: Task, a: Meeting) {
    D(a);
    T(t);
    dialog.current?.showModal();
  }
  function changeTask(t: Task, remove = false) {
    const tasks = m!.tasks
      .filter((a) => !remove || a.id !== t.id)
      .map((a) =>
        a.id === t.id ? { ...t, updated: new Date().toISOString() } : a,
      );
    if (!remove && !tasks.some((a) => a.id === t.id)) tasks.push(t);
    if (page === 5) update({ tasks });
    else run(() => save({ ...m!, tasks }));
    dialog.current?.close();
    T(undefined);
  }
  function history(a: Meeting, i: number, full = false) {
    const Icon = [Video, FileText, CalendarDays, AudioLines, ClipboardList][
      i % 5
    ];
    return (
      <div className="row" key={a.id}>
        <button className="entry" onClick={() => go(5, a)}>
          <i className={["purple", "blue", "green", "amber", "purple"][i % 5]}>
            <Icon />
          </i>
          <div className="grow">
            <b>{a.title}</b>
            <small>
              {fmt(a.date)} · {a.tasks.length} actions
              {full
                ? " · " +
                  a.tasks.filter((t) => t.status !== "Completed").length +
                  " open · Saved"
                : ""}
            </small>
          </div>
          {!full && (
            <span className="pill">
              {a.tasks.filter((t) => t.status !== "Completed").length} open
            </span>
          )}
          <ChevronRight />
        </button>
        {full && (
          <button
            aria-label="Delete meeting"
            onClick={() =>
              confirm("Delete " + a.title + " and all its tasks?") &&
              run(async () => load(await api("delete", a.id)))
            }
          >
            <Trash2 />
          </button>
        )}
      </div>
    );
  }
  function task(t: Task, a: Meeting) {
    return (
      <button className="task" key={t.id} onClick={() => edit(t, a)}>
        <span>
          <b>{t.title}</b>
          <small>{page === 5 ? t.description : a.title}</small>
          {gaps(t) && <small className="warn">{gaps(t)}</small>}
        </span>
        <span>{t.owner || "Unassigned"}</span>
        <span className={late(t) ? "late" : ""}>
          {t.due ? fmt(t.due) : "Unspecified"}
        </span>
        <span>{t.priority}</span>
        <span>
          <em
            className={
              t.status === "Completed"
                ? "green"
                : t.status === "Blocked"
                  ? "amber"
                  : "blue"
            }
          >
            {t.status}
          </em>
        </span>
        <Pencil />
      </button>
    );
  }
  function table(rows: React.ReactNode[]) {
    return rows.length ? (
      <>
        <div className="task head">
          {["Task", "Owner", "Due date", "Priority", "Status"].map((x) => (
            <b key={x}>{x}</b>
          ))}
        </div>
        {rows}
      </>
    ) : (
      <p>No actions to display.</p>
    );
  }
  function exportsBar(a?: Meeting) {
    return ["CSV", "XLSX"].map((ext) => (
      <button
        className="outline"
        key={ext}
        onClick={() =>
          run(async () => {
            const { download } = await import("../lib/export");
            await download(
              ext,
              a ? a.tasks.map((t) => ({ ...t, meeting: a })) : filtered,
              a,
            );
          }, "Preparing export…")
        }
      >
        <Download />
        {ext}
      </button>
    ));
  }
  const search = (
    <label className="search">
      <Search />
      <input
        placeholder={page === 1 ? "Search actions…" : "Search meetings…"}
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
    </label>
  );
  const create = (
    <button className="primary" onClick={() => go(4)}>
      <Plus />
      New Meeting
    </button>
  );
  return (
    <div
      className={
        (small ? "small " : "") +
        (menu ? "menu " : "") +
        (compact ? "compact" : "")
      }
    >
      {menu && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => M(false)}
        />
      )}
      <aside>
        <button className="logo" onClick={() => go(0)}>
          <i>
            <Send fill="white" />
          </i>
          <strong>
            DeliveryPilot <u>AI</u>
          </strong>
        </button>
        <div className="cap">Workspace</div>
        {nav.map((Icon, i) => (
          <button
            key={i}
            className={"nav " + (page === i ? "on" : "")}
            title={pages[i]}
            onClick={() => go(i)}
          >
            <Icon />
            <span>{pages[i]}</span>
          </button>
        ))}
        <div className="bottom">
          <button
            className="nav"
            title="Sign out"
            onClick={() => {
              if (dirty && !confirm("Discard changes and sign out?")) return;
              run(async () => {
                const r = await fetch("/api/session", {
                  method: "POST",
                  headers: {
                    "X-Pilot": "1",
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({ action: "logout" }),
                });
                if (!r.ok) throw Error("Sign out failed.");
                location.replace("/");
              });
            }}
          >
            <LogOut />
            <span>Sign out</span>
          </button>
          <button className="nav" onClick={() => go(3)}>
            <i className="avatar">SP</i>
            <span>
              Shanmukh Praveen<small>Personal workspace</small>
            </span>
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            aria-label="Toggle navigation"
            onClick={() => (innerWidth < 850 ? M(!menu) : S(!small))}
          >
            <PanelLeft />
          </button>
          <b>{pages[page]}</b>
          <div className="grow" />
          <button
            title="Switch theme"
            onClick={() =>
              run(async () =>
                load(
                  await api(
                    "theme",
                    getComputedStyle(document.body).colorScheme === "dark"
                      ? "Light"
                      : "Dark",
                  ),
                ),
              )
            }
          >
            <Moon />
          </button>
          <button title="Settings" onClick={() => go(3)}>
            <i className="avatar">SP</i>
          </button>
        </header>
        <article>
          {busy && (
            <div role="status" className="busy">
              {busy}
            </div>
          )}
          {error && (
            <p role="alert">
              {error} <button onClick={() => E("")}>Dismiss</button>
            </p>
          )}
          {msg && <div className="toast">{msg}</div>}
          {page === 0 ? (
            <>
              <section className="hero">
                <h1>Welcome back, Shanmukh!</h1>
                <p>Here’s what’s happening with your meetings and actions.</p>
                {create}
              </section>
              <div className="metrics">
                {[
                  "Total meetings",
                  "Open actions",
                  "Overdue actions",
                  "Needs attention",
                ].map((x, i) => {
                  const Icon = [
                    CalendarDays,
                    SquareCheckBig,
                    Clock3,
                    TriangleAlert,
                  ][i];
                  return (
                    <button
                      key={x}
                      className="card metric"
                      onClick={() =>
                        go(i ? 1 : 2, undefined, [
                          "",
                          "",
                          "",
                          "",
                          ["", "Open", "Overdue", "Attention"][i],
                        ])
                      }
                    >
                      <i className={colors[i]}>
                        <Icon />
                      </i>
                      <div>
                        {x}
                        <strong>{metrics[i]}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="grid">
                <section className="card">
                  <div className="bar">
                    <h2>Recent meetings</h2>
                    <button onClick={() => go(2)}>
                      View all <ArrowRight />
                    </button>
                  </div>
                  {list.slice(0, 5).map((a, i) => history(a, i))}
                  {!list.length && <p>Create a meeting to see it here.</p>}
                </section>
                <section className="card">
                  <div className="bar">
                    <h2>Upcoming deadlines</h2>
                    <button onClick={() => go(1)}>
                      View all <ArrowRight />
                    </button>
                  </div>
                  {up.slice(0, 5).map((t) => (
                    <button
                      className="entry deadline"
                      key={t.id}
                      onClick={() => edit(t, t.meeting)}
                    >
                      <div className="grow">
                        <b>{t.title}</b>
                        <small>{t.owner || "Unassigned"}</small>
                      </div>
                      <em className={t.due === today ? "amber" : "neutral"}>
                        <CalendarDays />
                        {t.due === today ? "Today" : fmt(t.due!).split(",")[0]}
                      </em>
                    </button>
                  ))}
                  {!up.length && <p>No upcoming deadlines.</p>}
                </section>
              </div>
              {list.some((a) => a.sample) && (
                <p>
                  Includes synthetic demo data.{" "}
                  <button onClick={() => go(3)}>Manage in Settings</button>
                </p>
              )}
            </>
          ) : (
            <>
              <div className="bar title">
                <h1>{page === 5 ? m?.title : pages[page]}</h1>
                {page === 2 ? create : page === 1 ? exportsBar() : null}
              </div>
              {page === 2 && (
                <section className="card">
                  {search}
                  {list
                    .filter((a) => includes(a.title))
                    .map((a, i) => history(a, i, true))}
                  {!list.filter((a) => includes(a.title)).length && (
                    <p>No meetings found.</p>
                  )}
                </section>
              )}
              {page === 1 && (
                <section className="card">
                  <div className="bar filters">
                    {search}
                    {["Owner", "Priority", "Status", "Meeting", "Show"].map(
                      (x, i) => (
                        <select
                          key={x}
                          aria-label={x}
                          value={filters[i] || ""}
                          onChange={(e) => {
                            const f = [...filters];
                            f[i] = e.target.value;
                            R(f);
                          }}
                        >
                          <option value="">{x}</option>
                          {[
                            [
                              ...new Set(
                                all.map((t) => t.owner || "Unassigned"),
                              ),
                            ],
                            priorities,
                            states,
                            list.map((a) => a.id),
                            ["Open", "Overdue", "Attention"],
                          ][i].map((v) => (
                            <option key={v} value={v}>
                              {i === 3
                                ? list.find((a) => a.id === v)?.title
                                : v}
                            </option>
                          ))}
                        </select>
                      ),
                    )}
                    <button
                      onClick={() => {
                        Q("");
                        R([]);
                      }}
                    >
                      Reset
                    </button>
                  </div>
                  {table(filtered.map((t) => task(t, t.meeting)))}
                </section>
              )}
              {page === 4 && (
                <form
                  className="card stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!busy)
                      run(async () => {
                        const r = await api("analyze", form);
                        go(5, {
                          ...form,
                          ...stamp(),
                          ...r,
                          sample: false,
                          tasks: r.tasks.map((t: Task) => ({
                            ...t,
                            ...stamp(),
                          })),
                          insights: r.insights.map((t: any) => ({
                            ...t,
                            id: crypto.randomUUID(),
                            confirmed: false,
                          })),
                        });
                        B(true);
                      }, "Analyzing meeting…");
                  }}
                >
                  <div className="bar">
                    <h2>Meeting details</h2>
                    <button
                      type="button"
                      onClick={() =>
                        F({
                          type: "Text",
                          title:
                            "Digital Payments Platform — Weekly Delivery Review",
                          participants: "Sarah, Michael, Priya, David",
                          date: "2027-03-15",
                          transcript: sample,
                        })
                      }
                    >
                      <Sparkles />
                      Use sample meeting
                    </button>
                  </div>
                  <label>
                    Meeting title
                    <input
                      required
                      maxLength={200}
                      value={form.title}
                      onChange={(e) => F({ ...form, title: e.target.value })}
                    />
                  </label>
                  <div className="pair">
                    <label>
                      Meeting date
                      <input
                        required
                        type="date"
                        value={form.date}
                        onChange={(e) => F({ ...form, date: e.target.value })}
                      />
                    </label>
                    <label>
                      Participants (optional)
                      <input
                        value={form.participants}
                        onChange={(e) =>
                          F({ ...form, participants: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="outline"
                      onClick={() => {
                        if (
                          !form.transcript ||
                          confirm("Leave this draft to import a transcript?")
                        )
                          go(3);
                      }}
                    >
                      Import from Teams or Zoom
                    </button>
                    {["Text", "Audio"].map((x, i) => (
                      <button
                        type="button"
                        key={x}
                        className={form.type === x ? "on" : "outline"}
                        onClick={() => F({ ...form, type: x, transcript: "" })}
                      >
                        {i ? "Upload audio" : "Paste transcript"}
                      </button>
                    ))}
                  </div>
                  <p>
                    {ai
                      ? "Analysis sends meeting details and transcript to OpenAI. Selected audio uploads immediately to OpenAI for transcription."
                      : "Local rules mode · Analysis stays on this server. Configure OPENAI_API_KEY for AI and audio transcription."}
                  </p>
                  {form.type === "Audio" && (
                    <label>
                      MP3, WAV or M4A · up to 24 MB
                      <input
                        type="file"
                        disabled={!ai || !!busy}
                        accept=".mp3,.wav,.m4a"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            run(async () => {
                              const { upload } = await import("../lib/export");
                              F({ ...form, transcript: await upload(file, W) });
                            }, "Uploading…");
                        }}
                      />
                    </label>
                  )}
                  <label>
                    {form.type === "Audio"
                      ? "Review transcript before analysis"
                      : "Transcript or notes"}
                    <textarea
                      required
                      rows={12}
                      maxLength={60000}
                      value={form.transcript}
                      placeholder="Paste meeting notes here…"
                      onChange={(e) =>
                        F({ ...form, transcript: e.target.value })
                      }
                    />
                  </label>
                  <button disabled={!!busy} className="primary">
                    <Sparkles />
                    Analyze Meeting
                  </button>
                </form>
              )}
              {page === 5 && m && (
                <>
                  <p>
                    {fmt(m.date)} · {m.participants} · {m.mode} ·{" "}
                    {dirty ? "Draft for review" : "Approved and saved"}
                  </p>
                  <div className="actions">
                    <button
                      className="primary"
                      disabled={!!busy || !dirty}
                      onClick={() => run(() => save(m))}
                    >
                      <Check />
                      Approve & save
                    </button>
                    <button
                      className="outline"
                      onClick={() =>
                        run(async () => {
                          await navigator.clipboard.writeText(
                            [
                              m.title,
                              m.summary,
                              ...m.tasks.map((t) =>
                                [
                                  t.title,
                                  t.owner || "Unassigned",
                                  t.due || "Unspecified",
                                ].join(" · "),
                              ),
                              ...m.insights.map(
                                (i) => i.kind + " — " + i.description,
                              ),
                            ].join("\n"),
                          );
                          toast("Summary copied");
                        }, "Copying…")
                      }
                    >
                      <Copy />
                      Copy summary
                    </button>
                    {exportsBar(m)}
                  </div>
                  <section className="card stack">
                    <h2>Executive summary</h2>
                    <textarea
                      aria-label="Executive summary"
                      rows={4}
                      value={m.summary}
                      onChange={(e) => update({ summary: e.target.value })}
                    />
                    <details>
                      <summary>Original transcript</summary>
                      <p style={{ whiteSpace: "pre-wrap" }}>{m.transcript}</p>
                    </details>
                  </section>
                  <section className="card stack">
                    <h2 className="warn">Needs Attention</h2>
                    {m.tasks.filter(gaps).map((t) => (
                      <button key={t.id} onClick={() => edit(t, m)}>
                        {t.title} · {gaps(t)} <Pencil />
                      </button>
                    ))}
                    {m.insights
                      .filter(
                        (i) =>
                          !i.confirmed &&
                          [
                            "Dependency",
                            "Decision",
                            "Clarification",
                            "Open question",
                          ].includes(i.kind),
                      )
                      .map((i) => (
                        <button
                          key={i.id}
                          onClick={() => document.getElementById(i.id)?.focus()}
                        >
                          Review {i.kind.toLowerCase()} · {i.description}
                        </button>
                      ))}
                    {!m.tasks.some(gaps) &&
                      !m.insights.some(
                        (i) =>
                          !i.confirmed &&
                          [
                            "Dependency",
                            "Decision",
                            "Clarification",
                            "Open question",
                          ].includes(i.kind),
                      ) && <small>No outstanding gaps.</small>}
                  </section>
                  <section className="card">
                    <div className="bar">
                      <h2>Action items</h2>
                      <button
                        onClick={() =>
                          edit(
                            {
                              ...stamp(),
                              title: "",
                              description: "",
                              owner: null,
                              due: null,
                              status: "To Do",
                              priority: "Unspecified",
                              dependencies: "",
                              ambiguous: false,
                              evidence: "",
                            },
                            m,
                          )
                        }
                      >
                        <Plus />
                        Add task
                      </button>
                    </div>
                    {table(m.tasks.map((t) => task(t, m)))}
                  </section>
                  <section className="card stack">
                    <h2>Meeting insights</h2>
                    {kinds.map((k) => (
                      <div key={k}>
                        <b>{k}</b>
                        {!m.insights.some((i) => i.kind === k) && (
                          <small>None identified</small>
                        )}
                        {m.insights
                          .filter((i) => i.kind === k)
                          .map((i) => {
                            const patch = (v: Partial<typeof i>) =>
                              update({
                                insights: m.insights.map((j) =>
                                  j.id === i.id ? { ...i, ...v } : j,
                                ),
                              });
                            return (
                              <div key={i.id}>
                                <textarea
                                  id={i.id}
                                  aria-label={k}
                                  value={i.description}
                                  onChange={(e) =>
                                    patch({
                                      description: e.target.value,
                                      confirmed: false,
                                    })
                                  }
                                />
                                <small>Source · {i.evidence}</small>
                                <div className="actions">
                                  <button
                                    onClick={() =>
                                      patch({ confirmed: !i.confirmed })
                                    }
                                  >
                                    {i.confirmed
                                      ? "✓ Reviewed"
                                      : "Mark reviewed"}
                                  </button>
                                  <button
                                    aria-label="Remove insight"
                                    onClick={() =>
                                      update({
                                        insights: m.insights.filter(
                                          (j) => j.id !== i.id,
                                        ),
                                      })
                                    }
                                  >
                                    <Trash2 />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ))}
                  </section>
                  <button onClick={() => window.scrollTo(0, 0)}>
                    Return to approval controls ↑
                  </button>
                </>
              )}
              {page === 3 && (
                <section className="card stack">
                  <h2>Appearance</h2>
                  <div className="actions">
                    {["Light", "Dark", "System"].map((v) => (
                      <button
                        key={v}
                        className={theme === v ? "on" : "outline"}
                        onClick={() =>
                          run(async () => load(await api("theme", v)))
                        }
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={compact}
                      onChange={() => {
                        localStorage.compact = String(!compact);
                        C(!compact);
                      }}
                    />{" "}
                    Compact rows
                  </label>
                  <h2>Integrations</h2>
                  <Integrations
                    onImport={(draft) => {
                      go(4);
                      F({ ...blank(), ...draft });
                      toast(
                        "Transcript imported. Review the date and speakers.",
                      );
                    }}
                  />
                  <h2>Privacy & data</h2>
                  <p>
                    Single-user {storage} storage with password protection. Keep
                    this server private.{" "}
                    {ai
                      ? "OpenAI receives meeting details for analysis and audio for transcription."
                      : "Local rules active. Add OPENAI_API_KEY to enable OpenAI analysis and transcription."}{" "}
                    Audio is not saved to the database.
                  </p>
                  <button onClick={() => go(2)}>
                    Manage saved meetings <ArrowRight />
                  </button>
                  {list.some((a) => a.sample) && (
                    <button
                      onClick={() =>
                        confirm(
                          "Delete demo meetings and their tasks, including edits?",
                        ) && run(async () => load(await api("clean")))
                      }
                    >
                      Remove demo data
                    </button>
                  )}
                  <p>
                    DeliveryPilot AI · From meeting conversations to accountable
                    commitments.
                  </p>
                </section>
              )}
            </>
          )}
        </article>
      </main>
      <dialog ref={dialog} onCancel={() => T(undefined)}>
        {editing && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              changeTask(editing);
            }}
          >
            <div className="bar">
              <h2>Task details</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            {(
              [
                "title",
                "description",
                "owner",
                "due",
                "priority",
                "status",
                "dependencies",
              ] as const
            ).map((key, i) => {
              const props = {
                value: editing[key] || "",
                onChange: (e: any) =>
                  T({
                    ...editing,
                    [key]:
                      e.target.value ||
                      (["owner", "due"].includes(key) ? null : ""),
                  }),
              };
              return (
                <label key={key}>
                  {
                    [
                      "Task title",
                      "Description",
                      "Owner",
                      "Due date",
                      "Priority",
                      "Status",
                      "Dependencies",
                    ][i]
                  }
                  {i === 4 || i === 5 ? (
                    <select {...props}>
                      {(i === 4 ? priorities : states).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  ) : i === 1 ? (
                    <textarea {...props} />
                  ) : (
                    <input
                      {...props}
                      required={!i}
                      type={i === 3 ? "date" : "text"}
                      placeholder={i === 2 ? "Unassigned" : ""}
                    />
                  )}
                </label>
              );
            })}
            <label>
              <input
                type="checkbox"
                checked={editing.ambiguous}
                onChange={(e) => T({ ...editing, ambiguous: e.target.checked })}
              />{" "}
              Commitment needs clarification
            </label>
            <small>Source · {editing.evidence || "Manual task"}</small>
            <div className="bar">
              <button className="primary">
                {page === 5 ? "Apply changes" : "Save task"}
              </button>
              <button
                type="button"
                onClick={() =>
                  confirm("Remove this task?") && changeTask(editing, true)
                }
              >
                Remove
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
