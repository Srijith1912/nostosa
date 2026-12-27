import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Ban, Check, EyeOff, Flag, Loader2, Trash2, UserCheck } from "lucide-react";
import Layout from "../components/Layout";
import { Avatar, Button, Card, ConfirmDialog, Tabs } from "../components/ui";
import { reasonLabel, whatOf } from "../components/safety/reasons";
import { decideReport, listReports } from "../services/safetyService";
import { errorText } from "../services/serverStatus";

// /admin/reports: only the account named in the server's ADMIN_USERNAMES gets
// anything back. Waiting (everything not decided yet), Hidden by reports (posts
// that hid themselves after 3 reports) and Done. Each reported thing is one
// entry, however many people reported it.

const TABS = ["waiting", "hidden", "done"];
const STATUS = {
  kept: ["Kept", "bg-teal/15 text-teal-soft light:text-teal-deep"],
  removed: ["Removed", "bg-coral/15 text-coral-soft light:text-coral-deep"],
  banned: ["Banned", "bg-coral/15 text-coral-soft light:text-coral-deep"],
};

const keyOf = (e) => `${e.kind}:${e.target}`;
const when = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const handle = (o) => (o.username ? `@${o.username}` : o.name);
const reasonLine = (e) =>
  Object.entries(e.reasons)
    .sort((a, b) => b[1] - a[1])
    .map(([r, n]) => `${reasonLabel(r)}${n > 1 ? ` ×${n}` : ""}`)
    .join(" · ");

function Item({ e, open, onOpen }) {
  const [label, tone] = STATUS[e.status] || [];
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={open ? "true" : undefined}
        className={`flex w-full gap-3 rounded-field px-3 py-3 text-left transition hover:bg-raised ${open ? "bg-raised" : ""}`}
      >
        {e.preview?.image ? (
          <img src={e.preview.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
        ) : (
          <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-raised text-text-muted">
            <Flag size={18} />
          </span>
        )}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-center gap-2 text-[13px] text-text-muted">
            <span className="font-semibold uppercase tracking-wide">{whatOf(e.kind)}</span>
            <span>· {e.count} {e.count === 1 ? "report" : "reports"}</span>
            {e.hidden && <EyeOff size={13} aria-label="Hidden" />}
          </span>
          <span className="mt-0.5 block truncate font-semibold">{e.preview?.title || e.preview?.text || handle(e.owner)}</span>
          <span className="mt-0.5 block truncate text-[13px] text-text-2">{reasonLine(e)}</span>
        </span>
        {label && <span className={`h-fit shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone}`}>{label}</span>}
      </button>
    </li>
  );
}

