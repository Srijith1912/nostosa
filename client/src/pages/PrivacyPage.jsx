import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { Card } from "../components/ui";

const LAST_UPDATED = "December 21, 2026";
// Links in the text: amber, underlined only on hover
const link = "font-semibold text-amber-soft hover:underline underline-offset-4 light:text-amber-deep";

const sections = [
  {
    id: "stores",
    title: "What Nostosa stores",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Your account:</strong> your name and email address. A password is stored only as a salted
          hash. If you sign in with Google, Nostosa also stores your Google account ID and, if you have one, your
          Google profile picture.
        </li>
        <li>
          <strong>Your profile:</strong> anything you add, such as a bio, home country, travel interests and
          profile picture, plus the Voyagers you follow and who follows you.
        </li>
        <li>
          <strong>Your trips:</strong> the destination, dates, budget, length, interests and travel style you
          enter, the plan made for them, and any changes you make to it.
        </li>
        <li>
          <strong>Your posts:</strong> captions, photos, places, any trip you attach, comments, likes and saves.
        </li>
      </ul>
    ),
  },
  {
    id: "who-sees",
    title: "Who can see it",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Trips are private</strong> until you choose otherwise. You can share one by link, show it on your
          profile, or attach it to a post.
        </li>
        <li>
          <strong>A share link</strong> lets anyone who has it view that trip: the plan, dates, budget, map and
          your name and photo. They can't change it. Turn the link off and it stops working.
        </li>
        <li>
          <strong>Showing a trip on your profile</strong> is off for every trip until you switch it on. Even then,
          other people only see a dated trip once it&rsquo;s over, so nobody can tell from Nostosa when you&rsquo;re
          away. Trips without dates can show at any time.
        </li>
        <li>
          <strong>Your profile, posts and comments</strong> are visible to other people using Nostosa. Archived
          posts are visible only to you.
        </li>
        <li>Your email address and password are never shown to anyone.</li>
      </ul>
    ),
  },
  {
    id: "services",
    title: "Services that help run Nostosa",
    body: (
      <>
        <p>Each service gets only what it needs to do its job:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li><strong>OpenAI</strong> gets your trip details and planner chat messages, to write and change plans.</li>
          <li><strong>Mapbox</strong> draws the maps and suggests places as you type.</li>
          <li><strong>Wikipedia and OpenStreetMap</strong> get place names, to find them on the map and find photos.</li>
          <li><strong>Open-Meteo</strong> (or, when it's busy, <strong>MET Norway</strong>) gets a place, to show its weather.</li>
          <li><strong>Pexels</strong> gets place names, to find photos.</li>
          <li><strong>Cloudinary</strong> stores the photos you upload.</li>
          <li><strong>Google</strong> handles sign-in if you choose &ldquo;Continue with Google&rdquo;.</li>
          <li><strong>Formspree</strong> delivers messages you send from the contact page.</li>
          <li><strong>MongoDB Atlas, Vercel and Render</strong> host the database, the website and the server.</li>
        </ul>
        <p className="mt-3">Nostosa doesn&rsquo;t sell your data or show ads.</p>
      </>
    ),
  },
  {
    id: "browser",
    title: "Kept in your browser",
    body: (
      <p>
        Some things are kept only in your browser&rsquo;s local storage: your sign-in token, your theme, your
        temperature unit, your packing-list ticks and a few display choices. They aren&rsquo;t sent to Nostosa.
        There are no tracking or advertising cookies.
      </p>
    ),
  },
  {
    id: "choices",
    title: "Your choices",
    body: (
      <p>
        You can change your profile, email and password in{" "}
        <Link to="/settings" className={link}>Settings</Link>, and change, archive or delete your own posts and
        trips at any time. In Settings you can also download a copy of your data, and delete your account and
        everything linked to it. Photos you uploaded can stay on Cloudinary after that; to have those files
        removed too, ask from the <Link to="/contact" className={link}>contact page</Link>.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: <p>If this policy changes, the new version will be posted here with a new date at the top.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <Layout>
      <div className="mx-auto w-full max-w-[720px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Privacy</h1>
        <p className="mt-1 text-sm text-text-muted">Last updated {LAST_UPDATED}</p>
        <p className="mt-5 leading-relaxed text-text-2">
          Nostosa is a travel planner built and run by one person, Srijith Mulupuri. This page says what it keeps
          about you, who can see it, and how to have it removed.
        </p>

        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-5 gap-y-1">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="inline-flex min-h-[44px] items-center text-sm text-text-2 underline-offset-4 hover:text-text hover:underline">
              {s.title}
            </a>
          ))}
        </nav>

        <div className="mt-4 space-y-5">
          {sections.map((s) => (
            <Card key={s.id} as="section" id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24 p-5 leading-relaxed text-text-2 sm:p-6 [&_strong]:text-text">
              <h2 id={`${s.id}-title`} className="mb-3 font-display text-xl font-semibold text-text">{s.title}</h2>
              {s.body}
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  );
}
