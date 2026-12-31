import { Link } from "react-router-dom";
import BackLink from "../BackLink";
import { ArrowLeft, Plus } from "lucide-react";
import Layout from "../Layout";
import { Button } from "../ui";
import ChatList from "./ChatList";
import LiveLocationBar from "../LiveLocationBar";
import { useScreenFit } from "../../utils/useScreenFit";

// The Groups area. Laptops (lg up): two panes, the chat list on the left and
// `children` on the right (a chat, group info, Find groups…). Phones: one at a
// time. list: this is the list itself (/groups), shown with the navbar and
// bottom bar; otherwise `children` take the whole phone screen.
// activeId: the group open on the right · note: a line above the list
export default function GroupsShell({ list = false, activeId, note, children }) {
  useScreenFit(!list);
  return (
    <Layout phoneFull={!list} noFooter>
      <div className="mx-auto w-full max-w-page lg:h-[calc(100dvh-73px)] lg:px-8 lg:py-5">
        <div className="lg:grid lg:h-full lg:grid-cols-[340px_minmax(0,1fr)] lg:overflow-hidden lg:rounded-card lg:border lg:border-line">
          <aside aria-label="Your chats" className={`${list ? "" : "hidden"} min-h-0 pb-4 lg:block lg:overflow-y-auto lg:border-r lg:border-line lg:pb-0`}>
            {/* Phones: a proper top, with New group beside the title */}
            <div className="flex items-start gap-3 px-4 pb-3 pt-4 lg:pb-0">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-[28px] font-bold leading-tight lg:text-2xl">Chats</h1>
                <p className="mt-0.5 text-sm text-text-2 lg:hidden">Your groups, and the people you message.</p>
              </div>
              <Button as={Link} to="/groups/new" icon={Plus} className="!h-10 !px-4 !text-sm lg:!hidden">
                New group
              </Button>
            </div>
            {note && <p role="status" className="mx-4 mb-2 mt-1 rounded-field bg-raised px-4 py-3 text-sm text-text-2">{note}</p>}
            <ChatList activeId={activeId} />
          </aside>
          <section className={`${list ? "hidden lg:flex" : "screen-fit flex bg-bg"} min-h-0 flex-col lg:h-auto`}>
            {/* Phones: the bar that says this device is sharing its location */}
            {!list && <LiveLocationBar />}
            {children}
          </section>
        </div>
      </div>
    </Layout>
  );
}

// The top of a screen in the Groups area: back, a title, and anything on the
// right. backOnLaptop: keep the back arrow on laptops too (the list is beside
// it there, so going back to the list isn't needed).
export function ScreenHeader({ back, backLabel = "Back", title, backOnLaptop = false, children }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line-soft pl-0.5 pr-1.5 lg:pl-2">
      {back && (
        <BackLink to={back} aria-label={backLabel} title={backLabel} className={`${backOnLaptop ? "grid" : "grid lg:hidden"} h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text`}>
          <ArrowLeft size={22} aria-hidden="true" />
        </BackLink>
      )}
      <h2 className={`min-w-0 flex-1 truncate font-display text-[17px] font-bold text-text ${back && !backOnLaptop ? "lg:pl-2" : ""} ${back ? "" : "pl-3"}`}>{title}</h2>
      {children}
    </header>
  );
}
