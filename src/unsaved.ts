// =============================================================================
// EH3D-STUDIO - src/unsaved.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* Edits that are not saved, and the route of the page held while somebody has some: going to another page, or signing out, asks first. GPL-3.0-or-later. */
import { useCallback, useEffect, useRef, useState } from "react";
import { parseRoute } from "./model";

let holders = 0;

/** Says that an editor holds edits that are not saved; call the result when it no longer does. */
export function holdUnsaved(): () => void {
  holders += 1;
  let held = true;
  return () => {
    if (held) holders -= 1;
    held = false;
  };
}

export const hasUnsaved = () => holders > 0;

/** The route of the address. While there are unsaved edits another page is not opened: `waiting` is true until the person says to drop them (`drop`) or to stay (`stay`). */
export function useGuardedRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  const here = useRef(window.location.hash);
  const [away, setAway] = useState<{ go: () => void } | null>(null);

  const open = useCallback((hash: string) => {
    here.current = hash;
    window.location.hash = hash;
    setRoute(parseRoute(hash));
  }, []);

  useEffect(() => {
    const on = () => {
      const next = window.location.hash;
      if (next !== here.current && hasUnsaved()) {
        // the address goes back to the page that is shown, and the person is asked
        window.history.replaceState(null, "", here.current || "#/");
        setAway({ go: () => open(next) });
        return;
      }
      here.current = next;
      setRoute(parseRoute(next));
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, [open]);

  /** Does `leave` at once, or asks first when there are unsaved edits. */
  const guard = useCallback((leave: () => void) => (hasUnsaved() ? setAway({ go: leave }) : leave()), []);
  const drop = () => {
    const next = away;
    setAway(null);
    next?.go();
  };
  return { route, open, guard, waiting: away !== null, drop, stay: () => setAway(null) };
}
