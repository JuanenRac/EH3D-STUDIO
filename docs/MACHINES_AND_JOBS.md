# Machines and jobs

The page **Machines and jobs** (group Services) uses the plugins, the generic queue and the stream of events of EH3D-SERVER (`/api/v1/plugins`, `/work/...`, `/events/stream`, `/notifications`; `docs/MACHINE_PLUGINS.md` of that repository). Code: `src/pages/WorkPage.tsx`, `src/components/AtcEditor.tsx`, `src/services/work.ts`, `src/services/atc.ts`, `src/services/events.ts`.

## Stop every machine

A red button on every page (two clicks) sends `POST /stop-all` and lists how each machine ended; nothing is called stopped unless the server says so. With no report (no answer, or an older server) every machine the page can list is asked one by one and the page says that nothing is confirmed. It is a stop by software, not a hardware emergency stop. It has been tested against doubles of the server only.

## Tabs

* **Jobs:** the queue and history with filters (machine, state, mine, words), progress, position in the queue and the history of each job. Start, confirm, resume, stop and delete ask twice; hold and resume are offered only when the plugin can hold. Below it, the form to prepare a job: the machine, a name and the request of the plugin as JSON (a template per kind). A refusal `bad_rack` is told with the place and the tool.
* **Machines:** the machines of every plugin with their state and job, the safe actions of the next section (a stop button for a busy machine that cancels its job, asks twice), the plugins, and, for an administrator, adding and removing the machines of a plugin that keeps its own (`demo`).
* **Nodes:** the feeder and head nodes of the pick-and-place machines (next section).
* **Printers:** the 3D printers the server watches, read only (below).
* **Live events:** the stream, with filters by machine, job and kind of event.
* **Tool places:** the table tool to place of the `rack` of the second version of the request (`docs/ATC_CHAIN.md` of the server). It warns, as BUNGARD-GUI does, of a tool without a place, a place shared by two tools and a place the machine does not define, and finds before sending the other refusals of the server (the test pin, the tool in the chuck, `first`, the number of places). The result goes into the request of the job.
* **Notifications:** from `/notifications` and from the stream; mark one or all as read.

## Scheduled jobs

With `job_schedule_enabled` on (the security page; off by default), the form of the queue also takes a date and time and **Schedule** keeps the request for it (`/work/schedules`). The time is that of the browser, which is named under the field; it is sent as an instant, so the zone of the server does not move it, and a time the change of the clocks skips is refused. **At its time the server only puts the job in the queue, held, and notifies who scheduled it: nothing starts and no machine moves.** A schedule that is too late is shown as missed and nothing is queued. The card lists each one's own (an administrator sees all) and removes them. A server without the route, or with the switch off and nothing kept, shows no card. Code: `src/components/ScheduledJobs.tsx`, `src/services/schedules.ts`.

## The stream

`EventSource` cannot set a header, so each connection asks for a one-use ticket (`POST /tickets`). When it ends, the feed waits 1, 2, 4... up to 30 seconds, asks for a new ticket and connects again with `last_event_id`; a `hello` that says `resync`, or an event `resync`, makes the page read the lists again. After eight failures in a row it stops and offers a button. There is one stream per tab, opened while a page that follows it is shown, so the limit of clients of the server (`429 too_many_clients`) is respected. The filters are applied in the page.

## Safety of the machines of the plugins

The plugins `laser`, `pnp`, `pcb`, `cnc`, `gerber`, `cam`, `printer3d`, `vision` and `cad` have only run against simulators. Code: `src/services/safety.ts` (the rules) and the **Machines** tab of `src/pages/WorkPage.tsx`.

