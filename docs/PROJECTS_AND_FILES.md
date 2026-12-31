# Projects and files

The page **Projects** (group Services) is the explorer of the project store of EH3D-SERVER (`/api/v1/apps/{app}/projects`, `docs/PROJECT_STORE.md` of that repository). The code is `src/pages/ProjectsPage.tsx`, `src/components/FilePreview.tsx` and, without any page in it, `src/services/store.ts` (client and rules), `src/services/explorer.ts` (the reducer) and `src/services/http.ts` (the transport).

## What it does

* Lists the projects of an application (`studio` by default; the list of applications comes from `/auth/apps`), with search over the name, the id and the owner, tags written in the name as `#word`, "mine only" and three orders. The tags and the search work on the list, in the client.
* Shows the tree of the files with the version, size, SHA-256 and author of each, the space used by the project, and a preview of a text (also drilling, G-code and Gerber files, cut at a number of lines and characters), of JSON (indented) and of an image. A file that is too big, or neither text nor image, is downloaded instead.
* Lists the versions of a file with their SHA-256, shows or downloads any of them.
* Uploads a file as a new version, imports an `.eh3dproj` container (into the project or as a new one), exports the project as a container.
* Takes, renews and releases the editing lock, with the time left counting down and marked when it is about to end; an administrator takes it away from somebody else.
* Renames, hides (the owner or an administrator) and purges (an administrator, a hidden project).

## The tag (`If-Match`)

A write over a file that exists carries the SHA-256 of the version in the list the person saw. If somebody wrote in between, the server answers `412`; a missing tag is `428`; somebody else's lock is `423`. The page shows these three as a warning with a way out: reload, or write over it anyway (a second confirmation that reads the list again and uses the fresh tag). Other refusals (file too big, no room left, a name that is not valid) are told with their sentence.

Importing an `.eh3dproj` over a project that holds files carries the tag of the project as the person saw it (`If-Match`, the `ETag` of the project), and the page asks first, naming the file and how many files the project holds. If the project changed in between (`412`) or the tag is missing (`428`), nothing is imported: the page says so, reads the project again and waits for the person to decide; it never sends the import again by itself.

## Project files of the folder of the server

Under the explorer, the card **Project files of the server folder** (`src/components/FolderProjects.tsx`, `src/services/folderprojects.ts`) lists, read only, the `.eh3d` files that the server finds in its own folder (`GET /api/v1/folder-projects`), with the branches of each one (`GET /api/v1/folder-projects/{id}/branches`, asked again with the button **Read again**). The folder is the setting `project_folder` of `server.cfg`, empty and so off by default: while it is off the card tells so with the sentence of `project_folder_off`, and a folder the server cannot read says `project_folder_unreadable`. A file that cannot be read is a row with its code `EH3D-PKG-0NN` and does not hide the others; the notes of a branch (`unknown`, `sealed`, `encrypted`, `signed`, `out_of_date`) are said in the language of the person and a code that Studio does not know is shown as it is. The server gives no path of the disk and Studio shows none; an answer of another `schema` than `eh3d.project-list/1` is refused. Nothing here writes.

## Attachments of an `.eh3d` file

The card below (`src/components/Eh3dAttachments.tsx`, `src/services/eh3d.ts`) reads a file the person chooses, in the browser, as the `.eh3d` specification says (EH3D-SPEC). The whole file is refused, with its `EH3D-PKG` code, when it breaks a rule of the container (names, ZIP flags, compression or encryption, links, folder entries, ZIP64 records, entries outside the allowed places), is damaged, has a `project.json` that is not valid, is of another major of the format or does not match its `integrity.json`; nothing of a refused file is shown or saved. What is wrong in one branch (`src/services/eh3dfindings.ts`: records, hashes, references, optional records, signatures that cannot match) is listed as a warning and the file opens. The page holds no key, so a signature is reported as not checked. Branches and files nobody knows are accepted.

## Roles

A viewer reads, previews and downloads; an operator also writes, locks, imports and hides their own projects; an administrator also purges and takes locks away. The page hides what the role does not allow and the scopes of a token narrow it (`src/services/permissions.ts`); the server decides in the end.

## Limits of the client

Downloads and uploads are bounded (32 MB by default, 128 MB for an export, 2 MB for a preview), every request has a time limit, and only reads are tried again (twice, with a longer wait). The quota limits are the server's (`project_max_mb` and others): Studio shows the space used next to the limit and the number of files next to their limit, read from `GET /api/v1/apps/{app}/quota` (a server without that route shows the use alone), and the refusal `507` when a write would pass it.

## What has been tried

Against a stand-in of the server in the tests. Not against EH3D-SERVER running, and not on the CM5.
