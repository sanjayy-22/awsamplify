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
  profile,
  myCount,
  showMine,
  onToggleMine,
  onSaveProfile,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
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

  const initial = profile?.name?.trim()?.charAt(0)?.toUpperCase();

  function handleSave(event) {
    event.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) return;
    onSaveProfile(clean);
    setName("");
    setOpen(false);
  }

  return (
    <div className="account">
      <button
        ref={buttonRef}
        type="button"
        className="account-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={initial ? "avatar" : "avatar avatar-empty"}>{initial || <UserIcon />}</span>
        <span className="account-label">{profile ? profile.name : "Account"}</span>
      </button>

      {open && (
        <div className="account-pop" ref={popRef} role="menu" aria-label="Account menu">
          {profile ? (
            <>
              <p className="pop-hello">Signed in as</p>
              <p className="pop-name">{profile.name}</p>
              <button
                type="button"
                role="menuitem"
                className="pop-item"
                onClick={() => {
                  onToggleMine();
                  setOpen(false);
                }}
              >
                {showMine ? "Show all listings" : `My listings (${myCount})`}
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
            </>
          ) : (
            <form onSubmit={handleSave}>
              <p className="pop-hello">Your account</p>
              <p className="pop-hint">Add your name so buyers know who is selling.</p>
              <label className="pop-label" htmlFor="account-name">
                Display name
              </label>
              <input
                id="account-name"
                className="pop-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Sanjay"
                maxLength={40}
              />
              <button type="submit" className="btn-primary pop-save" disabled={name.trim().length < 2}>
                Save name
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