* **Simulator only:** a machine whose `detail` says `simulator_only` or `evidence: "simulator"` (or whose plugin does so in its capabilities) wears the badge *SIMULATOR ONLY*; no machine is shown as proven on hardware.
* **Interlocks in red:** `latched`, `estop_latched` and an alarm (`alarm`, or the state word `Alarm` of a router) are badges next to the state; a machine that says its queue starts by itself (`auto_start_queue`) is called out too. The other short facts of `detail` are listed under the name.
* **Emergency stop:** for an operator (`jobs:cancel`), one touch and no question. A router, a 3D printer and a laser stop by `POST /work/machines/{id}/emergency-stop` (and latch), with a job or without one; a server from before the laser had that route (404 or 501) is asked to cancel the job instead. Any other machine stops by cancelling its job, so it is offered only while a job runs. When the answer says `controller.sent: false` the stop did **not** reach the controller of the machine: a box says so, with the reason of the server, and stays until the person closes it. It is not offered for a machine that is already held. A stop that gets no answer is sent once more.
* **Release:** for an administrator (`machines:manage`), only for a held machine whose plugin has a route (`release` for a router and a printer, `laser/release` for a laser), and the button asks twice.
* **A person starts a print:** a print of a 3D printer waits in the queue with the note that a person must start it; the start asks twice like every start. Studio never switches a queue to start by itself.

## The nodes of the pick-and-place machines

The tab **Nodes** (`src/components/PnpNodes.tsx`, rules and client in `src/services/pnp.ts`) lists `GET /api/v1/pnp/nodes`: name, id, kind (feeder or head), machine, address, whether the node has a token (the server sends `********`, which Studio never shows), its health (`unknown`, `disabled`, `ok`, `warn`, `fail`, `safe`, `unreachable`, `refused` or `silent`), whether it is ready (only `ok` and `warn` are), the last error of its poll, the counts the node said last (feeders online, low, empty and faulted; nozzles, pump and faults of a head) and the good and failed polls. The server asks the nodes on a timer; Studio never reaches a node by itself, it asks the list again when the websocket of the server (`/api/v1/events`, with a ticket) sends `{"type":"pnp_node","id","health","ready"}`, and mends that connection with a wait that grows from 1 to 30 seconds. With the switch `pnp_nodes_enabled` off the server answers `501 pnp_nodes_off` and the tab says so.

* A node goes to its safe state when the server does not ask it for `link_lost_ms` (a head, 2000 by default; a feeder `server_lost_ms`, 15000). The row of each node says that time, and when the server asks it too slowly (`warnings` and `poll_too_slow` of the list) the tab shows a box with the interval, the time and what to change (`pnp_node_poll_s`, 1 by default).
* A viewer reads. An operator (`jobs:prepare`) can ask a node now (`POST /pnp/nodes/{id}/poll`; not offered for a node that is switched off). An administrator (`machines:manage`) registers (`POST`), changes (`PUT`) and removes (`DELETE`) nodes; saving and removing ask twice.
* The form checks the id (lower-case letters, digits and hyphens, up to 32), the name (up to 64 characters), `host:port` and a token with no spaces before it sends anything; the server judges again (`bad_pnp_node`, `pnp_node_exists`, `pnp_nodes_full`). A token left empty in the form of a node that has one is sent as `********`, which the server reads as "keep it".
* **Firmware versions.** The same tab lists `GET /api/v1/nodes/versions` (feeder, head and drill head nodes): the version each node says, the one the server expects (`node_version_feeder`, `node_version_head`, `node_version_drill_head` in `server.cfg`) and how they compare. This list is read only. With `node_versions_enabled` off the card says so.
* **Firmware update of the drill nodes** (`src/components/NodeUpdate.tsx`, client in `src/services/nodeupdate.ts`; the contract of the server is its `docs/NODE_UPDATE.md`). The card is drawn only while `GET /api/v1/node-updates` answers `enabled: true` (`node_update_enabled`, off by default) and only for an administrator who signed in, never for a token. Register (`POST` with the password of the login typed again, the key is shown once and kept nowhere), revoke (`DELETE`, two touches), ask the version (`GET .../info`), check an image with its `.sig` (`POST .../image`, nothing is written; the hash the server answers is compared with the one of the file) and confirm that very image (`POST .../send` with `confirm: true`, two touches, never sent by itself or twice). The server writes the node in one request, so the bar shows stages and seconds, not bytes. Afterwards Studio asks the node for its version every 3 s, 30 times, and says done only when it is the new one; with no answer to the sending it says that the result is not known. The image is sent only with the password of the login typed again (and a code with the second step on). A node registered over HTTPS shows a certificate of its own: nothing is asked of it until a person compares its fingerprint with the one of the panel of the node and confirms it, also with the password; a node that shows another certificate afterwards gets nothing and offers no new confirmation.
* Everything seen here was seen against a simulator: nothing has run on a real feeder or head.

