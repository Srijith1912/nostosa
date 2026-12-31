import AutoRetry from "../components/AutoRetry";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Bookmark, Eye, Lock, X } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import Layout from "../components/Layout";
import usePostActions from "../components/feed/usePostActions";
import EditProfileDialog from "../components/profile/EditProfileDialog";
import PeopleDialog from "../components/profile/PeopleDialog";
import PostTile from "../components/profile/PostTile";
import ProfileGlobe from "../components/profile/ProfileGlobe";
import ProfileIntro from "../components/profile/ProfileIntro";
import TripTile from "../components/profile/TripTile";
import { stopsFor } from "../components/profile/profileData";
import usePlaceSpots from "../components/profile/usePlaceSpots";
import { Button, Chip, ConfirmDialog, Tabs } from "../components/ui";
import { getPostsByUser, getSavedPosts } from "../services/postService";
import { setTripOnProfile } from "../services/tripService";
import { getUserProfile, getUserTrips, toggleFollow } from "../services/userService";
import { unblockUser } from "../services/safetyService";
import { startChat } from "../services/dmService";
import { errorText } from "../services/serverStatus";
import ReportDialog from "../components/safety/ReportDialog";
import BlockDialog from "../components/safety/BlockDialog";
import { postPhotos } from "../utils/posts";

// Posts without photos take turns through these, so neighbours differ. Counted
// from the oldest, so a new post doesn't recolour the others.
const TEXT_COLORS = ["violet", "coral", "teal", "amber", "sky", "blossom"];
const textColors = (posts) => {
  const words = posts.filter((p) => postPhotos(p).length === 0).reverse();
  return new Map(words.map((p, i) => [p._id, TEXT_COLORS[i % TEXT_COLORS.length]]));
};

const WIDE = "mx-auto w-full max-w-page px-5 sm:px-8";
const TILES = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4";

