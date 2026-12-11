import { useState } from "react";
import { Bookmark, Heart, Lock, MapPin, Plus, Search, Sparkles } from "lucide-react";
import Layout from "../components/Layout";
import {
  Avatar,
  Button,
  Card,
  Chip,
  DuskScene,
  Field,
  Input,
  LABEL_COLORS,
  Segmented,
  Select,
  Tabs,
  colorForDay,
} from "../components/ui";

// Dev-only style guide for the Night Departure foundation (/ui, `npm run dev`
// only). It is not part of the production build. Delete once every page is
// rebuilt, or keep as a living reference.

const TOKENS = [
  ["bg", "bg-bg"],
  ["surface", "bg-surface"],
  ["raised", "bg-raised"],
  ["line", "bg-line"],
  ["text", "bg-text"],
  ["text-2", "bg-text-2"],
  ["muted", "bg-text-muted"],
  ["accent", "bg-accent"],
];

const SOLID = {
  sky: "bg-sky", teal: "bg-teal", violet: "bg-violet", coral: "bg-coral",
  amber: "bg-amber", lime: "bg-lime", blossom: "bg-blossom",
};

const CATEGORIES = [
  ["Adventure", "teal"],
  ["Peaceful escape", "violet"],
  ["Relax & beachy", "sky"],
  ["Budget-friendly", "amber"],
  ["Mid-range", "lime"],
  ["Luxury", "blossom"],
];

const INTERESTS = [
  ["Food", "coral"],
  ["Hiking", "teal"],
  ["History", "violet"],
  ["Beaches", "sky"],
];

function Section({ title, children }) {
  return (
    <section className="py-10 border-t border-line first:border-t-0">
      <h2 className="font-display text-2xl font-semibold mb-6">{title}</h2>
      {children}
    </section>
  );
}

