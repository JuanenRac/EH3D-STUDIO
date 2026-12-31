<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center">🇺🇸 <b>English</b> | <a href="README_spa.md">🇪🇸 Español</a> | <a href="README_fra.md">🇫🇷 Français</a> | <a href="README_ita.md">🇮🇹 Italiano</a> | <a href="README_deu.md">🇩🇪 Deutsch</a> | <a href="README_zho.md">🇨🇳 中文</a> | <a href="README_jpn.md">🇯🇵 日本語</a> | <a href="README_por.md">🇵🇹 Português</a></p>

### The configuration panel of the EH3D server: the machines and their stations, the jobs, the users and the tokens of the programs, all structured and in the look of BUNGARD-GUI, in 8 languages.

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.4.1-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**Honesty check - what actually runs today:** a web application in React and TypeScript that signs in to EH3D-SERVER and shows and changes what it holds: the machines with their station, their node and their configuration files, the jobs, the users and the tokens, the live events. The client of the API, the rules of the forms, the menu by role and the 8 languages are covered by 1201 tests, and the pages have been looked at in a browser against a local server with simulated machines. **It has not been used against machines on a bench**, and the server does not terminate TLS yet.

---

> **Safety and security status:** this is not a safety system. Studio changes what a server that moves machines holds: a wrong node address or token, a wrong station or a deleted machine can stop a workshop or point a job at the wrong machine, and a token made here lets a program send jobs. The server checks the role of the person on every request; hiding a button is only a convenience. Over a plain network the token travels in clear text (the server does not terminate TLS yet): use it on the house network or through a VPN. The project is independent: it is not made, endorsed or supported by Bungard Elektronik.

## 📋 At a glance

| | |
|---|---|
| Version | `0.4.1` |
| Maturity | Functional |
| Tests | 1201 tests (`npm test`) |
| Stack | React 19, TypeScript, Vite |
| On real hardware | Not against machines on a bench: looked at in a browser against a local server with simulated machines |