## The 3D printers, read only

The tab **Printers** (`src/components/Printers.tsx`, rules and client in `src/services/printers.ts`) shows `GET /api/v1/printers` (contract `eh3d.printers.status/1`): for each printer its health, state, temperatures with their targets, progress, time left (marked when the server estimated it), layers, job and whether it has a camera; Studio never receives the access code or key of a printer, nor a camera picture or address. The list has no control at all: no button, field or form that reaches a printer, and its client only knows how to `GET` it (the panels of the next section are for the machines of the plugins). Printers are registered on the server (`docs/API.md` there), not here.

* **Warnings:** a box lists what a person should see now (firmware stopped, error, failed print, alerts of the printer, paused, access refused, certificate not trusted, answer not understood, no answer, old information). What appears while the tab is open is also told in the line of news, a finished print too, with the sound of the alerts when they are on.
* The list is asked again at the refresh rate of Studio while the tab is shown. A value the printer did not say, or an impossible one, is shown as unknown, never as zero; an answer that is not the contract is an error, not an empty list. When the server stops answering, the last list stays with a line that says it is old.
* With `printers_enabled` off the server answers `501 printers_off` and the tab says so.
* Everything seen here was seen against a simulator: nothing has run on a real printer.

### The printers in plain words and how their prints went

Under the table of the printers, the card **Printers in plain words and their last prints** (`src/components/PrinterWords.tsx`, rules and client in `src/services/printeraccess.ts`) asks, for each printer of the list (at most 16), `GET /api/v1/printers/{id}/access?lang=` (contract `eh3d.printers.access/1`, in the language of Studio) and `GET /api/v1/printers/{id}/history?limit=50` (contract `eh3d.printers.history/1`); role viewer, scope `machines:view`. Both are reads: the server only turns what the printers already said into words and keeps a bounded list of how the prints ended.

* **What is shown:** one sentence for the state with a badge for how urgent it is (calm, for your information, needs attention, urgent), each alert of the printer explained in a few plain words with its code, and the last prints (started, paused, went on, finished, failed, cancelled, error, emergency stop) with their moment, job and alert codes.
* **Sound and voice:** the server says what is worth a sound (`sound`) and a voice (`speak`) and Studio decides: it plays the note of the alerts once when something new that the server marks with a sound appears (only with the sounds of Studio on, and not for what was already there when the page opened), and **Read aloud** appears only when the server has a text worth a voice and the browser has a voice. A `large_text` answer is drawn bigger. When the answer says `voice.offered` (the server has a voice program and its switch `voice_engine` is on, which is off by default and loosens security when it is turned on, so the settings page asks for the confirmation of a looser value), a second button, **Hear it with the voice of the server**, asks `GET /printers/{id}/access/voice` and plays the WAV it gives (`src/components/PrinterWords.tsx`, `src/services/printeraccess.ts`); nothing is asked of the voice route until the button is pressed. A box, off every time the page opens and never kept, plays it by itself for a notice that is new and urgent. `204` is told as nothing urgent to say; `409 voice_off`, `502 voice_failed` and a browser with no `Audio` are told in a sentence and the voice of the browser reads the text instead. The program, its arguments and its time limit (`voice_program`, `voice_args`, `voice_timeout_s`) are only set in `server.cfg` and are shown on the settings page as such. Tried against a simulated server only: no speech program was heard.
* **Older servers:** a server without the two routes (404 or 501 that is not `printers_off` or `unknown_printer`) is told in one sentence, not as an error. An urgency or a sound that Studio does not know is shown as needing attention and as no sound; an event of a kind Studio does not know is not shown; every text is cut and has its control characters taken away.
* The words come from the server in the eight languages and no native speaker has reviewed them. Everything seen here was seen against a simulator: nothing has run on a real printer.

