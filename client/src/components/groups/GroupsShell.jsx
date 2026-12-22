import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Layout from "../Layout";
import ChatList from "./ChatList";

// The Groups area. Laptops (lg up): two panes, the chat list on the left and
// `children` on the right (a chat, group info, Find groups…). Phones: one at a
// time. list: this is the list itself (/groups), shown with the navbar and
// bottom bar; otherwise `children` take the whole phone screen.
// activeId: the group open on the right · note: a line above the list
export default function GroupsShell({ list = false, activeId, note, children }) {
  return (
    <Layout phoneFull={!list} noFooter>
      <div className="mx-auto w-full max-w-page lg:h-[calc(100dvh-73px)] lg:px-8 lg:py-5">
        <div className="lg:grid lg:h-full lg:grid-cols-[340px_minmax(0,1fr)] lg:overflow-hidden lg:rounded-card lg:border lg:border-line">
          <aside aria-label="Your groups" className={`${list ? "" : "hidden"} min-h-0 pb-4 lg:block lg:overflow-y-auto lg:border-r lg:border-line lg:pb-0`}>
            <h1 className="sr-only lg:not-sr-only lg:block lg:px-4 lg:pt-4 font-display text-2xl font-bold">Groups</h1>
            {note && <p role="status" className="mx-4 mb-2 mt-1 rounded-field bg-raised px-4 py-3 text-sm text-text-2">{note}</p>}
            <ChatList activeId={activeId} />
          </aside>
          <section className={`${list ? "hidden lg:flex" : "flex"} h-[100dvh] min-h-0 flex-col lg:h-auto`}>{children}</section>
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
        <Link to={back} aria-label={backLabel} title={backLabel} className={`${backOnLaptop ? "grid" : "grid lg:hidden"} h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text`}>
          <ArrowLeft size={22} aria-hidden="true" />
        </Link>
      )}
      <h2 className={`min-w-0 flex-1 truncate font-display text-[17px] font-bold text-text ${back && !backOnLaptop ? "lg:pl-2" : ""} ${back ? "" : "pl-3"}`}>{title}</h2>
      {children}
    </header>
  );
}
