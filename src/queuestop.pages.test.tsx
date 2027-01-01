// =============================================================================
// EH3D-STUDIO - src/queuestop.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The stop of a job of the queue, and a stop that found nothing to stop, against doubles of the server. Nothing here has run against a machine. */
import { afterEach, describe, expect, it } from "vitest";
import { text as say } from "./i18n";
import { WorkPage } from "./pages/WorkPage";
import { button, click, show, unmount } from "./services/pagekit";
import { fakeServer, refusal } from "./services/testkit";
import { readStop } from "./services/safety";
import { WorkClient } from "./services/work";
import { ServiceHttp } from "./services/http";

afterEach(unmount);

const job = { id: "w-1", name: "Board", machine: "p1", plugin: "printer3d", state: "running", owner: "ana", created: 1, progress: 10 };

describe("the stop of a job of the queue", () => {
  it("is sent once more when no answer came", async () => {
    let asked = 0;
    const server = fakeServer({
      "POST /work/jobs/w-1/cancel": () => {
        asked += 1;
        if (asked === 1) throw new TypeError("network");
        return { ...job, state: "stopping" };
      },
    });
    const client = new WorkClient(new ServiceHttp(() => "tok", server.fetcher, { retries: 0 }, async () => undefined));
    await client.stopJob("w-1");
    expect(asked).toBe(2);
  });

  it("is kept for after the sign in when the session was refused", async () => {
    const kept: (() => Promise<unknown>)[] = [];
    let asked = 0;
    await show(
      <WorkPage route="" />,
      {
        "GET /work/machines": () => ({ machines: [] }),
        "GET /plugins": () => ({ plugins: [] }),
        "GET /work/jobs": () => ({ total: 1, offset: 0, limit: 200, items: [job] }),
        "GET /notifications": () => ({ notifications: [] }),
        "POST /work/jobs/w-1/cancel": () => {
          asked += 1;
          return asked === 1 ? refusal(401, "unauthorized") : { ...job, state: "stopping" };
        },
      },
      { keepRefusedStop: (send: () => Promise<unknown>) => void kept.push(send) },
    );
    await click(button(say("en", "act_stop")));
    await click(button(say("en", "sure")));
    expect(kept).toHaveLength(1);
    await kept[0]();
    expect(asked).toBe(2);
  });

  it("is what the Stop button of the queue sends", async () => {
    let asked = 0;
    const p = await show(<WorkPage route="" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 1, offset: 0, limit: 200, items: [job] }),
      "GET /notifications": () => ({ notifications: [] }),
      "POST /work/jobs/w-1/cancel": () => {
        asked += 1;
        if (asked === 1) throw new TypeError("network");
        return { ...job, state: "stopping" };
      },
    });
    await click(button(say("en", "act_stop")));
    await click(button(say("en", "sure")));
    expect(p.sent()).toEqual(["POST /work/jobs/w-1/cancel", "POST /work/jobs/w-1/cancel"]);
  });
});

describe("a stop that found no job", () => {
  it("is read as nothing to stop, not as an order sent", () => {
    expect(readStop({ stopped: false, job: null }).kind).toBe("idle");
    expect(readStop({ stopped: true, job: "w-1" }).kind).toBe("sent");
  });
});
