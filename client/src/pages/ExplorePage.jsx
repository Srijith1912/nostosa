import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Compass,
  Globe2,
  Map as MapIcon,
  MapPin,
  MessagesSquare,
  Search,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { getDestinations, getNear, getTrending } from '../services/exploreService';
import { getPosts } from '../services/postService';
import { useAuth } from '../contexts/useAuth';
import Layout from '../components/Layout';
import DestinationInput from '../components/DestinationInput';
import DestinationCard from '../components/DestinationCard';
import DestinationRail from '../components/DestinationRail';
import { Avatar, Button, Chip, Field, Input, Select, labelClasses } from '../components/ui';
import { CATEGORIES } from '../utils/categories';
import { awayText, countryName, findNear, nearAnswer, nearFirst, sayNo } from '../utils/nearby';
import { pickOne, HERO_HEADLINES, HERO_SUBTITLES, HERO_PHOTOS, HERO_FALLBACK, heroPhoto } from '../utils/copy';

const formatPlace = (name, country) => {
  if (!country) return name;
  if (name && country && name.toLowerCase() === country.toLowerCase()) return country;
  return `${name}, ${country}`;
};

const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];
const BUDGETS = [
  { value: 'budget', label: 'Affordable' },
  { value: 'mid', label: 'Mid-range' },
  { value: 'high', label: 'Luxury' },
];
const NO_FILTERS = { continent: '', budget: '', category: '' };

const EYEBROW = 'text-[13px] font-semibold uppercase tracking-[0.12em]';
const LINK = 'inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-amber-soft light:text-amber-deep hover:underline';
// Hero search fields: same look as ui/Field's Input, for the destination autocomplete
const HERO_INPUT =
  'w-full h-[52px] rounded-field bg-bg border border-line text-text text-base pl-11 pr-4 ' +
  'placeholder:text-text-muted transition focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30';

const SectionHeader = ({ eyebrow, eyebrowClass, title, sub, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 mb-6 sm:mb-8">
    <div className="max-w-2xl">
      <p className={`${EYEBROW} ${eyebrowClass} mb-2`}>{eyebrow}</p>
      <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-text">{title}</h2>
      {sub && <p className="mt-2 text-text-2">{sub}</p>}
    </div>
    {children}
  </div>
);

// A community post's own photo. Renders nothing when there isn't one, or when the
// link is broken, so the card reads like a text post rather than showing a stand-in.
const PostPhoto = ({ src }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || src === failedSrc) return null;
  return (
    <div className="aspect-[16/10] overflow-hidden bg-raised">
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </div>
  );
};

// Loading placeholders shaped like DestinationCard tiles
const tileSkeletons = (count) =>
  [...Array(count)].map((_, i) => (
    <div key={i} className="aspect-[4/5] rounded-2xl bg-raised skeleton" />
  ));

const PLANNER_POINTS = [
  { icon: CalendarDays, color: 'sky', text: 'A day-by-day plan in seconds, sized to your days and budget', short: 'A day-by-day plan in seconds' },
  { icon: MapIcon, color: 'teal', text: 'Every stop pinned on a map, with weather and a packing list', short: 'Every stop on a map, with weather' },
  { icon: MessagesSquare, color: 'violet', text: 'Refine it by chatting: swap a day, add a hot spring, slow it down', short: 'Change it by chatting' },
];

const SAMPLE_DAYS = [
  { color: 'sky', day: 'Day 1', title: 'Harbour and Hallgrímskirkja', text: 'Old harbour walk, tower views, dinner on Laugavegur' },
  { color: 'teal', day: 'Day 2', title: 'The Golden Circle', text: 'Þingvellir, Geysir and Gullfoss' },
  { color: 'violet', day: 'Day 3', title: 'South coast waterfalls', text: 'Seljalandsfoss, Skógafoss, black sand at Reynisfjara' },
];