## The machines of the server, one by one

Each of these panels is drawn only when the server has a machine of its plugin, asks nothing until the person opens it, and offers only what the role allows. Code: `src/components/BambuState.tsx`, `BambuOrders.tsx`, `PrinterMachines.tsx`, `CncPosition.tsx`, `PnpFeeders.tsx`; `src/services/bambustate.ts` and `machineops.ts`. Tried against a stand-in of the server only.

* **A Bambu Lab printer (tab Printers).** **Read the printer** asks `GET /work/machines/{id}/state` and shows the state, the temperatures, the print, the fans, the light, the spools of the AMS and the alerts with their code; a value the printer did not say is a dash. It asks again after `next_read_in_s` (never under 5 s) until **Stop reading**, a refusal or leaving the tab. When the server says it keeps the certificate of the printer (`detail.access.certificate_remembered`), an administrator (`machines:manage`) can make it forget it (`POST /work/machines/{id}/bambu/forget-certificate`, asked twice).
* **A 3D printer of the plugin `printer3d` (tab Printers).** The heaters (`GET .../temperatures`) with their limit, and the layer (`GET .../layer`). An operator (`jobs:start`) sets a target with `PUT .../temperatures`, asked twice and not above the limit; switching a heater off takes one click. An administrator reads, makes, replaces and removes the key for the programs written for Moonraker or OctoPrint (`.../compat/key`): it is shown once and writes only when that was ticked.
* **A CNC machine (tab Machines).** Where it is (`GET .../position`): machine and work position, state, spindle and overrides. Moving it by hand is in the card below (see *Moving by hand and test fire*).
* **A pick-and-place machine (tab Nodes).** The feeders (`GET .../feeders`); an operator (`jobs:prepare`) declares, refills or empties a slot (`PUT .../feeders`).

## Sharing, artifacts, tasks, slicing and copies on the free printers

