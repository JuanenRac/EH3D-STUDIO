// =============================================================================
// EH3D-STUDIO - src/components/FabricationRecords.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The forms of the records of `code/code.json` and `firmware/firmware.json` (src/services/fabrication.ts). Each change gives back the whole record with what Studio does not know kept.
 * GPL-3.0-or-later. */
import { createContext, useContext, useEffect, useId, useState } from "react";
import { useApp } from "../context";
import { Badge, Field } from "./ui";
import type { TextKey } from "../i18n";
import {
  STEP_KINDS,
  dependenciesText,
  hexText,
  isIrreversible,
  newImage,
  newProject,
  newTarget,
  parseDependencies,
  parseList,
  parseNumber,
  parseTools,
  sha256Of,
  toolsText,
  withOptional,
} from "../services/fabrication";
import type { CodeProject, FabRecord, Image, Step, Target } from "../services/fabrication";

export const replaced = <T,>(list: readonly T[], at: number, value: T) => list.map((v, i) => (i === at ? value : v));
export const without = <T,>(list: readonly T[], at: number) => list.filter((_, i) => i !== at);

/** The bytes of a chosen file. */
export const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

/** Where a field says that its text is not a value, so that the record is not saved without it. */
export const UnreadableFields = createContext<(id: string, unreadable: boolean) => void>(() => undefined);

/** A field whose text stands for a value: what is being typed stays while it reads as the value; another value (a record read again) is written anew. */
export function Parsed<T>({ label, hint, value, parse, format, onChange, area }: { label: string; hint?: string; value: T; parse: (s: string) => T; format: (v: T) => string; onChange: (v: T) => void; area?: boolean }) {
  const [text, setText] = useState(() => format(value));
  const shown = JSON.stringify(parse(text)) === JSON.stringify(value) ? text : format(value);
  const change = (s: string) => {
    setText(s);
    onChange(parse(s));
  };
  // a number that cannot be read gives no value: the text stays, marked, and the record is not saved like that
  const read: unknown = shown.trim() === "" ? "" : parse(shown);
  const bad = read === undefined || Number.isNaN(read);
  const id = useId();
  const report = useContext(UnreadableFields);
  const { t } = useApp();
  useEffect(() => {
    report(id, bad);
    return () => report(id, false);
  }, [id, bad, report]);
  return (
    <Field label={label} hint={bad ? t("fab_unreadable") : hint}>
      {area ? (
        <textarea rows={3} aria-label={label} aria-invalid={bad} value={shown} onChange={(e) => change(e.target.value)} />
      ) : (
        <input aria-label={label} aria-invalid={bad} value={shown} onChange={(e) => change(e.target.value)} />
      )}
    </Field>
  );
}

