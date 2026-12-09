import { Link } from 'react-router-dom';
import Layout from '../components/Layout';

const LAST_UPDATED = 'December 9, 2026';

const sections = [
  {
    title: 'What Nostosa stores',
    body: (
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Your account:</strong> your name and email address. If you sign up with a password, it is
          stored only as a salted hash. If you sign in with Google, we also store your Google account ID and,
          if you have one, your Google profile picture.
        </li>
        <li>
          <strong>Your profile:</strong> anything you add, such as a bio, home country, travel interests and
          profile picture, plus who you follow and who follows you.
        </li>
        <li>
          <strong>Your trips:</strong> the destination, dates, budget, duration, interests and travel style you
          enter, and the itineraries generated or edited for them.
        </li>
        <li>
          <strong>Your posts:</strong> captions, photos, destination tags, comments, likes and bookmarks.
        </li>
      </ul>
    ),
  },
  {
    title: 'Who can see it',
    body: (
      <p>
        Your trips are private to you. Your profile, posts and comments are visible to other Nostosa users.
        Archived posts are visible only to you. Your email address and password are never shown to other users.
      </p>
    ),
  },
  {
    title: 'Services that help run Nostosa',
    body: (
      <>
        <p>Nostosa sends only what each service needs to do its job:</p>
        <ul className="list-disc pl-5 space-y-2 mt-3">
          <li><strong>OpenAI</strong> receives your trip details and planner chat messages to generate and refine itineraries.</li>
          <li><strong>Mapbox</strong> shows maps and suggests destinations as you type.</li>
          <li><strong>Wikipedia and OpenStreetMap</strong> receive place names to find their locations on the map.</li>
          <li><strong>OpenWeather</strong> receives a destination name to show its forecast.</li>
          <li><strong>Pexels and Wikipedia</strong> receive place names to find photos.</li>
          <li><strong>Cloudinary</strong> stores the photos you upload.</li>
          <li><strong>Google</strong> handles sign-in if you choose &ldquo;Continue with Google&rdquo;.</li>
          <li><strong>Formspree</strong> delivers messages you send through the contact form.</li>
          <li><strong>MongoDB Atlas, Vercel and Render</strong> host the database, website and server.</li>
        </ul>
        <p className="mt-3">Nostosa does not sell your data or show ads.</p>
      </>
    ),
  },
  {
    title: 'Stored in your browser',
    body: (
      <p>
        Nostosa keeps a few things in your browser&rsquo;s local storage: your sign-in token, your light or dark
        theme choice, your packing-list checkmarks and a couple of display preferences. There are no tracking or
        advertising cookies.
      </p>
    ),
  },
  {
    title: 'Your choices',
    body: (
      <p>
        You can edit your profile, email and password in Settings, and edit, archive or delete your own posts at
        any time. To delete your account and everything linked to it, send a request through the{' '}
        <Link to="/contact" className="text-forest-700 underline underline-offset-2 hover:text-forest-800">
          contact page
        </Link>{' '}
        and it will be removed.
      </p>
    ),
  },
  {
    title: 'Changes',
    body: (
      <p>
        If this policy changes, the new version will be posted here with a new date at the top.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <Layout>
      <section className="w-full px-4 sm:px-8 lg:px-12 py-16">
        <div className="max-w-2xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink-900">Privacy policy</h1>
          <p className="text-sm text-ink-500 mt-2">Last updated: {LAST_UPDATED}</p>
          <p className="text-ink-600 mt-6 leading-relaxed">
            Nostosa is a travel-planning app built and run by Srijith Mulupuri. This page explains what it
            stores about you, who can see it, and how to have it removed.
          </p>

          <div className="mt-10 space-y-10 text-ink-700 leading-relaxed">
            {sections.map((s) => (
              <div key={s.title}>
                <h2 className="font-display text-xl font-semibold text-ink-900 mb-3">{s.title}</h2>
                {s.body}
              </div>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  );
}