function Detail({ e, busy, onDecide, onBack }) {
  const o = e.owner;
  const [label, tone] = STATUS[e.status] || [];
  const open = e.status === "open";
  return (
    <Card as="section" aria-label="The report" className="p-5 sm:p-6">
      <button type="button" onClick={onBack} className="-ml-2 mb-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-text-2 hover:text-text lg:hidden">
        <ArrowLeft size={18} aria-hidden="true" /> All reports
      </button>
      <p className="flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
        <span className="font-semibold uppercase tracking-wide">{whatOf(e.kind)}</span>
        <span>· first reported {when(e.first)}</span>
        {e.hidden && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber/15 px-2.5 py-1 font-semibold text-amber-soft light:text-amber-deep">
            <EyeOff size={13} aria-hidden="true" /> Hidden by reports
          </span>
        )}
        {label && <span className={`rounded-full px-2.5 py-1 font-semibold ${tone}`}>{label} {e.decidedAt ? when(e.decidedAt) : ""}</span>}
      </p>

      {/* What was reported, as it was when the first report came in */}
      <div className="mt-4 rounded-field border border-line bg-bg p-4">
        {e.preview?.where && <p className="text-[13px] text-text-muted">{e.preview.where}</p>}
        {e.preview?.title && <p className="font-semibold">{e.preview.title}</p>}
        {e.preview?.text && <p className="mt-1 whitespace-pre-wrap break-words text-[15px] text-text-2">{e.preview.text}</p>}
        {e.preview?.image && <img src={e.preview.image} alt="The reported photo" loading="lazy" className="mt-3 max-h-64 rounded-lg object-cover" />}
        {!e.preview?.title && !e.preview?.text && !e.preview?.image && <p className="text-sm text-text-muted">Nothing to show: it's gone.</p>}
      </div>

      <h2 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-text-muted">Why</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {Object.entries(e.reasons).map(([r, n]) => (
          <li key={r} className="rounded-full bg-raised px-3 py-1.5 text-sm">
            {reasonLabel(r)}
            {n > 1 && <b className="ml-1">×{n}</b>}
          </li>
        ))}
      </ul>
      {e.notes.length > 0 && (
        <ul className="mt-3 space-y-2">
          {e.notes.map((n, i) => (
            <li key={i} className="border-l-2 border-line pl-3 text-sm italic text-text-2">"{n}"</li>
          ))}
        </ul>
      )}

      <h2 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-text-muted">Whose it is</h2>
      <div className="mt-2 flex items-center gap-3">
        <Avatar name={o.name} src={o.profilePicture} seed={o.id} size={40} />
        <div className="min-w-0 flex-1 leading-tight">
          {o.username ? (
            <Link to={`/profile/${o.id}`} className="font-semibold hover:underline">{o.name}</Link>
          ) : (
            <p className="font-semibold">{o.name}</p>
          )}
          <p className="text-[13px] text-text-muted">
            {[o.username && `@${o.username}`, o.joined && `joined ${when(o.joined)}`, `${o.posts} ${o.posts === 1 ? "post" : "posts"}`, o.banned && "banned"].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <p className="mt-2 text-sm text-text-2">
        {e.earlier.reported ? `${e.earlier.reported} other ${e.earlier.reported === 1 ? "thing" : "things"} of theirs reported, ${e.earlier.removed} removed.` : "Nothing else of theirs has been reported."}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {open && (
          <>
            <Button variant="secondary" icon={Check} disabled={busy} onClick={() => onDecide("keep")}>
              {e.hidden ? "Keep it (show it again)" : "Keep it"}
            </Button>
            {e.kind !== "user" && (
              <Button variant="secondary" icon={Trash2} className="!border-coral/60 !text-coral-soft light:!text-coral-deep" disabled={busy} onClick={() => onDecide("remove")}>
                Remove it
              </Button>
            )}
            {!o.banned && o.joined && (
              <Button icon={Ban} className="!bg-coral !text-coral-ink" disabled={busy} onClick={() => onDecide("ban")}>
                Ban {handle(o)}…
              </Button>
            )}
          </>
        )}
        {o.banned && (
          <Button variant="secondary" icon={UserCheck} disabled={busy} onClick={() => onDecide("unban")}>Unban {handle(o)}</Button>
        )}
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  const [tab, setTab] = useState("waiting");
  const [data, setData] = useState(null); // null while loading, or { items, counts }, or { error }
  const [openKey, setOpenKey] = useState(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [asking, setAsking] = useState(null); // the entry behind "Ban them?"

  const load = useCallback((t) => {
    listReports(t)
      .then((d) => setData({ items: d.items, counts: d.counts, tab: t }))
      .catch((err) => setData({ error: err.response?.status === 403 ? "Only the admin can see reports." : errorText(err, "Couldn't load the reports."), tab: t }));
  }, []);
  useEffect(() => {
    load(tab);
  }, [tab, load]);

  const items = data?.tab === tab && data.items ? data.items : [];
  const chosen = items.find((e) => keyOf(e) === openKey) || null;

  const decide = async (e, action) => {
    if (action === "ban" && asking !== e) return setAsking(e);
    setBusy(true);
    setSaid("");
    try {
      const d = await decideReport({ kind: e.kind, target: e.target, action });
      setSaid(d.message);
      setOpenKey(null);
      load(tab);
    } catch (err) {
      setSaid(errorText(err, "Couldn't do that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const counts = data?.counts || {};
  const tabs = [
    { id: "waiting", label: "Waiting", count: counts.waiting },
    { id: "hidden", label: "Hidden by reports", count: counts.hidden },
    { id: "done", label: "Done" },
  ];

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[1100px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Reports</h1>
        <p className="mt-1 text-text-2">What people reported. Only you see this page.</p>

        {data?.error && data.tab === tab ? (
          <p role="alert" className="mt-8 text-coral-soft light:text-coral-deep">{data.error}</p>
        ) : (
          <>
            <Tabs variant="pill" label="Reports" tabs={tabs} value={tab} onChange={(t) => TABS.includes(t) && (setTab(t), setOpenKey(null))} className="mt-6" />
            <p role="status" className="mt-4 text-sm font-medium text-text-2 empty:hidden">{said}</p>
            {data?.tab !== tab ? (
              <p role="status" className="mt-8 flex items-center gap-2 text-text-muted">
                <Loader2 size={18} aria-hidden="true" className="animate-spin" /> Loading…
              </p>
            ) : items.length === 0 ? (
              <p className="mt-8 text-text-muted">{tab === "done" ? "Nothing decided yet." : "Nothing waiting. All clear."}</p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
                <ul className={`space-y-1 ${chosen ? "hidden lg:block" : ""}`}>
                  {items.map((e) => (
                    <Item key={keyOf(e)} e={e} open={chosen === e} onOpen={() => setOpenKey(keyOf(e))} />
                  ))}
                </ul>
                {chosen ? (
                  <Detail e={chosen} busy={busy} onDecide={(a) => decide(chosen, a)} onBack={() => setOpenKey(null)} />
                ) : (
                  <p className="hidden self-start rounded-card border border-dashed border-line p-8 text-center text-text-muted lg:block">Pick a report to see it.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {asking && (
        <ConfirmDialog
          title={`Ban ${handle(asking.owner)}?`}
          body={`${asking.kind === "user" ? "" : "This removes the reported thing too. "}They're logged out everywhere and can't log in again until you unban them. Their posts stop showing to everyone.`}
          confirmLabel="Ban"
          cancelLabel="Cancel"
          onConfirm={() => decide(asking, "ban")}
          onClose={() => setAsking(null)}
        />
      )}
    </Layout>
  );
}
