import AutoRetry from "../components/AutoRetry";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import Layout from "../components/Layout";
import PostCard from "../components/PostCard";
import Composer from "../components/feed/Composer";
import StoryRow from "../components/feed/StoryRow";
import usePostActions from "../components/feed/usePostActions";
import { MiniProfile, SuggestedPeople, TipCard, TrendingPlaces } from "../components/feed/FeedRails";
import GroupsToJoin from "../components/groups/GroupsToJoin";
import { Button, Card, ConfirmDialog, Tabs, labelClasses } from "../components/ui";
import { createPost, getPosts, getSavedPosts } from "../services/postService";
import { getFollowingFeed, getSuggestedUsers, toggleFollow } from "../services/userService";
import { getDestinations, getTrending } from "../services/exploreService";
import { getTripSummaries } from "../services/tripService";
import { COMPOSER_PROMPTS, FEED_HEADLINES, FEED_SUBTITLES, fillName, pickOne, tipOfTheDay } from "../utils/copy";

const TABS = [
  { id: "latest", label: "Latest", color: "amber" },
  { id: "trending", label: "Trending", color: "coral" },
  { id: "following", label: "Following", color: "blossom" },
  { id: "saved", label: "Saved", color: "sky" },
];

// Recency-weighted engagement: likes and comments, decayed by post age, so
// fresh popular posts outrank old all-time winners.
const trendingScore = (p) => {
  const ageHours = (Date.now() - new Date(p.createdAt).getTime()) / 3.6e6;
  const engagement = (p.likes?.length || 0) + (p.comments?.length || 0) * 1.5 + 1;
  return engagement / Math.pow(ageHours + 2, 0.6);
};

const EMPTY = {
  latest: ["It's quiet here", "Be the first to share a travel moment."],
  trending: ["It's quiet here", "Be the first to share a travel moment."],
  following: ["Nothing here yet", "Follow a few people and their posts show up here."],
  saved: ["Nothing saved yet", "Tap the bookmark on a post to keep it here."],
};