export default function UiPreviewPage() {
  const [category, setCategory] = useState("all");
  const [interests, setInterests] = useState(["Food", "History"]);
  const [travelling, setTravelling] = useState("Couple");
  const [view, setView] = useState("itinerary");
  const [profileTab, setProfileTab] = useState("posts");

  const toggleInterest = (name) =>
    setInterests((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));

  return (
    <Layout navVariant="public">
      {/* Hero: the public navbar floats over the dusk scene */}
      <div className="relative min-h-[560px] flex items-center justify-center overflow-hidden">
        <DuskScene />
        <div className="relative z-10 text-center px-5 pt-24 pb-32">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1A1F33]/60 backdrop-blur text-[13px] font-semibold uppercase tracking-[0.12em] text-white">
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-accent" />
            Foundation preview
          </span>
          <h1 className="mt-6 font-display font-bold text-white text-[56px] sm:text-[88px] leading-none tracking-[-0.03em]">
            Night Departure
          </h1>
          <p className="mt-5 mx-auto max-w-[46ch] text-lg sm:text-xl text-white/90">
            Tokens, components, navbar, footer and the dusk scene. Toggle the sun/moon to see Daybreak.
          </p>
        </div>
      </div>

      <div className="max-w-page mx-auto w-full px-5 sm:px-8 pb-16">
        <Section title="Theme tokens">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            {TOKENS.map(([name, cls]) => (
              <div key={name}>
                <div className={`h-16 rounded-field border border-line ${cls}`} />
                <p className="mt-2 text-sm text-text-2">{name}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Label palette">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {LABEL_COLORS.map((c) => (
              <div key={c} className="flex flex-col items-start gap-2">
                <div className={`h-12 w-full rounded-field ${SOLID[c]}`} />
                <Chip variant="label" color={c}>{c}</Chip>
                <Chip variant="tag" color={c}>Tag · {c}</Chip>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Typography">
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-amber-soft light:text-amber-deep">Eyebrow · Plan with AI</p>
          <h1 className="mt-3 font-display font-bold text-[40px] sm:text-[44px] leading-[1.1] tracking-[-0.02em]">Page title (h1)</h1>
          <h2 className="mt-3 font-display font-semibold text-[36px] leading-[1.15]">Section heading (h2)</h2>
          <h3 className="mt-3 font-display font-semibold text-[22px] leading-[1.25]">Card title (h3)</h3>
          <p className="mt-3 text-lg sm:text-xl text-text-2 max-w-[46ch]">Lead text in Inter, for hero and page subtitles.</p>
          <p className="mt-3 text-base max-w-prose">Body text in Inter at 16px. A whole trip, drafted before your coffee cools.</p>
          <p className="mt-2 text-sm text-text-muted">Meta · Lisbon, Portugal · 3 days ago</p>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button icon={Search}>Plan trip</Button>
            <Button variant="secondary">Share</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="primary" size="lg" icon={Sparkles}>Generate trip</Button>
            <Button variant="secondary" shape="field">Inside a form</Button>
            <Button variant="secondary" iconOnly icon={Bookmark} aria-label="Save" />
            <Button disabled>Disabled</Button>
          </div>
          <div className="mt-4 inline-flex gap-3 p-4 rounded-card bg-[#211C45]">
            <Button variant="light">Light (on dark heroes)</Button>
          </div>
        </Section>

        <Section title="Chips">
          <p className="text-sm text-text-muted mb-3">Filter chips (category row)</p>
          <div className="flex flex-wrap gap-2">
            <Chip variant="filter" selected={category === "all"} onClick={() => setCategory("all")}>All trips</Chip>
            {CATEGORIES.map(([label, color]) => (
              <Chip key={label} variant="filter" color={color} selected={category === label} onClick={() => setCategory(label)}>
                {label}
              </Chip>
            ))}
          </div>
          <p className="text-sm text-text-muted mt-6 mb-3">Interest chips (selected = colour tint, multi-select)</p>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map(([label, color]) => (
              <Chip
                key={label}
                variant="filter"
                selectedLook="tint"
                color={color}
                selected={interests.includes(label)}
                onClick={() => toggleInterest(label)}
              >
                {label}
              </Chip>
            ))}
          </div>
          <p className="text-sm text-text-muted mt-6 mb-3">Day pills (day colour order)</p>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Chip key={i} variant="label" color={colorForDay(i)}>Day {i + 1}</Chip>
            ))}
          </div>
        </Section>

        <Section title="Fields, segmented control and tabs">
          <Card className="p-6">
            <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
              <Field label="Destination" id="ui-dest">
                <Input id="ui-dest" icon={MapPin} iconClassName="text-coral" placeholder="Where to?" />
              </Field>
              <Field label="Days" id="ui-days">
                <Input id="ui-days" type="number" min={1} max={14} defaultValue={5} />
              </Field>
              <Field label="Budget" id="ui-budget">
                <Select id="ui-budget" defaultValue="moderate">
                  <option value="budget">Budget</option>
                  <option value="moderate">Moderate</option>
                  <option value="luxury">Luxury</option>
                </Select>
              </Field>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-[2fr_auto] items-end">
              <div>
                <p id="ui-travelling" className="mb-1.5 text-[13px] font-semibold text-text-2">Travelling as</p>
                <Segmented
                  label="Travelling as"
                  options={["Solo", "Couple", "Friends", "Family"]}
                  value={travelling}
                  onChange={setTravelling}
                />
              </div>
              <Button size="lg" shape="field" icon={Sparkles}>Generate trip</Button>
            </div>
          </Card>

          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <p className="text-sm text-text-muted mb-3">Underline tabs (planner views)</p>
              <Tabs
                label="Trip views"
                value={view}
                onChange={setView}
                tabs={[
                  { id: "itinerary", label: "Itinerary" },
                  { id: "timeline", label: "Timeline" },
                  { id: "packing", label: "Packing list" },
                ]}
              />
            </div>
            <div>
              <p className="text-sm text-text-muted mb-3">Pill tabs (profile, My trips, feed)</p>
              <Tabs
                variant="pill"
                label="Profile sections"
                value={profileTab}
                onChange={setProfileTab}
                tabs={[
                  { id: "posts", label: "Posts", count: 12 },
                  { id: "trips", label: "Trips", count: 4 },
                  { id: "saved", label: "Saved" },
                  { id: "archived", label: "Archived", icon: Lock },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section title="Avatars and cards">
          <div className="flex flex-wrap items-end gap-4">
            <Avatar name="Ana Lima" seed="u1" size={30} />
            <Avatar name="Kenji Mori" seed="u2" size={40} />
            <Avatar name="Sam Okafor" seed="u3" size={44} />
            <Avatar name="Lea Brandt" seed="u4" size={44} ring="blossom" />
            <Avatar name="Ravi Iyer" seed="u5" size={120} />
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center gap-3">
                <Avatar name="Maya Chen" seed="u6" size={42} />
                <div className="min-w-0">
                  <p className="font-semibold">Maya Chen</p>
                  <p className="text-[13px] text-text-muted">2 hours ago</p>
                </div>
                <Chip variant="tag" color="violet" className="ml-auto">Kyoto</Chip>
              </div>
              <p className="mt-4 text-text-2">Lanterns at dusk in Gion. The card shell, avatar and tag chip from the new kit.</p>
              <div className="mt-4 flex items-center gap-2">
                <Button variant="ghost" icon={Heart} className="text-blossom-soft light:text-blossom-deep">Like</Button>
                <Button variant="ghost" icon={Bookmark}>Save</Button>
              </div>
            </Card>

            <Card>
              <div className="relative h-[150px]">
                <DuskScene />
              </div>
              <div className="p-6 pt-4">
                <h3 className="font-display text-xl font-semibold">DuskScene as a 150px banner</h3>
                <p className="mt-1 text-sm text-text-muted">The profile header uses this crop.</p>
                <Button variant="secondary" icon={Plus} className="mt-4">Plan a new trip</Button>
              </div>
            </Card>
          </div>
        </Section>
      </div>
    </Layout>
  );
}
