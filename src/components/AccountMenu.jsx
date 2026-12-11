import { useEffect, useRef, useState } from "react";

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function AccountMenu({
  session,
  checking,
  myCount,
  favouriteCount,
  chatCount,
  view,
  onShowBrowse,
  onShowMine,
  onShowFavourites,
  onShowChats,
  onSignOut,
  onSignIn,
}) {
  const [open, setOpen] = useState(false);
  const popRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function onPointerDown(event) {
      if (
        popRef.current &&
        !popRef.current.contains(event.target) &&
        !buttonRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const label = session?.user?.name || session?.user?.email || "Account";
  const initial = label.trim().charAt(0).toUpperCase();

  if (!session) {
    return (
      <div className="account">
        <button
          type="button"
          className="account-btn"
          onClick={onSignIn}
          disabled={checking}
          aria-label={checking ? "Checking sign-in" : "Sign in"}
        >
          <span className="avatar avatar-empty">
            <UserIcon />
          </span>
          <span className="account-label">{checking ? "Checking..." : "Sign in"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="account">
      <button
        ref={buttonRef}
        type="button"
        className="account-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar">{initial}</span>
        <span className="account-label">{label}</span>
      </button>

      {open && (
        <div className="account-pop" ref={popRef} role="menu" aria-label="Account menu">
          <p className="pop-hello">Signed in as</p>
          <p className="pop-name">{session.user.email || label}</p>

          <button
            type="button"
            role="menuitem"
            className="pop-item"
            onClick={() => {
              onShowBrowse();
              setOpen(false);
            }}
          >
            {view === "browse" ? "\u2713 Browse books" : "Browse books"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="pop-item"
            onClick={() => {
              onShowMine();
              setOpen(false);
            }}
          >
            {view === "mine" ? "\u2713 " : ""}My listings ({myCount})
          </button>
          <button
            type="button"
            role="menuitem"
            className="pop-item"
            onClick={() => {
              onShowChats();
              setOpen(false);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ marginRight: 8, verticalAlign: "-2px" }}>
              <path
                d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.5A8 8 0 1 1 21 12z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            Chats ({chatCount})
          </button>
          <button
            type="button"
            role="menuitem"
            className="pop-item"
            onClick={() => {
              onShowFavourites();
              setOpen(false);
            }}
          >
            {view === "favourites" ? "\u2713 " : ""}Favourites ({favouriteCount})
          </button>
          <button
            type="button"
            role="menuitem"
            className="pop-item pop-item-quiet"
            onClick={() => {
              onSignOut();
              setOpen(false);
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