**Jump to:** [Overview](#-overview) · [Architecture](#-architecture) · [Quick start](#-quick-start) · [Testing](#-testing) · [Structure](#-repository-structure) · [Related](#-related-projects)

## 🚦 Project status

Each line is one part of this repository and the light says how far it is today. It is written from what the repository can show (tests, builds, runs), not from what is planned.

🟢 Done and verified · 🟡 Works, with known limits · 🟠 Partly done or not verified yet · 🔴 Not done or not working

| Area | State | What it means here |
|---|---|---|
| Software | 🟡 | The application builds without warnings (typecheck, lint, build) and is served by the server at the root of its address; it has been run in a browser against a local server. |
| Tests | 🟡 | 1201 tests pass (`npm test`): the client of the API with its errors, the rules of names, passwords and addresses, the menu by role, the fleet by station, the actions of a job, the 8 languages, and the client against a simulated server that goes down, refuses, says nothing, expires the login or fails by chance. |
| Pages | 🟡 | Overview, machines by station, jobs, live events, machines, users and tokens, server, account, preferences and about are written; the jobs and the machines are managed against the real API of the server. No page has been tried by someone who is not the author. |
| Common services | 🟠 | Projects, machines and jobs, security and design reports are written and tested against a stand-in of the server; not against EH3D-SERVER running or on the CM5. |
| Languages | 🟡 | 8 languages in every text, the refusals of the server included; the texts are read by a test, but only English and a few phrases of the others have been read by a person. |
| Real machines | 🔴 | Nothing has been done with it on a bench: no machine has been added, no node reached and no job run through it on a real machine. |
| Documentation | 🟡 | README in eight languages, the settings of the server and how to put Studio on the CM5. |

## 🎯 Overview

* **Monitor:** the overview (machines free, running and waiting, jobs ready, active, done and failed), the machines under their stations with the progress of each job, the list of jobs with filters and their actions, and the live events of the server over its websocket.
* **Configure:** the machines (identifier, name, model, station, a node with its address and token or the simulator, the text of the two configuration files and the machine file), the users with their role, the tokens of the programs and the settings of the server, drawn from its contract: every setting and switch, changed here when the server lets it be changed while it runs. A login that is not an administrator reads the light, read-only view of the values in force (with an ETag) and sees them with the texts of Studio's own copy of the contract, and Studio says when the contract hash of the server is not the one of that copy.
* **Account:** the password of the person, the language, the theme and how often the pages ask the server again.
* **The look of BUNGARD-GUI:** the Forge theme by default (warm black, amber, cards with two cut corners, amber-outlined chips) and three more: Paper, Neon and Midnight.
* **Served by the server:** with `studio_dir` in `server.cfg` the server serves these pages at the root of its own address, so there is nothing else to install and no cross-origin setting.
* **A summary before a job starts:** the Start button of a job opens a window with what the job does, how long it takes, how far each axis goes (the dry run of the exact plan that the server measures) and what looks wrong in the file (a unit that is probably wrong, a work bigger than the table, a scale that is not 1, an axis that would go past its course); Start in the window starts it. The preferences have a switch for it (on by default); off, the button asks "Sure?" as before.
* **Pick-and-place nodes and the authorization of a job:** the Nodes tab of the jobs page lists the feeder and head nodes that the server keeps, with their health, whether they are ready and what they said last, and updates itself when the server says on its websocket that a node changed; an operator can ask a node now and an administrator registers, changes and removes nodes (each asked twice, the token never shown). The queue shows the hash of each job and who authorized it; a person with the scope `jobs:authorize` authorizes it, the start sends the hash that was shown, and a job that changed after it was authorized is refused and shown again with its new hash. Tried against a simulated server; never against a real feeder, head or machine. A head node with motors that says its nozzles are not confirmed parked has the button "Nozzles parked": an operator looks at the head, ticks that it was looked at, confirms twice and, on a locked login, types the password; it is never sent by itself. Tried only against a simulator.
* **Firmware update of the drill nodes:** with the server switch `node_update_enabled` on (off by default), an administrator who signed in registers a node on the Nodes tab (its key is shown once), chooses the signed image of a release, sees the version it would go from and to, confirms it and follows the node until it says the new version; every refusal of the server is said in the 8 languages. Tried against a double of the server only; never with a real node or image.
* **3D printers, read only:** the Printers tab of the jobs page shows the printers the server watches (Bambu Lab in LAN mode, Klipper through Moonraker, or simulated): state, temperatures with their targets, progress, time left, layers, camera and a box of warnings, with a line of news when something new goes wrong or a print finishes. It has no control: nothing can be sent to a printer from Studio. Seen against a simulator only.
* **The printers in plain words and their last prints:** under the table of the printers, a card shows what each printer says in a short sentence with how urgent it is, each alert explained in the language of Studio, and how its last prints went (read from the server, which only turns what the printers said into words). Studio plays the note of the alerts once for what is new and offers to read the text aloud when the server has one worth a voice and the browser has a voice. A server that does not have it yet is told in a sentence. Seen against a simulator only; nothing has run on a real printer. When the server says it has a voice of its own (the switch `voice_engine`, off by default), a second button plays the sound it makes, and a box, off every time the page opens, plays it by itself for new urgent notices; a refusal falls back on the voice of the browser.
* **Sharing, artifacts, tasks, slicing and copies on the free printers:** a Gerber job shows its layers and the findings of its check (read only, a page at a time, narrowed by severity, layer and rule); the Sharing tab lists the projects and the artifacts of the server and who they are shared with (a sharing is asked twice and taken back asked twice), and the computing tasks, which never touch a machine; the printers tab slices an STL or 3MF into a G-code program inside the limits of a printer of the server (it only makes the program) and places copies of a print in the queues of the free printers, where a person starts each one. Moving a CNC machine by hand and the test fire of a laser ask for the password again and work only while the button is held; letting go, losing the focus or leaving the page stops them. Tried against a simulated server only. Both are off on the server until an administrator switches `hand_motion_enabled` on, and arming the panel asks for a confirmation every time.
* **The machines of the server, one by one:** a Bambu Lab printer is read when asked (state, temperatures, print, spools and alerts) and an administrator can make the server forget the certificate it remembered for it; a 3D printer shows its heaters and layer, takes a target inside its limit (asked twice) and has the key for Moonraker and OctoPrint programs made, replaced or taken away; a CNC machine shows where it is; a pick-and-place machine lists its feeders and takes a refill. The settings of the server can be searched and narrowed to the ones not at their default. Tried against a simulated server only.
* **Revisions, records and printer files:** the Sharing tab lists the revisions of each project, which its owner or an administrator withdraws and restores (no file is deleted); the Nodes tab shows the processes of pick-and-place boards; the Laser tab keeps the results of material tests; and for a Bambu Lab printer read over the network an operator lists and downloads its files. Needs a server that has them; tried only against doubles.

## 🧩 Role in EH3D

EH3D-STUDIO is to EH3D-SERVER what ARMOR-STUDIO is to the ARMOR server: the one place where everything the server holds is configured and followed, structured and classified. The programs (EH3D-DRILLPRO, EH3D-ROUTEPRO, EH3D-BUNGARD-GUI, the touch screen of the machine) use the tokens made here and the machines set up here; the machines themselves are reached through their nodes.

## 🏛️ Architecture

<p align="center">
  <img src="images/architecture.svg" alt="EH3D-STUDIO architecture: who uses it, what it holds and what it depends on" width="100%">
</p>

How the parts of this repository fit together: who talks to it, what it holds and what it depends on. The picture is drawn from `docs/architecture.json` and checked against the code.

## 🖼️ Screenshots

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>The overview: machines free, running and waiting, and the jobs by state.</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>Machines under their stations, with the state and the progress of each job.</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>The jobs with their filters and the actions the role allows.</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>Preparing a job: the work typed in, the plan and the time the server works out.</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>One job: the plan with the holes already drilled, how far it has got and the buttons of its state.</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>One machine: what it is doing, what waits for it and the last jobs it finished.</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>The machines of the server: station, node and configuration files.</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>Users with their role, and the tokens of the programs.</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>The settings of the server, drawn from its contract: an administrator changes the ones the server lets a client change.</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>The Updates page: what is installed, the latest release on GitHub and what the helper of the server did.</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>The preferences: language, theme and refresh.</em></p>

## ✨ Features

* **Each role sees its own menu:** a viewer sees the pages of Monitor, the Server page and the Account pages; an administrator also sees Machines, Users and tokens and Updates.
* **Checks before it sends:** names, passwords and node addresses are checked in the form, and the refusal of the server is shown as a sentence in the language of the person.
* **Tokens shown once:** the token of a program appears when it is made and never again; the token of a node is never shown after it is saved. A token that has not expired can be given a new secret after a confirmation: the present one stops working at once and the new one is shown once.
* **Follows the server:** the fleet and the jobs refresh by themselves (or only when asked), and the live page reconnects when the link drops.
* **Updates:** a page for the administrator compares the installed server and Studio with the latest releases on GitHub, checks when asked and updates what is newer, showing what the helper of the server does while it works; when the server itself restarts, the page comes back by itself. The update needs `updates_dir` in `server.cfg` and the helper of EH3D-SERVER installed; it has been tested with stand-ins for GitHub and systemd, never on a real installation. An administrator can also put back the version that the last update left behind and empty the history of the updates. When the machine has the file of allowed signers (`/etc/eh3d-update.signers`), the helper installs only a release that publishes a valid `.sig` next to each file; this page does not show whether a release is signed.
* **Health, support and encrypted backup:** on the Server page an administrator sees processor, memory, disk and temperature of the computer of the server with their warnings, downloads a support bundle with no names or secrets and, when the server has `backup_enabled`, makes a backup of its data folder sealed with a password and restores one (applied when the server starts again). The password is kept nowhere. Tried against a double of the server only.
* **Fabrication (code and firmware):** in Design and factory, edit what a factory needs from an `.eh3d` file of a project: software projects and their sources, chips, images with SHA-256, programming steps with the irreversible ones confirmed by a person, and the licence inventory with its copyleft notice. Needs `fabrication_enabled` on the server (off by default); Studio builds, programs and signs nothing. Tried against doubles only.
* **Fabrication (assembly, test and product):** the same card also edits assembly (parts and steps with pictures and tightening torques), the test plan (instruments, limits, pass criteria, fixtures) and the product (variants, labels, packaging, manuals, declarations, spare parts, support). Tried against doubles and a local server only: no factory or instrument.
* **Package for a factory and its results:** export a signed package for one of five factory profiles (sources only when ticked, optional password per branch), signed outside the browser with `eh3d-project sign-request`; import a returned lot only when its signature verifies and it belongs to the same project, and see each unit with its serial number, programmed hash, tests and nonconformities. Tried against doubles only: no factory or real signature.
* **Prepare a job here:** pick the machine and give the work as the files the programs read (`.NCD` with its `.DTD`, `.PLT` with its `.RTD`) or as holes typed by hand (tool, x and y, with the feed, the speed and the extra stroke of each tool); look at the plan, the time and the travel the server works out, and keep the job ready. A job never starts by itself. A drilling file that does not declare how its numbers are written is not guessed: a list sends the format a person chooses (`drill_format`), and a refusal says in the eight languages what to choose.
* **One page for each job:** the plan with the holes already drilled filled in and the next one ringed, how far it has got, who made it and when, the tools, and the buttons that fit its state (start, confirm, stop, delete). The jobs that wait for the operator are at the top of the overview with their Confirm button.
* **Start asks once more:** the Start button of the job page, of the Monitor list and of the queue of a machine needs a second touch (the first one changes the button to "Sure?" and leaving it cancels), so a touch by mistake does not set the machine going.
* **Confirm and Resume ask too:** wherever a waiting or held job can be let go, the first click only changes the button to "Sure?"; the second one sends the order.
* **Stop every machine:** a red button on every page (two clicks) asks the server to stop every machine it drives and shows how each one ended. It is a stop by software, not a hardware emergency stop.
* **A list that can be worked with:** search by name, machine, person or state, five orders, a CSV of what is shown, and one button that clears the finished jobs; the overview adds up what the machines have done (jobs, holes, hours).
* **Alerts:** the title of the tab counts the jobs that wait for the operator, and, if the person turns it on, a sound and a notification of the browser say when a new one starts waiting.
* **Machines move between servers:** every machine can be copied, and the machines of a server can be exported to a file and imported into another one (the access tokens of the nodes are never exported).
* **The web panel of a node, one click away:** the Machines page and the form of a machine with an EH3D node link to the node's own panel, where the stop options (a stop empties the transmit FIFO, safe state on restart) are changed with the password. Studio changes neither of them and never sends that password. Not tried on a board.
* **One page for each machine, copies and a lost server:** the page of a machine shows what it is doing, the jobs that wait for it with their total time, and the last ones it finished; a job can be left ready in several copies at once (the same board many times); the drawing of a plan is saved as an SVG; and a red line says when the server stops answering, until it answers again.
* **The node of the drill head on the page of a machine:** when the machine's configuration names the node (`head_address`), the page shows its spindle speed, its temperature with the verdict of the node, the protect output and the camera model, a button that shows its camera (MJPEG) and, for an operator, a button that measures the table under the head; all of it goes through EH3D-SERVER, which holds the token of the node. Tested against a stand-in, never against a real node.
* **The spindle on the page of a machine:** everybody reads which spindle the machine carries (the original or the one with a drive), what happens to a job that asks for more than it gives, the limits of the spindle in use and the top speed to set in the node of the machine; an administrator changes the spindle and the safety switch (refuse the job, which is the default, or warn and cut the turns to the top of the spindle). When a job is prepared with the switch on `warn`, the plan lists what goes beyond the spindle, tool by tool; with `reject` the server refuses it and Studio says why. Not tried against a real machine.
* **Free G-code jobs and GRBL machines:** a machine can be a GRBL controller on a serial port of the server (port and baud rate; the server must be built with `--features serial`), and an administrator adds or changes it in Configure. In Prepare, a G-code program (pasted or loaded from a file) is previewed and kept ready like any job, with a safety switch to turn the coolant on again when it goes on, off by default. The spindle does not depend on that switch: the server starts the one the program had on after the operator confirms the resume, and the job says so before; when the server does not go on with a stopped job by itself, the page of the job keeps its reason. A running G-code job is held and resumed from the list, from its own page and from the overview, which say the line it has got to and what it waits for (a hold, or the wait before the first move of a job that goes on); a job that stopped offers to go on from where it stopped: the server kept what was asked, so the file is not picked again. Drilling and routing jobs take the tools that are switched off and the holes or paths already done, and the reference of the settings of the server lists `gcode_finish_wait_s` and `updates_dir`. Tried on the simulator and against a stand-in only, never against a real GRBL controller. An administrator can allow the `$` lines of GRBL (such as `$H`) per machine with a safety switch in Configure, off by default and with a warning.
* **Holding a drilling or routing job, and the radius of the cutter:** Pause also holds a drilling or routing job, which goes on to the end of its hole or path and waits with the head clear; Resume lets it go on, and with the spindle stopped it asks twice, never both with one click. A routing job says when its paths are moved by the radius of the cutter, warns when they are used as sent, and is looked at again when the server says its paths changed. Checked against a simulated server only; not tried on a machine.
* **The ring of LEDs and the last quality check on the page of a machine:** an operator turns the ring on or off and sets its level and tone, and everybody reads the verdict of the last check of the work. Tested against a stand-in, never against a real node.
* **A time limit on every request, and tokens you can audit:** a request that gets no answer ends as an error after 5 to 60 seconds, a page that asks again waits for the last request, the list of tokens of the programs says when each was last used and when it expires (and marks the ones not used for 90 days, and lets you give the days a new token lasts), a job says who started and who stopped it, the Server page shows the switches the running server reports, and every refusal of the server has a sentence in the 8 languages, checked against the list of codes the server publishes.
* **The common services of the server (not tried against the real server):** the explorer of the project store (tree, versions with SHA-256, upload, `.eh3dproj`, edit lock, conflicts of `If-Match` told as a warning), the machines and jobs of the plugins with the stream of events, the places of the tools in the changer, the sessions and the policy of the login, and the design reports of a project. Each role sees and can do only its own; the server decides in the end.
* **Pages of the board, laser and CAD plugins, and the attachments of an `.eh3d` file:** *Machines and jobs* has a page for `pcb`, `laser` and `cad` with their machines, example requests that fill the form of the queue (nothing is sent from there) and the report of each job; the three are simulators of the server. *Projects* opens an `.eh3d` file in the browser, lists its attachments, shows text and pictures and saves a copy of the rest, asking first for what can run; the file is not sent anywhere.

## 🔒 Security & Safety

| Threat | Defense |
|---|---|
| Someone who has not signed in | every page needs a login; the server refuses every request without a valid token (`401`), and five wrong passwords block the name for a while |
| A person doing more than their role allows | the menu and the buttons follow the role, and the server checks the role again on every request |
| A token read by someone else | the token of a program is shown once, the token of a node never again; the login token lives only in the browser of the person (in `sessionStorage`, so it is gone when the tab is closed; in `localStorage` only when the person ticks "remember me" at the sign-in) and goes only to the server the page came from; if the server has `auth_remember_cookie` on, "remember me" keeps no token in the page at all: it lives in an HttpOnly cookie that no script can read |
| A station key taken from a browser | the key of the station (`eh3dst_...`, `eh3d-studio.station-key` in `localStorage`) stays after signing out, so anyone who can use that browser can copy it; forget it in the card of the stations on the Security page, and an administrator deletes the station in the server |
| A wrong value sent to the server | names, passwords and addresses are checked before sending, and the server checks them again and refuses a configuration with a key that does not exist |

**What is not defended:** the server does not terminate TLS yet, so on a plain network the token and the passwords travel in clear text; a browser that someone else can use stays signed in until the person closes the tab (until the person signs out, if "remember me" was ticked) or the login ends (12 hours by default). Studio has had no independent review, and the checks of a form are a convenience: only the server is to be trusted.

## 🔌 Interfaces

| Interface | What it is | Where |
|---|---|---|
| REST API | everything the pages show and change goes through `/api/v1/` of EH3D-SERVER, with the login token as a bearer token | `src/api.ts` |
| Websocket | `/api/v1/events?ticket=...` for the live page, with a reconnection that waits longer each time | `src/pages/Monitor.tsx` |
| Server-sent events | `/api/v1/events/stream` with a ticket, `Last-Event-ID` and a reconnection that waits longer each time | `src/services/events.ts` |
| Browser storage | the login token (`sessionStorage`, or `localStorage` with "remember me"; only a note, `eh3d-studio.cookie`, when the login lives in a cookie), the language, the theme, the refresh, the alerts, the summary before a start (`confirm_start`), the last drill format (`drillFormat`) and the key of the station (`station-key`), under `eh3d-studio.*`; the last 8 G-code programs under `eh3d.gcode.*`, removed at sign out | `src/App.tsx`, `src/tokenstore.ts`, `src/stationkey.ts`, `src/jobtools.ts` |

## ⚙️ Configuration

Studio has no settings file of its own: the server's settings are in its `server.cfg` (the page Server shows them and changes the ones the server lets change while it runs), and what a person chooses is kept in their browser.

| Setting | Default | Range | What it does |
|---|---|---|---|
| `studio_dir` | none | a folder | in `server.cfg` of the server: serve the pages of this folder at its root |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | while developing (`run.sh`): the server the pages talk to |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | the language of the page |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | the theme of the page |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | seconds between two readings of the server (0: only when asked) |

## 🚀 Quick start

You need Node 22 or newer. To use Studio on the CM5, build the pages and tell the server where they are.

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

Copy `build/web/` to the CM5 (for example to `/opt/eh3d-studio`), put `studio_dir = /opt/eh3d-studio` in the `server.cfg` of the server and restart it: Studio opens at the address of the server, for example `http://cm5:18200/`. The first time, the page asks for the set-up code that the server prints on its console and makes the administrator.

## 🧪 Testing

`npm test` runs 1201 tests and all pass: the client of the API (the token, the body, the query, the errors, a network that fails, the paths with names that need escaping), the rules of names, passwords and node addresses, what is wrong with a machine, the menu of each role, the machines grouped by station, the counts and the actions of a job, and the 8 languages (every language has every text, the same placeholders everywhere, the two variants only with keys of the source, Chinese and Japanese in their own scripts, none written right to left). `npm run typecheck` and `npm run lint` pass as well. It also reads the examples of the answers that the tests of the server make, so an answer that changes without Studio following fails here. It also tests the time limit of every request (with a clock that is moved by hand), the polling that waits for the last request, the texts against the catalog of the error codes of the server, and the rules for the tokens of the programs. It also tests the safety of the machines of the plugins: the badge of a machine that has only run against a simulator, the interlocks in red, the emergency stop with no question for an operator and the release of a latch for an administrator only (asked twice), the print of a 3D printer that a person starts, and the four switches of the server that are off, against the simulated server and, next to the repository of the server, against its contract. It also tests the page of the settings of the server: the copy of its contract against the file of the server, the groups, the control of each type, the text in the language of the person, the default that can be restored, the range checked before sending, the restart that is needed, the role that may change a setting, the secret that is never shown, the refusals of the server with their text, and a key that nobody described. It also tests that an order that moves a machine is sent once (a double click does not answer the next question), that the second click of a double click does not confirm a start, that an order with no answer and a stop that did not arrive are said as they are, and that nothing starts from a page with old data.

## 🏗️ Build & Release

The version lives in `package.json` and in `eh3d.project.json`, and each version has its entry in [CHANGELOG.md](CHANGELOG.md). `build.sh` / `build.bat` install what is needed the first time and build the pages into `build/web/`; `test.sh` / `test.bat` run the type check, the lint and the tests; `run.sh` / `run.bat` open Studio in development against a server (`run.sh http://cm5:18200`).

## 🩺 Troubleshooting

| Symptom | What to do |
|---|---|
| The page says the server does not answer | Open `http://ADDRESS/api/v1/health` in the browser: it must answer `eh3d-server` and a version. If Studio is served by the server, the address of the page is the address of the server. |
| The page asks for a set-up code | The server has no user yet: the code is in its console (on the CM5: `journalctl -u eh3d-server`). |
| A page I need is not in the menu | The menu follows the role: machines and users and tokens are for administrators. |
| Saving a machine is refused with a configuration error | The machine file has a key that does not exist or a value out of range; the server refuses it instead of ignoring it. |

## 📂 Repository Structure

<p align="center">
  <img src="images/repository-structure.svg" alt="Repository structure of EH3D-STUDIO" width="100%">
</p>

<details>
<summary>Text version of the tree</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      the shell, the menu in four groups, what the pages share
│   ├── api.ts types.ts                          the client of the API of the server
│   ├── services/                                clients, rules and events of the four services
│   ├── data/                                    the copy of the settings contract of the server
│   ├── model.ts                                 roles, rules of the forms, fleet and jobs
│   ├── jobtools.ts attention.ts                 the job tools: holes, requests, plan, search, CSV
│   ├── tokenstore.ts                            where the login token is kept: this tab, or the browser if remembered
│   ├── i18n.ts texts.ts                         the 8 languages
│   ├── pages/                                   Monitor, Services, Configure, Account and the sign-in
│   └── styles.css                               the Forge theme and three more
├── tools/
│   ├── demo_seed.mjs shots.mjs                  demo data and the pictures of the README
│   ├── ci_validate.py                           CI check and README check
│   └── sync_settings_contract.py                checks the copy of the settings contract
├── docs/                                        the sources of the two pictures
├── public/                                      the icon of the page
├── images/                                      banner, pictures and screenshots
├── .github/                                     CI workflow, issue and pull-request templates
├── index.html                                   the page that loads the application
├── package.json                                 the package, its scripts and its versions
├── vite.config.ts                               build and lint settings
├── eslint.config.js                             build and lint settings
├── tsconfig.json                                type settings
├── tsconfig.app.json                            type settings
├── build.sh build.bat                           install and build the pages
├── run.sh run.bat                               open Studio in development
├── eh3d.project.json bump_manifest_version.py   manifest and version utility
├── CHANGELOG.md                                 what changed in each version
├── SECURITY.md SUPPORT.md                       vulnerabilities and support
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   how to contribute and the licence
```

</details>

## 🗺️ Roadmap & Known limits

**Known limits today**

* It has not been used against machines on a bench: no machine of a workshop has been set up through it and no job has run on a real machine from it.
* The server does not terminate TLS, so the token and the passwords travel in clear text on a plain network.
* The settings Studio changes are the ones the server gives a route for: those of the security page, and a few of `server.cfg` that wait for a restart of the server; the rest are shown read-only. Without the contract of the server, Studio shows its own copy, read-only. 32 further limits (sizes, counts and times, such as the largest body or the most tasks) can only be lowered: the page accepts a value from the minimum of the range up to the lower of the value in force and the one waiting, says that raising it is done in `server.cfg`, and does not offer the default when it is higher; the refusal `setting_not_stricter` (`422`) has its sentence in eight languages.
* Only the owner has looked at the pages; the texts of the languages other than English have not been read by native speakers.
* There is no page of the viewer of a job (the plan of the holes) yet.
* The pages of the common services have only run against a stand-in of the server; the routes they now use for the design run, the audit, the keys, the changes of the policy and the quota are written from the contract of EH3D-SERVER and have not been tried against a running server. The design run needs the server set up for it (it answers 501 otherwise) and has not been tried with the real design program.

**Next**

* Try it with the machines of a bench: add each machine, reach its node and run a job from the page of the jobs.
* A page to view a job (the plan of the holes and where the job is).
* Terminate TLS in the server, or document a reverse proxy, and show the state of the connection.
* Change from Studio the rest of the settings of `server.cfg`, when the server gives a route for them.

## 🌍 Languages

The pages speak the eight official languages of the ecosystem: English, Spanish, Italian, German, French, European Portuguese, Chinese and Japanese. The README exists in the same eight.

The language is chosen in this order: the one saved in the browser (the selector of the sign-in page and of Preferences, which shows each language in its own name), the language of the browser (any region gives its main language: Brazil gives European Portuguese, Canada gives French), then English; a language that is not one of the eight (for example one saved by an earlier version) falls to the language of the browser, English or Spanish included. A text that a language does not have is taken from English, then Spanish. None of the eight is written from right to left, so Studio has no right-to-left layout.

| Code | Language | Code | Language | Code | Language |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 Related Projects

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): the server this panel configures
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): the drilling program, a client of the server
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): the routing program, a client of the server
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): the modern interface of the Bungard machines, with a window of the machines and stations
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): the touch screen of the machine, one more client of the server
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): the look this panel follows

## 📚 Documentation

* The API of the server that Studio talks to: `docs/API.md` of EH3D-SERVER.
* How to put the server and Studio on the CM5: `docs/DEPLOY.md` of EH3D-SERVER.
* Pages of the common services: [projects](docs/PROJECTS_AND_FILES.md), [machines and jobs](docs/MACHINES_AND_JOBS.md), [security](docs/USERS_AND_SECURITY.md), [design and factory](docs/DESIGN_AND_FACTORY.md) and [what the server would need](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md).
* [Changelog](CHANGELOG.md)

## 🤝 Contributing & Community

* Before a pull request run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and `python -I tools/ci_validate.py`: all must pass. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).
* The README exists in eight languages: a change to the text is made in all eight files, and the two pictures are drawn from `docs/architecture.json` and `docs/structure.json` by `tools/make_architecture.py` and `tools/make_structure.py`.
* The eight languages are one row of eight per text in `src/texts.ts`; a test reads every text of every language.
* Report a vulnerability privately: [SECURITY.md](SECURITY.md). Questions, ideas and reports: electrohobby3d@gmail.com ([SUPPORT.md](SUPPORT.md)).

## 👤 AUTHOR

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 LICENSE

Software: GPL-3.0-or-later. See [LICENSE](LICENSE). Hardware designs of the suite use CERN OHL-S.
