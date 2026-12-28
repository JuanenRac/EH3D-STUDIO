# Design and factory

The page **Design and factory** (group Services) shows the reports that the design tools (EH3D-PHOENIX-PCB) left as JSON files in a project of the store (applications `pcb`, `cam`, `laser`, `pnp`, `cad`). Code: `src/pages/FactoryPage.tsx` and `src/services/design.ts`.

A JSON file is a report if it has the shape of the output of `phoenix check` / `connectivity` (rule findings, confirmed and inconclusive), `bom` (the bill, with offers and totals), the assembly bill, the manifest of `fabpack` or the summary of `panel`. The page reads at most twelve small JSON files of the project and shows each as tables. Severity is said in words and in a mark as well as in a colour; a finding can be followed by its object, and its position (in millimetres) copied.

**Running the checks.** An operator (with the scopes `jobs:prepare` and `projects:write` for a token) picks a project of the `pcb` application and a board file of it and presses one of the four buttons (check, bill of materials, fabrication package, panel). Studio sends `POST /api/v1/apps/pcb/jobs`, reads the job every second until it ends and reads the project again: the report is the file `reports/<kind>.json`, an envelope with the JSON the program wrote (`report`), its exit code and its error output. A server that is not set up to run the design program answers `501 design_run_unavailable` and the page says so; the run is off on the server by default (`design_run` in the security page and `design_program` in `server.cfg`). The dry run of the fabrication package keeps only text, which is not a report. See `DESIGN_FACTORY_CONTRACT_NEEDS.md`.

## Fabrication

With `fabrication_enabled` on in the server (off by default), a chosen project also shows the card **Fabrication**: the branches `code`, `firmware`, `assembly`, `test` and `product` of an `.eh3d` file of the project (`/api/v1/apps/{app}/projects/{id}/fabrication`). Code: `src/components/Fabrication.tsx`, `src/components/FabricationRecords.tsx`, `src/components/FabricationFactory.tsx` and `src/services/fabrication.ts`.

* **File:** choose an `.eh3d` file of the project, or make an empty one (operator).
* **Code:** software projects with identifier, name, components, revision, tools and command of the build (information only), dependencies and source files (`src/<id>/`).
* **Firmware:** chips with their reference on the board, programming interface, images (address, version, size and SHA-256 computed in the browser) and programming steps. A step that cannot be undone (said to be irreversible, or a fuse step that does not say it can be undone) is marked, listed and confirmed by a person before the branch is saved.
* **Assembly:** parts (quantity, manufacturer, part number, a file) and steps in order, with title and instructions by language (English is needed when any is written), the parts each one uses, pictures and videos (`media/`), tightening torque in N·m and adhesive.
* **Test plan:** plan identifier and version, instruments, and steps with kind, instrument, unit, minimum, maximum, expected result, whether the unit needs it to pass and the firmware image used; files of the fixtures (`fixtures/`). The limits are text for the factory: nothing applies them to anything.
* **Product:** variants with their names by language and SKU, labels and packaging files, manuals (a document of `docs/` or a web address), declarations (a file; holding it proves nothing about the product), spare parts and the address of the support.
* **Licences** (`code` and `firmware`): `inventory.cdx.json` with its components; the server says which licences are copyleft or unknown.
* **Saving** sends the record, the added files and the removed ones with `If-Match`; what Studio does not know in a record is kept. If the file changed meanwhile nothing is written and what was typed stays on screen. Saving removes the signature of a signed file.

Studio builds, programs and runs nothing and never asks for a key. An `.eh3d` file with source code is downloaded, and its sources are read, only by an administrator. Tried against doubles of the server only: no factory, chip or programmer.