- **The report of a Gerber job.** The jobs of a `gerber` machine have **Layers and findings** (`GET /work/jobs/{id}/layers`, `.../findings`; role viewer, scope `machines:view`). It asks only when opened, shows the layers and the board and, for a `drc` or `report` job, the findings 100 at a time, narrowed on the server by `severity`, `layer` and `rule`, with the verdict. A `load` job (`409 not_in_state` for the findings) is said to have none; `501 not_supported` is the refusal of any other plugin.
- **The Sharing tab.** `/projects` and `/artifacts` with their shares (`GET` of the shares only for the owner and the administrators: for anybody else Studio says that it is not told). A sharing (`POST .../shares`, operator) is for a user name or `token:<id>`; an artifact is shared for reading only, a project for reading or for reading and writing; both the sharing and the withdrawal (`DELETE .../shares/{who}`) are asked twice. `shares_off` is the refusal when the switch of the server is off. An administrator deletes an artifact (`artifact_in_use` is the refusal of one a project still points to).
- **The computing tasks** (`/tasks`, `/tasks/kinds`; scopes `tasks:read`, `tasks:run`): they never touch a machine. A task is made only from an engine that `/tasks/kinds` says is available, with an `idempotency_key` per attempt; `tasks_off` is told with its sentence and nothing is offered.
- **The slicer** (`POST /slice`, operator, `jobs:prepare`; the server needs `slice_enabled`): the file (STL or 3MF, up to 24 MB) or the id of an artifact, with the printer as the profile, the layer height from 0.05 to 1 mm and the infill from 0 to 100 %. The program comes back inside the limits of the printer or as a refusal; it can be kept as an artifact. Nothing is sent to a machine.
- **Copies on the free printers** (`POST /work/farm/jobs`, operator, `jobs:prepare`): 1 to 16 copies of a request of the plugin `printer3d`, asked twice. Each copy waits in the queue of its printer and a person starts it from the list of jobs; the server starts nothing here. The answer says where each copy waits, how many could not be placed and the printers that refused with their code.
- **Moving by hand and test fire** (tab Machines, `src/components/HandMove.tsx`, `src/services/hand.ts`; operators only, for CNC and laser machines). The server has a switch for both, `hand_motion_enabled`, **off by default**: while it is off the card only says that it is off. The card is closed until **Activate**, and every activation asks the person to confirm that the machine is in view and its work area is empty, and asks for the password again (`POST /auth/motion-unlock`): the server checks it, keeps the permission only for this login and lets it run out after `motion_unlock_s` seconds without use (300 by default). Each move or test fire goes only while its button is held (mouse, finger, Space or Enter): `POST /work/machines/{id}/hold`, a beat while it is held and a release when it is let go. Letting go, leaving the button, Escape, the window losing the focus, another tab, closing or leaving the page, the network going and leaving the panel all release it, and the server ends a hold whose beats stop. A latched machine has no buttons. Steps, feed and the test fire of a laser are settings of this browser. The test fire of a real laser outside a job may be refused by the server, which says why. Tried against doubles of the server only: nothing was tried on a machine.

## The hash and the authorization of a job

Every job of the queue carries `toolpath_sha256`, the hash of what it will do, and `authorization` (who, when and for which hash). The queue shows the short hash and a badge (not authorized, authorized, or out of date when the hash changed after the authorization); the full hash and who authorized it are in the detail of the job. A person with the scope `jobs:authorize` (operator or above) authorizes a queued job with `POST /work/jobs/{id}/authorize` and a second touch, and the start sends the same hash (`POST /work/jobs/{id}/start` with `{"toolpath_sha256"}`), so the server refuses with `409 stale_authorization` a job that is no longer the one that was shown. After `stale_authorization` or `authorization_required` (while `work_require_authorization` is on) the job opens with its present hash; `pnp_node_not_ready` says that a node of the machine is not ready. A job without a hash starts with an empty body, as before.

## Orders that set a machine going

- Start, confirm, resume and "go on" are sent once: the same order is not sent again while it is on its way, nor for a second after the server takes it. A stop is never held back.
- Confirm and Resume ask "Sure?" like Start, on the overview, the job page, the Monitor list and the queue: the first click only arms the button.
- The second click of a double click does not answer "Sure?", does not start from the summary and does not release the latch of a machine.
- While the last request for a job or for the list failed, Start, Confirm, Resume and "go on" are off. The stop stays.
- An order with no answer (or a 502 or 504) says that it may have arrived; a stop that did not get there says that it has not reached the server.
- A G-code program the server refuses (`422 bad_gcode`) is shown with the line and the reason of the server.

## Roles

A viewer sees; an operator prepares, starts, holds and cancels; an administrator also manages the machines of the plugins.

## What has been tried

Against a stand-in of the server and a false `EventSource`. Never with a real machine.

## Holding a drilling or routing job

- Pause is offered on any running job. A drilling or routing job stays running until the end of the hole or path it is on and then waits with the head clear; Studio says so when Pause is pressed.
- Its waits are let go with Resume. With the spindle stopped there are two, before the spindle starts and before the head goes back down; each is answered by naming the question on screen, and an order is not sent twice by a double click.
- A tool change and the start of the spindle keep Confirm.
- The work queue of the server only lets go a plain hold: a wait that switches the spindle on is answered from the page of the job.