export default function ExplorePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [destinations, setDestinations] = useState([]);
  // Near you first: asked once (utils/nearby.js)
  const [near, setNear] = useState(() => nearAnswer());
  const [nearBusy, setNearBusy] = useState(false);
  const [nearError, setNearError] = useState('');
  const shown = useMemo(() => nearFirst(destinations, near), [destinations, near]);
  // Real places around you (server/data/nearPlaces.js), above the featured ones
  const [nearby, setNearby] = useState({ key: '', places: [] });
  const nearKey = near?.answer === 'yes' ? `${near.lat},${near.lng}` : '';
  useEffect(() => {
    if (!nearKey) return undefined;
    let live = true;
    const [lat, lng] = nearKey.split(',').map(Number);
    getNear(lat, lng)
      .then((places) => live && setNearby({ key: nearKey, places }))
      .catch(() => live && setNearby({ key: nearKey, places: [] }));
    return () => {
      live = false;
    };
  }, [nearKey]);
  const nearPlaces = nearby.key === nearKey ? nearby.places : [];
  const nearLoading = Boolean(nearKey) && nearby.key !== nearKey;
  const sorted = near?.answer === 'yes';
  const askNear = async () => {
    setNearBusy(true);
    setNearError('');
    try {
      setNear(await findNear());
    } catch (err) {
      setNearError(err?.code === 1 ? "Location is off for this site, so they stay in the usual order." : "Couldn't find where you are. Try again in a moment.");
      if (err?.code === 1) {
        sayNo();
        setNear({ answer: 'no' });
      }
    } finally {
      setNearBusy(false);
    }
  };
  const turnOffNear = () => {
    sayNo();
    setNear({ answer: 'no' });
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);

  // Weekly AI-generated trending picks (cached server-side, max 1 fetch per visitor)
  const [trending, setTrending] = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(true);

  // Latest community posts: only for logged-in users (posts stay behind login)
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getTrending()
      .then((data) => {
        if (active) setTrending(data?.destinations || []);
      })
      .catch(() => {
        if (active) setTrending([]);
      })
      .finally(() => {
        if (active) setTrendingLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const load = async () => {
      setPostsLoading(true);
      try {
        const all = await getPosts();
        if (active) setPosts((all || []).slice(0, 3));
      } catch {
        if (active) setPosts([]);
      } finally {
        if (active) setPostsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user]);

  // Rotating editorial copy: fresh line each page load, stable while mounted.
  const hero = useMemo(() => pickOne(HERO_HEADLINES), []);
  const heroSub = useMemo(() => pickOne(HERO_SUBTITLES), []);
  const heroImg = useMemo(() => heroPhoto(pickOne(HERO_PHOTOS), 1920), []);

  // Hero quick-plan form
  const [heroDestination, setHeroDestination] = useState('');
  const [heroDuration, setHeroDuration] = useState(5);
  const [heroBudget, setHeroBudget] = useState('moderate');

  useEffect(() => {
    const tag = searchParams.get('tag');
    if (tag) {
      setHeroDestination(tag);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const fetchDestinations = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await getDestinations(filters);
        if (active) setDestinations(data);
      } catch {
        if (active) setError('Failed to load destinations. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchDestinations();
    return () => {
      active = false;
    };
  }, [filters]);

  const handlePlan = (e) => {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (heroDestination.trim()) params.set('destination', heroDestination.trim());
    if (heroDuration) params.set('duration', heroDuration);
    if (heroBudget) params.set('budget', heroBudget);
    const target = `/planner?${params.toString()}`;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(target)}`);
    } else {
      navigate(target);
    }
  };

  const setFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));
  const clearFilters = () => setFilters(NO_FILTERS);
  const hasActiveFilters = Object.values(filters).some((v) => v !== '');

  const handleQuickPick = (dest) => {
    setHeroDestination(formatPlace(dest.name, dest.country));
    document.getElementById('hero-destination')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const plannerTarget = user ? '/planner' : `/login?next=${encodeURIComponent('/planner')}`;

  return (
    <Layout navVariant="public">
      {/* Hero: a rotating travel photo with a twilight tint (DESIGN_SYSTEM.md §5.1).
          Fills the viewport; the transparent navbar floats over it */}
      <section className="relative min-h-[100svh] flex items-center">
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={heroImg}
            alt=""
            className="w-full h-full object-cover"
            onError={(e) => {
              if (!e.currentTarget.dataset.fb) {
                e.currentTarget.dataset.fb = '1';
                e.currentTarget.src = heroPhoto(HERO_FALLBACK, 1920);
              } else {
                // Both failed (offline): no broken-image icon, just the dusk tint
                e.currentTarget.style.visibility = 'hidden';
              }
            }}
          />
          {/* Twilight tint: the dusk palette's indigo at the top easing to a
              faint peach low down, so any photo picks up the app's colours */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#211C45]/65 via-[#4A3A78]/25 to-[#C46E78]/20" />
          {/* Melt into the page ground (indigo in Night, paper in Daybreak) */}
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg" />
        </div>

        <div className="relative w-full px-4 sm:px-8 pt-[104px] pb-16">
          <div className="max-w-5xl mx-auto text-center text-white">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] !text-white drop-shadow-sm">
              {hero.before}
              <span className="text-amber-soft">{hero.accent}</span>
              {hero.after}
            </h1>
            <p className="mt-5 text-white/90 text-lg max-w-[46ch] mx-auto [text-shadow:0_1px_12px_rgba(0,0,0,0.55)]">
              {heroSub}
            </p>
          </div>

          {/* Quick-plan search: deep-links to /planner (via login when logged out) */}
          <form
            onSubmit={handlePlan}
            aria-label="Plan a trip"
            className="relative z-10 mt-10 max-w-[900px] mx-auto rounded-[28px] bg-bg/[0.82] backdrop-blur-xl shadow-float p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-[1.8fr_0.7fr_1fr_auto] gap-3 sm:items-end text-left"
          >
            <Field label="Where" id="hero-destination" className="col-span-2 sm:col-span-1">
              <div className="relative">
                <MapPin
                  size={18}
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-coral"
                />
                <DestinationInput
                  id="hero-destination"
                  value={heroDestination}
                  onChange={setHeroDestination}
                  placeholder="Tokyo, Bali, Lisbon…"
                  ariaLabel="Where to"
                  inputClassName={HERO_INPUT}
                />
              </div>
            </Field>
            <Field label="Days" id="hero-days">
              <Input
                id="hero-days"
                type="number"
                min={1}
                max={30}
                value={heroDuration}
                onChange={(e) => setHeroDuration(e.target.value)}
              />
            </Field>
            <Field label="Budget" id="hero-budget">
              <Select id="hero-budget" value={heroBudget} onChange={(e) => setHeroBudget(e.target.value)}>
                <option value="budget">Budget</option>
                <option value="moderate">Moderate</option>
                <option value="luxury">Luxury</option>
              </Select>
            </Field>
            <Button type="submit" size="lg" shape="field" icon={Search} className="col-span-2 sm:col-span-1">
              Plan trip
            </Button>
          </form>

          <p className="mt-4 text-center">
            <a href="#trending" className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm text-white/85 hover:text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
              Not sure yet? Browse ideas
              <ArrowDown size={16} aria-hidden="true" />
            </a>
          </p>
        </div>
      </section>

      {/* Trending this week: AI-generated, server-cached for 7 days */}
      {(trendingLoading || trending.length > 0) && (
        <section id="trending" className="max-w-page mx-auto w-full px-4 sm:px-8 pt-16 sm:pt-20 scroll-mt-4">
          <SectionHeader
            eyebrow="Trending this week"
            eyebrowClass="text-coral-soft light:text-coral-deep"
            title="Trending destinations"
            sub="Fresh picks from our AI, refreshed every week. Tap one to start planning."
          >
            <a href="#destinations" className={LINK}>
              See all destinations
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </SectionHeader>

          <DestinationRail label="Trending destinations">
            {trendingLoading
              ? tileSkeletons(5)
              : trending.map((dest) => (
                  <DestinationCard key={dest.id} destination={dest} onSelect={handleQuickPick} />
                ))}
          </DestinationRail>
        </section>
      )}

      {/* Plan with AI: a picture of the product, not live data */}
      <section className="max-w-page mx-auto w-full px-4 sm:px-8 pt-20 sm:pt-24">
        <div className="rounded-[28px] sm:rounded-[32px] bg-surface border border-line-soft p-5 sm:p-10 lg:p-14 grid grid-cols-1 lg:grid-cols-2 gap-7 sm:gap-10 lg:gap-14 items-center">
          <div>
            <p className={`${EYEBROW} text-teal-soft light:text-teal-deep mb-3`}>Plan with AI</p>
            <h2 className="font-display text-[26px] sm:text-4xl font-semibold leading-tight text-text">
              A whole trip, drafted before your coffee cools.
            </h2>
            {/* Phones skip the intro: the points say it */}
            <p className="mt-4 hidden sm:block text-lg text-text-2 max-w-[46ch]">
              Tell Nostosa where you're going and for how long. You get a plan you can actually use, then make it yours.
            </p>
            <ul className="mt-5 sm:mt-7 space-y-3 sm:space-y-4">
              {PLANNER_POINTS.map((point) => {
                const PointIcon = point.icon;
                return (
                  <li key={point.text} className="flex items-center gap-3 sm:gap-4">
                    <span className={`shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${labelClasses(point.color).tint}`}>
                      <PointIcon size={18} aria-hidden="true" />
                    </span>
                    <span className="text-[15px] sm:text-base text-text">
                      <span className="sm:hidden">{point.short}</span>
                      <span className="hidden sm:inline">{point.text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <Button as={Link} to={plannerTarget} size="lg" iconRight={ArrowRight} className="mt-6 sm:mt-8">
              Try the planner
            </Button>
          </div>

          <div
            role="img"
            aria-label="Example of a planned trip: four days in Reykjavík, with a chat refinement"
            className="rounded-card bg-bg border border-line-soft p-4 sm:p-6 shadow-float"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl font-semibold text-text">Reykjavík · 4 days</p>
                <p className="text-[13px] text-text-muted">Iceland · Couple · Mid-range</p>
              </div>
              <Chip color="teal">Saved</Chip>
            </div>
            <div className="mt-4 sm:mt-5 space-y-2.5 sm:space-y-3">
              {SAMPLE_DAYS.map((d, i) => (
                <div key={d.day} className={`${i > 0 ? 'hidden sm:block' : ''} border-l-[3px] ${labelClasses(d.color).border} rounded-r-xl bg-surface pl-4 pr-3 py-3`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <Chip variant="label" color={d.color} className="shrink-0">{d.day}</Chip>
                    <p className="font-semibold text-text truncate min-w-0">{d.title}</p>
                  </div>
                  <p className="mt-1.5 text-[13px] text-text-muted">{d.text}</p>
                </div>
              ))}
              <p className="text-[13px] text-text-muted pl-1">
                <span className="sm:hidden">+ 3 more days</span>
                <span className="hidden sm:inline">+ 1 more day</span>
              </p>
            </div>
            <div className="mt-4 pt-4 sm:mt-5 sm:pt-5 border-t border-line-soft space-y-2.5">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-raised px-4 py-2.5 text-sm text-text">
                Can we fit in a hot spring?
              </p>
              <p className="flex gap-2 w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-violet/[0.16] px-4 py-2.5 text-sm text-text">
                <Sparkles size={16} aria-hidden="true" className="shrink-0 mt-0.5 text-violet-soft light:text-violet-deep" />
                Added the Secret Lagoon to day 2, right after Gullfoss.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured destinations: the curated 20, filtered by category, continent and budget */}
      <section id="destinations" className="max-w-page mx-auto w-full px-4 sm:px-8 pt-20 sm:pt-24 scroll-mt-4">
        <SectionHeader
          eyebrow="Featured destinations"
          eyebrowClass="text-sky-soft light:text-sky-deep"
          title="Find your kind of trip"
          sub="Hand-picked places to start from. Filter by what you're in the mood for."
        >
          <div className="flex gap-2 w-full sm:w-auto">
            <div className="flex-1 sm:flex-none">
              <Select
                aria-label="Continent"
                icon={Globe2}
                iconClassName="hidden sm:block text-text-muted"
                value={filters.continent}
                onChange={(e) => setFilter('continent', e.target.value)}
                className="!h-11 text-sm !pl-4 sm:!pl-11 sm:w-48"
              >
                <option value="">Anywhere</option>
                {CONTINENTS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div className="flex-1 sm:flex-none">
              <Select
                aria-label="Budget"
                icon={Wallet}
                iconClassName="hidden sm:block text-text-muted"
                value={filters.budget}
                onChange={(e) => setFilter('budget', e.target.value)}
                className="!h-11 text-sm !pl-4 sm:!pl-11 sm:w-44"
              >
                <option value="">Any budget</option>
                {BUDGETS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </SectionHeader>

        {/* Category chips: scroll sideways on phones, wrap on wider screens */}
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible">
          <Chip variant="category" icon={Compass} selected={!filters.category} onClick={() => setFilter('category', '')}>
            All trips
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip
              key={c.key}
              variant="category"
              color={c.color}
              icon={c.icon}
              selected={filters.category === c.key}
              onClick={() => setFilter('category', filters.category === c.key ? '' : c.key)}
            >
              {c.label}
            </Chip>
          ))}
        </div>

        {!near && (
          <div className="mt-4 flex flex-col gap-3 rounded-card border border-line bg-surface p-4 sm:flex-row sm:items-center">
            <MapPin size={22} aria-hidden="true" className="hidden shrink-0 text-sky-soft light:text-sky-deep sm:block" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-text">See places near you first?</p>
              <p className="text-sm text-text-2">Your area is rounded to about 10 km and kept on this device.</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" disabled={nearBusy} onClick={askNear}>{nearBusy ? 'Finding you…' : 'Use my location'}</Button>
              <Button size="sm" variant="secondary" onClick={turnOffNear}>Not now</Button>
            </div>
          </div>
        )}
        {nearError && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{nearError}</p>}

        <div className="mt-4 mb-6 flex flex-wrap items-center gap-x-4 text-sm text-text-muted" aria-live="polite">
          <span>
            {loading ? 'Loading…' : `${destinations.length} destination${destinations.length !== 1 ? 's' : ''}`}
            {sorted && !loading ? ', closest first' : ''}
          </span>
          {sorted ? (
            <Button size="sm" variant="secondary" onClick={turnOffNear}>
              Usual order
            </Button>
          ) : near?.answer === 'no' ? (
            <Button size="sm" variant="secondary" icon={MapPin} disabled={nearBusy} onClick={askNear}>
              {nearBusy ? 'Finding you…' : 'Closest first'}
            </Button>
          ) : null}
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="min-h-[44px] font-semibold text-amber-soft light:text-amber-deep hover:underline">
              Clear filters
            </button>
          )}
        </div>

        {nearKey && (nearLoading || nearPlaces.length > 0) && (
          <div className="mb-8">
            <h3 className="font-display text-xl font-semibold text-text">Near you</h3>
            <p className="mb-3 text-sm text-text-2">Well-known places within 500 km, from Wikivoyage's travel guides. Tap one to plan it.</p>
            <DestinationRail label="Places near you">
              {nearLoading
                ? tileSkeletons(5)
                : nearPlaces.map((p) => (
                    <DestinationCard
                      key={p.wikidata}
                      destination={{ id: p.wikidata, name: p.name, country: countryName(p.country), imageQuery: `${p.name} ${countryName(p.country)}`.trim() }}
                      onSelect={handleQuickPick}
                      away={awayText(p.km)}
                    />
                  ))}
            </DestinationRail>
            <h3 className="mt-8 font-display text-xl font-semibold text-text">Featured destinations</h3>
          </div>
        )}

        {error ? (
          <p className="text-center text-coral-soft light:text-coral-deep py-12">{error}</p>
        ) : !loading && destinations.length === 0 ? (
          <div className="text-center py-16">
            <span className={`inline-flex w-14 h-14 rounded-2xl items-center justify-center ${labelClasses('violet').tint}`}>
              <Compass size={26} aria-hidden="true" />
            </span>
            <p className="mt-4 text-lg text-text-2">No destinations match those filters.</p>
            <Button variant="secondary" onClick={clearFilters} className="mt-4">
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {loading ? (
              tileSkeletons(10)
            ) : (
              shown.map((dest) => (
                <DestinationCard key={dest.id} destination={dest} onSelect={handleQuickPick} away={sorted ? awayText(dest.km) : ''} />
              ))
            )}
          </div>
        )}

        {/* Wikimedia Commons photos need their authors credited (CC BY / BY-SA) */}
        {!loading && destinations.some((d) => d.photoCredit) && (
          <details className="mt-6 text-[13px] text-text-muted">
            <summary className="w-fit min-h-[44px] flex items-center cursor-pointer hover:text-text">Photo credits</summary>
            <ul className="space-y-1">
              {destinations
                .filter((d) => d.photoCredit)
                .map((d) => (
                  <li key={d.id}>
                    {d.name}:{' '}
                    <a href={d.photoCredit.source} target="_blank" rel="noreferrer" className="underline hover:text-text">
                      {d.photoCredit.author}
                    </a>
                    , {d.photoCredit.license}, via Wikimedia Commons
                  </li>
                ))}
            </ul>
          </details>
        )}
      </section>

      {/* Fresh from the community: real posts for members, a teaser for visitors */}
      <section className="max-w-page mx-auto w-full px-4 sm:px-8 pt-20 sm:pt-24 pb-24">
        {user ? (
          <>
            <SectionHeader
              eyebrow="Feed"
              eyebrowClass="text-blossom-soft light:text-blossom-deep"
              title="Fresh from the community"
              sub="Where other travellers have just been."
            >
              <Link to="/feed" className={LINK}>
                Open the feed
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </SectionHeader>

            {postsLoading ? (
              <div className="grid md:grid-cols-3 gap-5">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="aspect-[4/3] rounded-card bg-raised skeleton" />
                ))}
              </div>
            ) : posts.length === 0 ? (
              <p className="text-text-2">
                No posts yet.{' '}
                <Link to="/feed" className="font-semibold text-amber-soft light:text-amber-deep hover:underline">
                  Share the first one
                </Link>
                .
              </p>
            ) : (
              <div className="grid md:grid-cols-3 gap-5 items-start">
                {posts.map((p) => (
                  <Link
                    key={p._id}
                    to="/feed"
                    className="group block rounded-card overflow-hidden bg-surface border border-line-soft hover:border-line transition"
                  >
                    {/* Only the photo the author attached; text-only posts stay text-only */}
                    <PostPhoto src={p.imageUrl} />
                    <div className="p-5">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          size={30}
                          name={p.userId?.name}
                          src={p.userId?.profilePicture}
                          seed={p.userId?._id}
                        />
                        <span className="text-sm font-semibold text-text truncate">{p.userId?.name || 'Traveller'}</span>
                        {p.destinationTag && (
                          <Chip color="sky" icon={MapPin} className="ml-auto min-w-0 max-w-[55%]">
                            <span className="truncate">{p.destinationTag}</span>
                          </Chip>
                        )}
                      </div>
                      <p className={`mt-3 ${p.imageUrl ? 'text-sm text-text-2 line-clamp-3' : 'text-base text-text line-clamp-6'}`}>
                        {p.caption}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="rounded-[32px] bg-surface border border-line-soft p-6 sm:p-10 lg:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="flex gap-5 max-w-2xl">
              <span className={`hidden sm:flex shrink-0 w-14 h-14 rounded-2xl items-center justify-center ${labelClasses('blossom').tint}`}>
                <Users size={26} aria-hidden="true" />
              </span>
              <div>
                <p className={`${EYEBROW} text-blossom-soft light:text-blossom-deep mb-2`}>Feed</p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-text">
                  Fresh from the community
                </h2>
                <p className="mt-3 text-text-2">
                  See where other travellers have just been, swap tips, and share your own trips. Free to join.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button as={Link} to="/signup" size="lg">
                Join Nostosa
              </Button>
              <Button as={Link} to={`/login?next=${encodeURIComponent('/feed')}`} variant="secondary" size="lg">
                Log in
              </Button>
            </div>
          </div>
        )}
      </section>
    </Layout>
  );
}