export function Text({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

const optionalNumber = (s: string): number | undefined => parseNumber(s) ?? undefined;

export interface EditorProps {
  record: FabRecord;
  onChange: (record: FabRecord) => void;
  /** A file that goes into the branch with the next save, by its name inside the branch. */
  onFile: (name: string, bytes: Uint8Array) => void;
}

export function CodeEditor({ record, onChange, onFile }: EditorProps) {
  const { t } = useApp();
  const projects = record.projects ?? [];
  const set = (at: number, p: CodeProject) => onChange({ ...record, projects: replaced(projects, at, p) });
  return (
    <>
      {projects.map((p, at) => {
        const build = (change: Partial<CodeProject["build"]>) => set(at, { ...p, build: { ...p.build, ...change } });
        const revision = (key: "vcs" | "commit", value: string) => {
          const next = { ...(p.revision ?? { vcs: "", commit: "" }), [key]: value };
          set(at, withOptional(p, "revision", next.vcs === "" && next.commit === "" ? undefined : next));
        };
        return (
          <fieldset key={at}>
            <legend>{t("fab_project", { n: at + 1 })}</legend>
            <Text label={t("fab_id")} hint={t("fab_id_hint")} value={p.id} onChange={(v) => set(at, { ...p, id: v })} />
            <Text label={t("acc_name")} value={p.name} onChange={(v) => set(at, { ...p, name: v })} />
            <Parsed label={t("fab_components")} hint={t("fab_components_hint")} value={p.components ?? []} parse={parseList} format={(v) => v.join(", ")} onChange={(v) => set(at, withOptional(p, "components", v))} />
            <Text label={t("fab_vcs")} value={p.revision?.vcs ?? ""} onChange={(v) => revision("vcs", v)} />
            <Text label={t("fab_commit")} value={p.revision?.commit ?? ""} onChange={(v) => revision("commit", v)} />
            {p.revision && (
              <label className="check">
                <input type="checkbox" checked={p.revision.dirty === true} onChange={(e) => set(at, { ...p, revision: withOptional(p.revision!, "dirty", e.target.checked) })} /> {t("fab_dirty")}
              </label>
            )}
            <Parsed area label={t("fab_toolchain")} hint={t("fab_toolchain_hint")} value={p.build.toolchain} parse={(s) => parseTools(s, p.build.toolchain)} format={toolsText} onChange={(v) => build({ toolchain: v })} />
            <Text label={t("fab_command")} hint={t("fab_command_hint")} value={p.build.command} onChange={(v) => build({ command: v })} />
            <Text label={t("fab_options")} value={p.build.options ?? ""} onChange={(v) => set(at, { ...p, build: withOptional(p.build, "options", v) })} />
            <Parsed
              area
              label={t("fab_dependencies")}
              hint={t("fab_dependencies_hint")}
              value={p.build.dependencies ?? []}
              parse={(s) => parseDependencies(s, p.build.dependencies)}
              format={dependenciesText}
              onChange={(v) => set(at, { ...p, build: withOptional(p.build, "dependencies", v) })}
            />
            <Field label={t("fab_sources")} hint={t("fab_sources_hint", { folder: `src/${p.id}/` })}>
              <input
                type="file"
                multiple
                aria-label={t("fab_sources")}
                disabled={p.id === ""}
                onChange={(e) => {
                  const chosen = [...(e.target.files ?? [])];
                  e.target.value = "";
                  for (const f of chosen) void bytesOf(f).then((b) => onFile(`src/${p.id}/${f.name}`, b));
                }}
              />
            </Field>
            <button type="button" onClick={() => onChange({ ...record, projects: without(projects, at) })}>
              {t("fab_remove_project")}
            </button>
          </fieldset>
        );
      })}
      <button type="button" onClick={() => onChange({ ...record, projects: [...projects, newProject()] })}>
        {t("fab_add_project")}
      </button>
    </>
  );
}

export function FirmwareEditor({ record, onChange, onFile }: EditorProps) {
  const { t } = useApp();
  const targets = record.targets ?? [];
  const set = (at: number, target: Target) => onChange({ ...record, targets: replaced(targets, at, target) });
  return (
    <>
      {targets.map((target, at) => {
        const component = (key: "reference" | "part_number", v: string) => set(at, { ...target, component: withOptional(target.component, key, v) });
        return (
          <fieldset key={at}>
            <legend>{t("fab_target", { n: at + 1 })}</legend>
            <Text label={t("fab_id")} hint={t("fab_id_hint")} value={target.id} onChange={(v) => set(at, { ...target, id: v })} />
            <Text label={t("fab_chip")} value={target.component.chip} onChange={(v) => set(at, { ...target, component: { ...target.component, chip: v } })} />
            <Text label={t("fab_reference")} hint={t("fab_reference_hint")} value={target.component.reference ?? ""} onChange={(v) => component("reference", v)} />
            <Text label={t("fab_part_number")} value={target.component.part_number ?? ""} onChange={(v) => component("part_number", v)} />
            <Text label={t("fab_interface")} hint={t("fab_interface_hint")} value={target.interface} onChange={(v) => set(at, { ...target, interface: v })} />
            <h5>{t("fab_images")}</h5>
            {target.images.map((image, n) => (
              <ImageEditor
                key={n}
                image={image}
                number={n + 1}
                onChange={(i) => set(at, { ...target, images: replaced(target.images, n, i) })}
                onRemove={() => set(at, { ...target, images: without(target.images, n) })}
                onFile={onFile}
              />
            ))}
            <button type="button" onClick={() => set(at, { ...target, images: [...target.images, newImage()] })}>
              {t("fab_add_image")}
            </button>
            <h5>{t("fab_steps")}</h5>
            {target.steps.map((step, n) => (
              <StepEditor
                key={n}
                step={step}
                number={n + 1}
                images={target.images.map((i) => i.id).filter(Boolean)}
                onChange={(s) => set(at, { ...target, steps: replaced(target.steps, n, s) })}
                onRemove={() => set(at, { ...target, steps: without(target.steps, n) })}
              />
            ))}
            <button type="button" onClick={() => set(at, { ...target, steps: [...target.steps, { kind: "write" }] })}>
              {t("fab_add_step")}
            </button>{" "}
            <button type="button" onClick={() => onChange({ ...record, targets: without(targets, at) })}>
              {t("fab_remove_target")}
            </button>
          </fieldset>
        );
      })}
      <button type="button" onClick={() => onChange({ ...record, targets: [...targets, newTarget()] })}>
        {t("fab_add_target")}
      </button>
    </>
  );
}

function ImageEditor({ image, number, onChange, onRemove, onFile }: { image: Image; number: number; onChange: (i: Image) => void; onRemove: () => void; onFile: EditorProps["onFile"] }) {
  const { t } = useApp();
  return (
    <fieldset>
      <legend>{t("fab_image", { n: number })}</legend>
      <Text label={t("fab_id")} value={image.id} onChange={(v) => onChange({ ...image, id: v })} />
      <Field label={t("fab_image_bytes")} hint={t("fab_image_bytes_hint")}>
        <input
          type="file"
          aria-label={t("fab_image_bytes")}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            void bytesOf(f).then((b) => {
              const file = `images/${f.name}`;
              onFile(file, b);
              onChange({ ...image, file, size: b.length, sha256: sha256Of(b) });
            });
          }}
        />
      </Field>
      {image.file !== "" && (
        <dl className="facts">
          <dt>{t("pj_file")}</dt>
          <dd>
            <code>{image.file}</code> ({image.size} B)
          </dd>
          <dt>SHA-256</dt>
          <dd>
            <code>{image.sha256}</code>
          </dd>
        </dl>
      )}
      <Text label={t("fab_kind")} hint={t("fab_kind_hint")} value={image.kind} onChange={(v) => onChange({ ...image, kind: v })} />
      <Text label={t("fab_version")} value={image.version} onChange={(v) => onChange({ ...image, version: v })} />
      <Parsed label={t("fab_address")} hint={t("fab_address_hint")} value={image.address} parse={optionalNumber} format={hexText} onChange={(v) => onChange(withOptional(image, "address", v))} />
      <Text label={t("fab_signed_with")} value={image.signed_with ?? ""} onChange={(v) => onChange(withOptional(image, "signed_with", v))} />
      <label className="check">
        <input type="checkbox" checked={image.reproducible === true} onChange={(e) => onChange(withOptional(image, "reproducible", e.target.checked))} /> {t("fab_reproducible")}
      </label>
      <button type="button" onClick={onRemove}>
        {t("fab_remove_image")}
      </button>
    </fieldset>
  );
}

