import AccountMenu from "./AccountMenu.jsx";

function BookMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 4.5h5.5A2.5 2.5 0 0 1 12 7v13a3 3 0 0 0-3-3H4z"
        fill="currentColor"
        opacity="0.9"
      />
      <path d="M20 4.5h-3.5A2.5 2.5 0 0 0 14 7v13a3 3 0 0 1 3-3h3z" fill="#E8A33D" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="m16.5 16.5 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Header({
  query,
  onQuery,
  session,
  checkingSession,
  myCount,
  favouriteCount,
  chatCount,
  chatUnread,
  view,
  onShowBrowse,
  onShowMine,
  onShowFavourites,
  onShowChats,
  onSignOut,
  onSignIn,
  onPost,
}) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onShowBrowse();
          }}
          aria-label="BookBazaar home"
        >
          <BookMark />
          <span>BookBazaar</span>
        </a>

        <div className="search">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search by title, author or seller"
            aria-label="Search books"
            autoComplete="off"
            spellCheck="false"
          />
        </div>

        <button type="button" className="btn-sell" onClick={onPost}>
          <span className="btn-sell-long">Sell your book</span>
          <span className="btn-sell-short">Sell</span>
        </button>

        <button
          type="button"
          className="chat-btn"
          onClick={onShowChats}
          aria-label={chatUnread > 0 ? `Chats, ${chatUnread} unread` : "Chats"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.5A8 8 0 1 1 21 12z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
          {chatUnread > 0 && <span className="chat-badge">{chatUnread}</span>}
        </button>

        <AccountMenu
          session={session}
          checking={checkingSession}
          myCount={myCount}
          favouriteCount={favouriteCount}
          chatCount={chatCount}
          onShowChats={onShowChats}
          view={view}
          onShowBrowse={onShowBrowse}
          onShowMine={onShowMine}
          onShowFavourites={onShowFavourites}
          onSignOut={onSignOut}
          onSignIn={onSignIn}
        />
      </div>
    </header>
  );
}