function Skeleton() {
  return (
    <div role="status" aria-label="Loading posts" className="-mx-5 sm:mx-0 divide-y divide-line-soft">
      {[0, 1].map((i) => (
        <div key={i} className="skeleton flex gap-2.5 px-4 sm:px-0 py-3.5">
          <div className="h-9 w-9 shrink-0 rounded-full bg-raised" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-28 rounded-full bg-raised" />
            <div className="h-2.5 w-16 rounded-full bg-raised" />
            <div className="h-3.5 w-3/4 rounded-full bg-raised" />
            <div className="h-[240px] sm:h-[300px] w-[78%] rounded-[10px] bg-raised" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Message({ title, body, action }) {
  return (
    <Card className="p-8 sm:p-10 text-center">
      <h2 className="font-display text-xl font-semibold text-text">{title}</h2>
      <p className="mt-1 mb-5 text-text-muted">{body}</p>
      {action}
    </Card>
  );
}

export default function FeedPage() {
  const { user } = useAuth();
  const location = useLocation();
  // ?trip=<id> ("Post a photo" on My trips): the composer starts with that trip
  const [params, setParams] = useSearchParams();
  const startId = params.get("trip");
  const [start, setStart] = useState(null);
  useEffect(() => {
    if (!startId) return undefined;
    let active = true;
    getTripSummaries()
      .then((trips) => {
        const trip = (trips || []).find((t) => t._id === startId);
        if (active) setStart(trip ? { trip, place: trip.destination } : {});
      })
      .catch(() => active && setStart({}));
    return () => {
      active = false;
    };
  }, [startId]);

  // "Post to Feed" on a trip's album: the post starts with that photo and the
  // place (and the trip, through ?trip=, when it's your own)
  const [albumStart, setAlbumStart] = useState(() =>
    location.state?.albumPhoto
      ? { photos: [{ id: "album-photo", url: location.state.albumPhoto, progress: 100, error: "" }], place: location.state.place || "" }
      : null,
  );
  // With ?trip=, wait for the trip (a trip that isn't yours or is gone is left out)
  const composerStart = startId
    ? start && (start.trip || albumStart) ? { ...albumStart, ...start } : undefined
    : albumStart || undefined;

  const [tab, setTab] = useState("latest");
  // Posts per source. null = not loaded yet, "error" = couldn't load.
  // Latest and Trending are the same list in a different order.
  const [lists, setLists] = useState({ all: null, following: null, saved: null });
  const { savedIds, setSavedIds, ...postActions } = usePostActions(user, lists, setLists);
  const [highlightId, setHighlightId] = useState(null);
  const [places, setPlaces] = useState([]);
  const [people, setPeople] = useState([]);
  const [followed, setFollowed] = useState(new Set());
  const [tripCount, setTripCount] = useState(null);

  // A new line each visit
  const copy = useMemo(() => {
    const headline = pickOne(FEED_HEADLINES);
    return { headline: headline.before + headline.accent, subtitle: pickOne(FEED_SUBTITLES), prompt: pickOne(COMPOSER_PROMPTS) };
  }, []);
  const [tip] = useState(tipOfTheDay);

  const load = useCallback((source) => {
    const request = { all: getPosts, following: getFollowingFeed, saved: getSavedPosts }[source];
    return request()
      .then((posts) => {
        setLists((l) => ({ ...l, [source]: posts || [] }));
        if (source === "saved") setSavedIds(new Set((posts || []).map((p) => p._id)));
      })
      // Keep what's already on screen if only a refresh failed
      .catch(() => setLists((l) => ({ ...l, [source]: Array.isArray(l[source]) ? l[source] : "error" })));
  }, [setSavedIds]);

  useEffect(() => {
    load("all");
    load("saved"); // also tells the bookmarks which posts are saved
    getTripSummaries().then((t) => setTripCount(t.length)).catch(() => {});
    getSuggestedUsers().then((u) => setPeople(u || [])).catch(() => {});
    getTrending()
      .then((d) => (d.destinations?.length ? d.destinations : getDestinations()))
      .catch(() => getDestinations()) // the curated list, if the weekly picks aren't there
      .then((d) => setPlaces((d || []).slice(0, 4)))
      .catch(() => {});
  }, [load]);

  const openTab = (id) => {
    setTab(id);
    // These change as you follow and save, so refresh them on each visit
    if (id === "following" || id === "saved") load(id);
  };

  // A shared link (/feed#<postId>) jumps to that post and flashes it
  const ready = Array.isArray(lists.all);
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!ready || !id) return undefined;
    const timers = [
      setTimeout(() => {
        setTab("latest");
        setHighlightId(id);
      }, 0),
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80),
      setTimeout(() => setHighlightId(null), 3000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [ready, location.hash]);

  const source = tab === "latest" || tab === "trending" ? "all" : tab;
  const list = lists[source];
  const visible = useMemo(() => {
    if (!Array.isArray(list)) return [];
    return tab === "trending" ? [...list].sort((a, b) => trendingScore(b) - trendingScore(a)) : list;
  }, [list, tab]);

  const handleCreate = async (values) => {
    const post = await createPost(values);
    setLists((l) => ({ ...l, all: [post, ...(Array.isArray(l.all) ? l.all : [])] }));
    setTab("latest");
    if (startId) setParams({}, { replace: true });
  };

  const handleFollow = async (id) => {
    const flip = () =>
      setFollowed((ids) => {
        const next = new Set(ids);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    flip();
    try {
      await toggleFollow(id);
    } catch {
      flip();
    }
  };

  const [unfollowing, setUnfollowing] = useState(null);
  const suggested = {
    people,
    followed,
    onToggle: (id) => (followed.has(id) ? setUnfollowing(people.find((p) => p.id === id) || { id, name: "them" }) : handleFollow(id)),
  };
  const [emptyTitle, emptyBody] = EMPTY[tab];

  return (
    <Layout>
      <div className="w-full max-w-page mx-auto px-5 sm:px-8 pt-3 lg:pt-8 pb-16 grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_300px] gap-7 items-start">
        <aside className="hidden lg:block sticky top-[96px] space-y-5">
          <MiniProfile user={user} tripCount={tripCount} />
          <nav aria-label="Feed" className="space-y-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => openTab(t.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-4 rounded-field text-sm font-semibold text-left transition ${
                  tab === t.id ? "bg-raised text-text" : "text-text-2 hover:bg-surface hover:text-text"
                }`}
              >
                <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${labelClasses(t.color).dot}`} />
                {t.label}
              </button>
            ))}
          </nav>
          <Button as={Link} to="/planner" icon={Plus} className="w-full">
            Plan a trip
          </Button>
        </aside>

        <div className="min-w-0 w-full max-w-[560px] mx-auto space-y-4 lg:space-y-5">
          {/* Phones go straight to the posts; the heading stays for screen readers */}
          <div className="sr-only lg:not-sr-only">
            <h1 className="font-display text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-text">{copy.headline}</h1>
            <p className="mt-2 text-text-2">{copy.subtitle}</p>
          </div>

          <StoryRow user={user} />

          <Composer
            key={composerStart ? startId || "album" : "new"}
            start={composerStart}
            user={user}
            placeholder={fillName(copy.prompt, user?.name?.split(" ")[0])}
            onCreate={handleCreate}
            onClose={() => {
              setAlbumStart(null);
              if (startId || albumStart) setParams({}, { replace: true, state: null });
            }}
          />

          <div className="lg:hidden -mx-5 px-4 sm:mx-0 sm:px-0">
            <Tabs label="Feed" tabs={TABS} value={tab} onChange={openTab} className="gap-6" />
          </div>

          {list === null ? (
            <Skeleton />
          ) : list === "error" ? (
            <Message
              title="Couldn't load posts"
              body="Check your connection."
              action={
                <AutoRetry
                  name={`feed:${source}`}
                  onRetry={() => {
                    setLists((l) => ({ ...l, [source]: null }));
                    load(source);
                  }}
                />
              }
            />
          ) : visible.length === 0 ? (
            <>
              <Message
                title={emptyTitle}
                body={emptyBody}
                action={
                  source !== "all" && (
                    <Button variant="secondary" onClick={() => openTab("latest")}>
                      Browse latest posts
                    </Button>
                  )
                }
              />
              <div className="xl:hidden">
                <SuggestedPeople {...suggested} row />
              </div>
            </>
          ) : (
            <div className="handoff -mx-5 sm:mx-0 !-mt-1 lg:!mt-1 divide-y divide-line-soft border-b border-line-soft lg:border-t">
              {visible.map((post, i) => (
                <Fragment key={post._id}>
                  <div className="rise-in" style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}>
                    <PostCard
                      post={post}
                      user={user}
                      saved={savedIds.has(post._id)}
                      {...postActions}
                      highlight={highlightId === post._id}
                    />
                  </div>
                  {/* No room for the right column: suggestions go between posts */}
                  {i === Math.min(1, visible.length - 1) && (
                    <div className="xl:hidden px-5 sm:px-0 py-4">
                      <SuggestedPeople {...suggested} row />
                    </div>
                  )}
                </Fragment>
              ))}
              <div className="px-5 py-8 text-center">
                <p className="font-display text-lg font-semibold text-text">You've reached the end of the trail</p>
                <p className="mt-1 text-sm text-text-muted">That's every post for now. Go and make the next one.</p>
              </div>
            </div>
          )}
        </div>

        <aside className="hidden xl:block sticky top-[96px] space-y-5">
          <SuggestedPeople {...suggested} />
          <GroupsToJoin />
          <TrendingPlaces places={places} />
          <TipCard tip={tip} />
        </aside>
      </div>
      {unfollowing && (
        <ConfirmDialog
          title={`Unfollow ${unfollowing.name}?`}
          body="Their posts leave your Following feed. You can follow again any time."
          confirmLabel="Unfollow"
          cancelLabel="Keep following"
          onConfirm={() => handleFollow(unfollowing.id)}
          onClose={() => setUnfollowing(null)}
        />
      )}
    </Layout>
  );
}