function Empty({ title, body, action }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function Retry({ name, onClick }) {
  return (
    <Empty
      title="Couldn't load this"
      body="Check your connection."
      action={<AutoRetry name={name} onRetry={onClick} />}
    />
  );
}

function Loading() {
  const bar = "rounded-full bg-raised";
  return (
    <div role="status" aria-label="Loading profile" className={`${WIDE} flex min-h-[calc(100svh-72px)] skeleton items-center gap-12`}>
      <div className="w-full max-w-[490px] space-y-5">
        <div className="flex items-center gap-5">
          <div className={`h-[84px] w-[84px] sm:h-[108px] sm:w-[108px] ${bar}`} />
          <div className="flex-1 space-y-3">
            <div className={`h-8 w-2/3 ${bar}`} />
            <div className={`h-4 w-1/2 ${bar}`} />
          </div>
        </div>
        <div className={`h-4 w-full ${bar}`} />
        <div className={`h-4 w-3/4 ${bar}`} />
        <div className={`h-12 w-full ${bar}`} />
      </div>
      <div className={`mx-auto hidden aspect-square w-[min(40vw,560px)] lg:block ${bar}`} />
    </div>
  );
}

function Profile({ userId }) {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [profile, setProfile] = useState(null); // null while loading, or "missing" or "error"
  const [trips, setTrips] = useState(null); // null while loading, or "error"
  const [lists, setLists] = useState({ posts: null, saved: null, archived: null });
  const [chosen, setChosen] = useState(null); // on the globe: a stop's id, or a place from Spin or the map
  const [from, setFrom] = useState(null); // the stop whose posts are shown
  const [popup, setPopup] = useState(null); // "edit", "followers", "following", "report" or "block"
  const [notice, setNotice] = useState("");
  const [said, setSaid] = useState(""); // what report, block or unblock just did
  const top = useRef(null);
  const sections = useRef(null);

  const actions = usePostActions(user, lists, setLists);
  const { setSavedIds } = actions;
  const own = userId === user.id;

  const load = useCallback(
    (name) => {
      const request = {
        posts: () => getPostsByUser(userId),
        saved: getSavedPosts,
        archived: () => getPostsByUser(userId, { archived: true }),
      }[name];
      return request()
        .then((found) => {
          setLists((l) => ({ ...l, [name]: found || [] }));
          if (name === "saved") setSavedIds(new Set((found || []).map((p) => p._id)));
        })
        // Keep what's on screen if only a refresh failed
        .catch(() => setLists((l) => ({ ...l, [name]: Array.isArray(l[name]) ? l[name] : "error" })));
    },
    [userId, setSavedIds],
  );
  const loadTrips = useCallback(
    () =>
      getUserTrips(userId)
        .then((found) => setTrips(found || []))
        .catch(() => setTrips("error")),
    [userId],
  );
  const loadAll = useCallback(() => {
    getUserProfile(userId)
      .then(setProfile)
      .catch((err) => setProfile(err.response?.status === 404 ? "missing" : "error"));
    loadTrips();
    load("posts");
    load("saved"); // also tells the bookmarks which posts are saved
  }, [userId, load, loadTrips]);
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const tripList = useMemo(() => (Array.isArray(trips) ? trips : []), [trips]);
  const posts = useMemo(() => (Array.isArray(lists.posts) ? lists.posts : []), [lists.posts]);
  const spots = usePlaceSpots([...tripList.map((t) => t.destination), ...posts.map((p) => p.destinationTag)]);
  const stops = useMemo(() => stopsFor(tripList, posts, spots), [tripList, posts, spots]);
  const selected = typeof chosen === "string" ? stops.find((s) => s.id === chosen) || null : chosen;
  const filter = from && stops.find((s) => s.id === from && s.posts.length > 0);

  const tabs = [
    { id: "posts", label: "Posts", count: Array.isArray(lists.posts) ? posts.length : undefined },
    ...(own || tripList.length ? [{ id: "trips", label: "Trips", count: Array.isArray(trips) ? tripList.length : undefined }] : []),
    ...(own ? [{ id: "saved", label: "Saved", icon: Bookmark }, { id: "archived", label: "Archived", icon: Lock }] : []),
  ];
  const asked = params.get("tab");
  const tab = tabs.some((t) => t.id === asked) ? asked : "posts";
  useEffect(() => {
    if (tab === "archived") load("archived");
  }, [tab, load]);

  if (profile === null || trips === null) return <Loading />;
  if (profile === "missing") {
    return (
      <div className={`${WIDE} py-16`}>
        <Empty
          title="This account isn't here"
          body="The account may have been deleted."
          action={<Button as={Link} to="/feed" variant="secondary">Back to the Feed</Button>}
        />
      </div>
    );
  }
  if (profile === "error") {
    return (
      <div className={`${WIDE} py-16`}>
        <Retry
          name={`profile:${userId}`}
          onClick={() => {
            setProfile(null);
            loadAll();
          }}
        />
      </div>
    );
  }

  const glide = (el) => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  };
  const openTab = (id) => {
    setFrom(null);
    setNotice("");
    if (id === "saved") load("saved"); // it changes as posts are saved elsewhere
    setParams(id === "posts" ? {} : { tab: id }, { replace: true, preventScrollReset: true });
  };
  const openStat = (id) => {
    if (profile.locked) {
      setSaid("This profile is private. Follow to see its trips, posts and followers.");
      return;
    }
    if (id === "followers" || id === "following") {
      setPopup(id);
      return;
    }
    openTab(id);
    glide(sections.current);
  };
  // A trip whose place couldn't be found isn't on the globe, so it just opens
  const showTrip = (trip) => {
    const stop = stops.find((s) => s.trips.some((t) => t._id === trip._id));
    if (!stop) {
      navigate(own ? `/trips/${trip._id}` : `/t/${trip.shareId}`);
      return;
    }
    setChosen(stop.id);
    glide(top.current);
  };
  const showPosts = (stop) => {
    openTab("posts");
    setFrom(stop.id);
    glide(sections.current);
  };

  // A private profile you don't follow: the button asks (and takes the ask
  // back); following shows its posts and trips, so the page loads them again
  const follow = async () => {
    const before = profile;
    const asking = profile.isPrivate && !profile.isFollowing;
    setProfile((p) =>
      asking
        ? { ...p, requested: !p.requested }
        : { ...p, isFollowing: !p.isFollowing, followerCount: p.followerCount + (p.isFollowing ? -1 : 1) },
    );
    try {
      const r = await toggleFollow(userId);
      setProfile((p) => ({ ...p, isFollowing: r.following, requested: Boolean(r.requested), followerCount: r.followerCount }));
      if (before.isPrivate && before.isFollowing && !r.following) {
        setProfile((p) => ({ ...p, locked: true }));
        setSaid("You've unfollowed. Its posts and trips are private again.");
      }
      if (asking) setSaid(r.requested ? `Asked to follow ${before.name}. You'll see their posts once they say yes.` : "Your ask to follow is taken back.");
    } catch {
      setProfile(before);
    }
  };
  // Message: opens your chat with them (made the first time)
  const onMessage = async () => {
    try {
      navigate(`/groups/${await startChat(userId)}`);
    } catch (err) {
      setSaid(errorText(err, "Couldn't open the chat. Try again."));
    }
  };
  // Report, block, unblock (someone else's profile)
  const onSafety = async (what) => {
    if (what !== "unblock") return setPopup(what);
    try {
      await unblockUser(userId);
      setProfile((p) => ({ ...p, blocked: false }));
      setSaid(`You unblocked ${profile.name}.`);
      load("posts");
    } catch {
      setSaid("Couldn't unblock them. Try again.");
    }
  };
  const toggleTrip = async (trip) => {
    const patch = (values) => setTrips((all) => all.map((t) => (t._id === trip._id ? { ...t, ...values } : t)));
    const show = !trip.showOnProfile;
    setNotice("");
    patch({ showOnProfile: show });
    try {
      patch(await setTripOnProfile(trip._id, show));
    } catch {
      patch({ showOnProfile: !show });
      setNotice(`Couldn't change "${trip.title}". Try again.`);
    }
  };
  const saveProfile = async (values) => {
    const result = await updateProfile(values);
    if (result.success) setProfile((p) => ({ ...p, ...values }));
    return result;
  };
  // Archiving moves a post between two of the lists
  const onArchive = async (postId) => {
    if (await actions.onArchive(postId)) await Promise.all([load("posts"), load("archived")]);
  };

  const list = filter && tab === "posts" ? filter.posts : lists[tab];
  const colors = textColors(Array.isArray(lists[tab]) ? lists[tab] : []);

  const emptyTab = {
    posts: own ? (
      <Empty title="No posts yet" body="Share a photo or a thought from somewhere you've been." action={<Button as={Link} to="/feed">Write a post</Button>} />
    ) : (
      <Empty title="No posts yet" body={`${profile.name} hasn't shared anything so far.`} />
    ),
    saved: <Empty title="Nothing saved yet" body="Press the bookmark on a post and it waits for you here." />,
    archived: <Empty title="Nothing archived" body="Archive a post to hide it without deleting it." />,
  }[tab];

  const tripTiles = () => {
    if (trips === "error") return <Retry name={`profile-trips:${userId}`} onClick={loadTrips} />;
    if (tripList.length === 0) {
      return <Empty title="No trips yet" body="Plan one and it shows up here." action={<Button as={Link} to="/planner">Plan a trip</Button>} />;
    }
    return (
      <>
        {own && (
          <p className="mb-5 flex max-w-[78ch] items-start gap-2.5 text-sm leading-relaxed text-text-2">
            <Eye size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-teal" />
            Trips stay off your profile until you switch them on. Others then see the stamp, the pin and a read-only plan through the trip's public link, never your notes. A trip with dates only shows once it's over, so nobody can tell when you're away.
          </p>
        )}
        <p role="status" className="mb-4 text-sm text-coral-soft empty:hidden light:text-coral-deep">
          {notice}
        </p>
        <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tripList.map((t) => (
            <TripTile key={t._id} trip={t} own={own} onToggle={toggleTrip} />
          ))}
        </div>
      </>
    );
  };
  const postTiles = () => {
    if (list === null) {
      return (
        <div role="status" aria-label="Loading posts" className={`${TILES} skeleton`}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-square rounded-[22px] bg-raised" />
          ))}
        </div>
      );
    }
    if (list === "error") return <Retry name={`profile-posts:${userId}:${tab}`} onClick={() => load(tab)} />;
    if (list.length === 0) return emptyTab;
    return (
      <div className={`${TILES} handoff`}>
        {list.map((post) => (
          <PostTile
            key={post._id}
            post={post}
            user={user}
            color={colors.get(post._id)}
            saved={actions.savedIds.has(post._id)}
            actions={{ ...actions, onArchive }}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="handoff">
      <div ref={top} className="scroll-mt-[72px]">
        <ProfileGlobe
          stops={stops}
          selected={selected}
          onSelect={(stop) => setChosen(stop && stops.some((s) => s.id === stop.id) ? stop.id : stop)}
          onShowPosts={showPosts}
          own={own}
        >
          <ProfileIntro
            profile={profile}
            viewer={user}
            trips={tripList}
            posts={posts}
            spots={spots}
            onStat={openStat}
            onTrip={showTrip}
            onEdit={() => setPopup("edit")}
            onFollow={() => (profile.isFollowing ? setPopup("unfollow") : follow())}
            onSafety={onSafety}
            onMessage={onMessage}
          />
        </ProfileGlobe>
      </div>

      <div ref={sections} className={`${WIDE} min-h-[60vh] scroll-mt-[72px] pb-16 pt-8`}>
        <p role="status" className="mb-4 text-sm font-medium text-text-2 empty:hidden">
          {said}
        </p>
        {profile.locked ? (
          <div className="mx-auto max-w-md rounded-card border border-line bg-surface px-6 py-10 text-center">
            <Lock size={30} aria-hidden="true" className="mx-auto text-text-muted" />
            <h2 className="mt-3 font-display text-lg font-semibold">This profile is private</h2>
            <p className="mt-1 text-sm text-text-2">
              {profile.requested ? `You've asked to follow ${profile.name}. Their trips and posts show once they say yes.` : `Follow ${profile.name} to see their trips, posts and passport.`}
            </p>
          </div>
        ) : (
        <>
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Tabs variant="pill" label="Profile sections" tabs={tabs} value={tab} onChange={openTab} />
          {filter && tab === "posts" && (
            <Chip variant="filter" selected onClick={() => setFrom(null)} aria-label={`Showing posts from ${filter.name}. Show all`}>
              From {filter.name}
              <X size={16} aria-hidden="true" />
            </Chip>
          )}
        </div>
        {tab === "trips" ? tripTiles() : postTiles()}
        </>
        )}
      </div>

      {popup === "edit" && <EditProfileDialog user={user} onSave={saveProfile} onClose={() => setPopup(null)} />}
      {popup === "report" && (
        <ReportDialog
          target={{ kind: "user", id: userId }}
          who={profile.username ? `@${profile.username}` : profile.name}
          onSent={() => setSaid("Thanks for telling us. We'll look at it.")}
          onClose={() => setPopup(null)}
        />
      )}
      {popup === "block" && (
        <BlockDialog
          person={{ id: userId, name: profile.name, username: profile.username }}
          onBlocked={() => {
            setProfile((p) => ({ ...p, blocked: true, isFollowing: false, followerCount: Math.max(0, p.followerCount - (p.isFollowing ? 1 : 0)) }));
            setSaid(`You blocked ${profile.name}. You can unblock them here or in Settings.`);
            load("posts");
          }}
          onClose={() => setPopup(null)}
        />
      )}
      {popup === "unfollow" && (
        <ConfirmDialog
          title={`Unfollow ${profile.name}?`}
          body={
            profile.isPrivate
              ? "Their account is private: you'd have to ask again to see their posts and trips."
              : "Their posts leave your Following feed. You can follow again any time."
          }
          confirmLabel="Unfollow"
          cancelLabel="Keep following"
          onConfirm={follow}
          onClose={() => setPopup(null)}
        />
      )}
      {(popup === "followers" || popup === "following") && (
        <PeopleDialog
          userId={userId}
          viewer={user}
          kind={popup}
          title={popup === "followers" ? "Followers" : "Following"}
          onFollowed={(change) => own && setProfile((p) => ({ ...p, followingCount: p.followingCount + change }))}
          onRemoved={() => setProfile((p) => ({ ...p, followerCount: Math.max(0, p.followerCount - 1) }))}
          onClose={() => setPopup(null)}
        />
      )}
    </div>
  );
}

// Keyed, so going from one profile to another starts fresh
export default function UserProfilePage() {
  const { userId } = useParams();
  return (
    <Layout>
      <Profile key={userId} userId={userId} />
    </Layout>
  );
}