## The settings of single objects of a laser job

The tab of the laser machines (**Laser**) has the panel **Settings of single objects** for an operator (`jobs:prepare`). The person types or loads the vector job (the `paths` and the `operations`, as JSON; the paths may carry `id`, `name` and `part`) and **List the objects** asks `POST /work/machines/{id}/laser/objects`: each object has its identity (the `id` of the path cleaned, or `s` and its place; a repeated one gets `~2`, `~3`), name, layer, strokes and length, with the layers the operations give and the limits of the machine. For each object the person may type a power, a speed, a number of passes, a mode (cut, engrave, skip) and a layer to move it to; an empty field leaves what the layer says.

* **The rules are shown before anything is sent.** `src/services/laserobjects.ts` holds the same rules as the server, in the same order, with the codes of the contract of the laser program (`PHOENIX-LASER-OBJ-*`): never more power than the layer or the machine, never less speed than the layer or more than the machine, never more passes than the machine allows, a layer of the job, a number of changes not over the limit. A change that would be refused shows the sentence of its code (in the eight languages) and the object, and the check button stays shut.
* **Limits only get harder.** The number of changes can be lowered from what the machine says (never over 1000) and `clamp` (bring a value back to the limit) is offered only when the machine takes it (`limits.on_excess` of the list); otherwise `reject` is sent.
* **The check.** **Check with the server** sends the changes (`POST /work/machines/{id}/laser/objects/check`) with the digest of the list they were made for. The server answers with the changes, the notes of what was brought back, and `applied: false` and `forwarded: false`: it only checks for now, so the panel says that nothing was applied to the job and nothing was sent to the machine. A rule the server breaks that Studio let through is `422 bad_objects`, shown as the sentence of its code and the object. The keys, ranges and codes are in the section `objects` of the copy of the settings contract (`src/data/settings-contract.json`).
* Not tried against a laser; the Android and iPhone apps have the same panel.

## Adjusting a laser job that runs

The tab of the laser machines has the panel **Adjust a laser job that runs** for an operator (`jobs:start`). It is offered only while the machine says `detail.live_adjust.enabled` (the key `laser_live_adjust` is set in `server.cfg` only and is off by default; the panel says so when it is off) and a job runs or is held on it.

* **Whole percents inside the bounds the server gives.** The power and the speed are typed as whole percents of what the job was planned with, from the lowest to the highest value of `detail.live_adjust.bounds`; an empty field leaves that value as it is, and nothing outside the bounds or that is not a whole number is sent (`src/services/laseradjust.ts`).
* **The server decides.** The request is `POST /work/machines/{id}/laser/adjust` with only the values typed; `422 laser_adjust_limit` and `409 laser_adjust_off` keep their sentences, and the panel shows the values in force that the answer gives and whether they were applied to the simulator or to the controller.
* Studio may raise the power or slow the head inside the bounds (the phone apps only lower the power and raise the speed). Not tried against a laser or a real controller.

## The radius of the cutter

- A routing job whose view says `cutter_applied` shows that its paths are moved by the radius of the cutter; the warning `cutter_paths_as_sent` says that they are used as sent, and `compensate_without_cutter` that compensation was asked on a machine that declares no cutter, so nothing was moved. The page of a job and the summary before the start write every warning of the view (the 12 of the catalog of the server, `docs/warning-codes.json`, kept in `src/data/warning-codes.json`) in the language of the person: Studio's own sentence with the numbers where it has one, the sentence of the catalog for the others (and the name that `rack_unknown_field` gives), and the code itself for one it does not know yet.
- `422 cutter_does_not_fit` refuses a job whose cutter does not fit in one of its paths. After `422 paths_changed` the job is read again, to be looked at before it is started again.

Checked against a simulated server only; not tried on a machine.
