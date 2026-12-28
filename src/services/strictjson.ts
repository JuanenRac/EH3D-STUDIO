// =============================================================================
// EH3D-STUDIO - src/services/strictjson.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The reading of a JSON record of an `.eh3d` file, as the readers of the suite do it: a record that names a member twice in one object, holds half a surrogate pair or a number
 * out of range, or nests deeper than 128 levels is not read, because two programs could take different things from it. GPL-3.0-or-later.
 */
export const MAX_DEPTH = 128;

const WHOLE_NUMBER = /-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y;

/** Whether half of a surrogate pair stands alone in the text. */
function loneSurrogate(text: string): boolean {
  return /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(text);
}

/** The value of the text, or an error when it is not one JSON value that every reader takes the same way. */
export function strictJson(text: string): unknown {
  // the grammar is checked by the reader of the language; what follows walks a text that is known to be JSON
  const value: unknown = JSON.parse(text);
  // one set of names per open object, `null` for an open array
  const open: (Set<string> | null)[] = [];
  let expectName = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "{" || c === "[") {
      if (open.length === MAX_DEPTH) throw new Error("nested too deep");
      open.push(c === "{" ? new Set<string>() : null);
      expectName = c === "{";
    } else if (c === "}" || c === "]") {
      open.pop();
      expectName = false;
    } else if (c === ",") {
      expectName = open[open.length - 1] instanceof Set;
    } else if (c === '"') {
      let end = i + 1;
      while (text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
      const word = JSON.parse(text.slice(i, end + 1)) as string;
      if (loneSurrogate(word)) throw new Error("half a surrogate pair");
      const names = open[open.length - 1];
      if (expectName && names) {
        if (names.has(word)) throw new Error("a member name appears twice in one object");
        names.add(word);
      }
      expectName = false;
      i = end;
    } else if (c === "-" || (c >= "0" && c <= "9")) {
      WHOLE_NUMBER.lastIndex = i;
      const found = WHOLE_NUMBER.exec(text)!;
      if (!Number.isFinite(Number(found[0]))) throw new Error("a number out of range");
      i += found[0].length - 1;
    }
  }
  return value;
}
