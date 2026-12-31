// =============================================================================
// EH3D-STUDIO - src/components/ErrorBoundary.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* A fault while a part of the screen is drawn must not leave the whole window empty, with the stop buttons gone with it: the part that failed says so and offers to
 * load the page again. */
import { Component } from "react";
import type { ReactNode } from "react";
import { startLang, text } from "../i18n";

export class ErrorBoundary extends Component<{ children: ReactNode; whole?: boolean }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // the language the shell wrote on the document; this part cannot rely on the context that may be what failed
    const lang = startLang(document.documentElement.lang, navigator.languages ?? [navigator.language]);
    return (
      <div className="lost" role="alert">
        <p>{text(lang, this.props.whole ? "err_app" : "err_page")}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {text(lang, "err_reload")}
        </button>
      </div>
    );
  }
}