function StepEditor({ step, number, images, onChange, onRemove }: { step: Step; number: number; images: string[]; onChange: (s: Step) => void; onRemove: () => void }) {
  const { t } = useApp();
  const known = (STEP_KINDS as readonly string[]).includes(step.kind);
  const region = (key: "address" | "size", v: number | undefined) => {
    const next = { ...(step.region ?? {}), [key]: v } as { address?: number; size?: number };
    if (next.address === undefined && next.size === undefined) onChange(withOptional(step, "region", undefined));
    else onChange({ ...step, region: { ...next, address: next.address ?? 0, size: next.size ?? 0 } });
  };
  // a fuse step is irreversible unless it says it is not; any other one only when it says it is
  const marked = isIrreversible(step);
  const mark = (on: boolean) => onChange(step.kind === "fuse" ? { ...step, irreversible: on } : withOptional(step, "irreversible", on));
  return (
    <fieldset>
      <legend>
        {t("fab_step", { n: number })} {marked && <Badge tone="bad">▲ {t("fab_irreversible")}</Badge>}
      </legend>
      <Field label={t("fab_step_kind")}>
        <select aria-label={t("fab_step_kind")} value={step.kind} onChange={(e) => onChange({ ...step, kind: e.target.value })}>
          {!known && <option value={step.kind}>{step.kind}</option>}
          {STEP_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`fab_kind_${k}` as TextKey)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("fab_step_image_of")}>
        <select aria-label={t("fab_step_image_of")} value={step.image ?? ""} onChange={(e) => onChange(withOptional(step, "image", e.target.value))}>
          <option value="">-</option>
          {images.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </Field>
      <Parsed label={t("fab_region_address")} value={step.region?.address} parse={optionalNumber} format={hexText} onChange={(v) => region("address", v)} />
      <Parsed label={t("fab_region_size")} value={step.region?.size} parse={optionalNumber} format={hexText} onChange={(v) => region("size", v)} />
      <Text label={t("acc_name")} value={step.name ?? ""} onChange={(v) => onChange(withOptional(step, "name", v))} />
      {step.kind !== "provision" ? (
        <Text label={t("fx_value")} value={step.value ?? ""} onChange={(v) => onChange(withOptional(step, "value", v))} />
      ) : (
        <p className="hint">{t("fab_provision_hint")}</p>
      )}
      <label className="check">
        <input type="checkbox" checked={marked} onChange={(e) => mark(e.target.checked)} /> {t("fab_irreversible")}
      </label>
      <button type="button" onClick={onRemove}>
        {t("fab_remove_step")}
      </button>
    </fieldset>
  );
}
