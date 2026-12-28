// =============================================================================
// EH3D-STUDIO - src/components/FabricationFactory.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The forms of the records of `assembly/assembly.json`, `test/test.json` and `product/product.json` (src/services/fabrication.ts). Each change gives back the whole record with what
 * Studio does not know kept. The limits written in a test plan are words for the factory: nothing here applies them to anything. GPL-3.0-or-later. */
import { useApp } from "../context";
import { Field } from "./ui";
import { Parsed, Text, bytesOf, replaced, without } from "./FabricationRecords";
import type { EditorProps } from "./FabricationRecords";
import type { TextKey } from "../i18n";
import { TEXT_LANGS, numberText, parseCount, parseDecimal, withLanguage, withOptional } from "../services/fabrication";
import type { Declaration, LocalText, Manual, Part, PartUse, Printed, Spare, Variant, WorkStep } from "../services/fabrication";

const TEST_KINDS = ["measure", "check", "visual", "program"] as const;

/** A text by language: English in sight, the others folded. */
function Languages({ label, value, onChange, area }: { label: string; value: LocalText | undefined; onChange: (v: LocalText) => void; area?: boolean }) {
  const { t } = useApp();
  const [english, ...others] = TEXT_LANGS;
  const one = (lang: string) => {
    const name = `${label} (${lang})`;
    const props = { "aria-label": name, lang, value: value?.[lang] ?? "" };
    return (
      <Field key={lang} label={name}>
        {area ? <textarea rows={3} {...props} onChange={(e) => onChange(withLanguage(value, lang, e.target.value))} /> : <input {...props} onChange={(e) => onChange(withLanguage(value, lang, e.target.value))} />}
      </Field>
    );
  };
  return (
    <>
      {one(english)}
      <details>
        <summary>
          {label}: {t("fab_other_langs")} ({others.filter((l) => value?.[l]).length}/{others.length})
        </summary>
        {others.map(one)}
      </details>
    </>
  );
}

/** Files that go into a folder of the branch; `onAdded` is given their names inside the branch. */
function FilesInto({ label, folder, onFile, onAdded, multiple }: { label: string; folder: string; onFile: EditorProps["onFile"]; onAdded?: (names: string[]) => void; multiple?: boolean }) {
  return (
    <Field label={label}>
      <input
        type="file"
        multiple={multiple}
        aria-label={label}
        onChange={(e) => {
          const chosen = [...(e.target.files ?? [])];
          e.target.value = "";
          if (chosen.length === 0) return;
          void Promise.all(chosen.map(async (f) => [`${folder}/${f.name}`, await bytesOf(f)] as const)).then((all) => {
            for (const [name, bytes] of all) onFile(name, bytes);
            onAdded?.(all.map(([name]) => name));
          });
        }}
      />
    </Field>
  );
}

/** A choice among identifiers; a value that is not among them stays visible. */
function Choice({ label, value, options, empty, onChange }: { label: string; value: string; options: string[]; empty: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty}</option>
        {[...new Set([...options, value])].filter(Boolean).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Count({ label, value, onChange, hint }: { label: string; value: number | undefined; onChange: (v: number) => void; hint?: string }) {
  return <Parsed label={label} hint={hint} value={value} parse={parseCount} format={numberText} onChange={(v) => onChange(v as number)} />;
}

export function AssemblyEditor({ record, onChange, onFile }: EditorProps) {
  const { t } = useApp();
  const parts = record.parts ?? [];
  const steps = record.steps ?? [];
  const setPart = (at: number, p: Part) => onChange({ ...record, parts: replaced(parts, at, p) });
  const setStep = (at: number, s: WorkStep) => onChange({ ...record, steps: replaced(steps, at, s) });
  return (
    <>
      <h4>{t("fab_parts")}</h4>
      {parts.map((p, at) => (
        <fieldset key={at}>
          <legend>{t("fab_part", { n: at + 1 })}</legend>
          <Text label={t("fab_id")} hint={t("fab_id_hint")} value={p.id} onChange={(v) => setPart(at, { ...p, id: v })} />
          <Text label={t("acc_name")} value={p.name} onChange={(v) => setPart(at, { ...p, name: v })} />
          <Count label={t("fab_quantity")} value={p.quantity} onChange={(v) => setPart(at, { ...p, quantity: v })} />
          <Text label={t("fab_manufacturer")} value={p.manufacturer ?? ""} onChange={(v) => setPart(at, withOptional(p, "manufacturer", v))} />
          <Text label={t("fab_part_number")} value={p.part_number ?? ""} onChange={(v) => setPart(at, withOptional(p, "part_number", v))} />
          <FilesInto label={t("fab_part_file")} folder="media" onFile={onFile} onAdded={([file]) => setPart(at, { ...p, file })} />
          {p.file !== undefined && (
            <p>
              <code>{p.file}</code>{" "}
              <button type="button" onClick={() => setPart(at, withOptional(p, "file", ""))}>
                {t("fab_clear_file")}
              </button>
            </p>
          )}
          <button type="button" onClick={() => onChange({ ...record, parts: without(parts, at) })}>
            {t("fab_remove_part")}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => onChange({ ...record, parts: [...parts, { id: "", name: "", quantity: 1 }] })}>
        {t("fab_add_part")}
      </button>

      <h4>{t("fab_work_steps")}</h4>
      {steps.map((s, at) => {
        const used = s.parts ?? [];
        const setUsed = (list: PartUse[]) => setStep(at, withOptional(s, "parts", list));
        const media = s.media ?? [];
        return (
          <fieldset key={at}>
            <legend>{t("fab_step", { n: at + 1 })}</legend>
            <Text label={t("fab_id")} value={s.id} onChange={(v) => setStep(at, { ...s, id: v })} />
            <Languages label={t("fab_step_title")} value={s.title} onChange={(v) => setStep(at, { ...s, title: v })} />
            <Languages area label={t("fab_step_text")} value={s.text} onChange={(v) => setStep(at, withOptional(s, "text", Object.keys(v).length ? v : undefined))} />
            <h5>{t("fab_used_parts")}</h5>
            {used.map((u, n) => (
              <fieldset key={n}>
                <Choice label={t("fab_part", { n: n + 1 })} value={u.id} empty="-" options={parts.map((p) => p.id)} onChange={(id) => setUsed(replaced(used, n, { ...u, id }))} />
                <Count label={t("fab_quantity")} value={u.quantity} onChange={(quantity) => setUsed(replaced(used, n, { ...u, quantity }))} />
                <button type="button" onClick={() => setUsed(without(used, n))}>
                  {t("fab_remove_use")}
                </button>
              </fieldset>
            ))}
            <button type="button" onClick={() => setUsed([...used, { id: "", quantity: 1 }])}>
              {t("fab_use_part")}
            </button>
            <FilesInto
              multiple
              label={t("fab_media")}
              folder="media"
              onFile={onFile}
              onAdded={(names) => setStep(at, { ...s, media: [...new Set([...media, ...names])] })}
            />
            {media.map((m) => (
              <p key={m}>
                <code>{m}</code>{" "}
                <button type="button" onClick={() => setStep(at, withOptional(s, "media", media.filter((x) => x !== m)))}>
                  {t("fab_remove_media", { name: m })}
                </button>
              </p>
            ))}
            <Parsed label={t("fab_torque")} value={s.torque_nm} parse={parseDecimal} format={numberText} onChange={(v) => setStep(at, withOptional(s, "torque_nm", v))} />
            <Text label={t("fab_adhesive")} value={s.adhesive ?? ""} onChange={(v) => setStep(at, withOptional(s, "adhesive", v))} />
            <button type="button" onClick={() => onChange({ ...record, steps: without(steps, at) })}>
              {t("fab_remove_step")}
            </button>
          </fieldset>
        );
      })}
      <button type="button" onClick={() => onChange({ ...record, steps: [...steps, { id: "", title: {} }] })}>
        {t("fab_add_step")}
      </button>
    </>
  );
}

export function TestEditor({ record, onChange, onFile }: EditorProps) {
  const { t } = useApp();
  const plan = record.plan ?? { id: "", version: 1 };
  const instruments = record.instruments ?? [];
  const steps = record.steps ?? [];
  const setStep = (at: number, s: WorkStep) => onChange({ ...record, steps: replaced(steps, at, s) });
  const setInstruments = (list: typeof instruments) => onChange(withOptional(record, "instruments", list));
  return (
    <>
      <p className="hint">{t("fab_test_limits_note")}</p>
      <Text label={t("fab_plan_id")} hint={t("fab_id_hint")} value={plan.id} onChange={(id) => onChange({ ...record, plan: { ...plan, id } })} />
      <Count label={t("fab_plan_version")} hint={t("fab_plan_version_hint")} value={plan.version} onChange={(version) => onChange({ ...record, plan: { ...plan, version } })} />

      <h4>{t("fab_instruments")}</h4>
      {instruments.map((i, at) => (
        <fieldset key={at}>
          <legend>
            {t("fab_instrument")} {at + 1}
          </legend>
          <Text label={t("fab_id")} value={i.id} onChange={(id) => setInstruments(replaced(instruments, at, { ...i, id }))} />
          <Text label={t("acc_name")} value={i.name} onChange={(name) => setInstruments(replaced(instruments, at, { ...i, name }))} />
          <button type="button" onClick={() => setInstruments(without(instruments, at))}>
            {t("fab_remove_instrument")}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => setInstruments([...instruments, { id: "", name: "" }])}>
        {t("fab_add_instrument")}
      </button>

      <h4>{t("fab_work_steps")}</h4>
      {steps.map((s, at) => {
        const kind = s.kind ?? "";
        const known = (TEST_KINDS as readonly string[]).includes(kind);
        const firmware = (key: "target" | "image", v: string) => {
          const next = { ...(s.firmware ?? { target: "", image: "" }), [key]: v };
          setStep(at, withOptional(s, "firmware", next.target === "" && next.image === "" ? undefined : next));
        };
        const limit = (key: "min" | "max", label: string) => <Parsed label={label} value={s[key]} parse={parseDecimal} format={numberText} onChange={(v) => setStep(at, withOptional(s, key, v))} />;
        return (
          <fieldset key={at}>
            <legend>{t("fab_step", { n: at + 1 })}</legend>
            <Text label={t("fab_id")} value={s.id} onChange={(v) => setStep(at, { ...s, id: v })} />
            <Languages label={t("fab_step_title")} value={s.title} onChange={(v) => setStep(at, { ...s, title: v })} />
            <Field label={t("fab_test_kind")}>
              <select aria-label={t("fab_test_kind")} value={kind} onChange={(e) => setStep(at, { ...s, kind: e.target.value })}>
                {!known && <option value={kind}>{kind || "-"}</option>}
                {TEST_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`fab_tk_${k}` as TextKey)}
                  </option>
                ))}
              </select>
            </Field>
            <Choice label={t("fab_instrument")} value={s.instrument ?? ""} empty="-" options={instruments.map((i) => i.id)} onChange={(v) => setStep(at, withOptional(s, "instrument", v))} />
            <Text label={t("fab_unit")} value={s.unit ?? ""} onChange={(v) => setStep(at, withOptional(s, "unit", v))} />
            {limit("min", t("fab_min"))}
            {limit("max", t("fab_max"))}
            <Text label={t("fab_expected")} value={s.expected ?? ""} onChange={(v) => setStep(at, withOptional(s, "expected", v))} />
            <label className="check">
              {/* a step is required when the record says nothing */}
              <input
                type="checkbox"
                checked={s.required !== false}
                onChange={(e) => setStep(at, e.target.checked ? withOptional(s, "required", undefined) : { ...s, required: false })}
              />{" "}
              {t("fab_required")}
            </label>
            <Text label={t("fab_test_target")} hint={t("fab_test_firmware_hint")} value={s.firmware?.target ?? ""} onChange={(v) => firmware("target", v)} />
            <Text label={t("fab_test_image")} value={s.firmware?.image ?? ""} onChange={(v) => firmware("image", v)} />
            <button type="button" onClick={() => onChange({ ...record, steps: without(steps, at) })}>
              {t("fab_remove_step")}
            </button>
          </fieldset>
        );
      })}
      <button type="button" onClick={() => onChange({ ...record, steps: [...steps, { id: "", title: {}, kind: "measure" }] })}>
        {t("fab_add_step")}
      </button>

      <FilesInto multiple label={t("fab_fixtures")} folder="fixtures" onFile={onFile} />
    </>
  );
}

export function ProductEditor({ record, onChange, onFile }: EditorProps) {
  const { t } = useApp();
  const variants = record.variants ?? [];
  const setVariant = (at: number, v: Variant) => onChange({ ...record, variants: replaced(variants, at, v) });
  const manuals = record.manuals ?? [];
  const setManuals = (list: Manual[]) => onChange(withOptional(record, "manuals", list));
  const declarations = record.declarations ?? [];
  const setDeclarations = (list: Declaration[]) => onChange(withOptional(record, "declarations", list));
  const spares = record.spares ?? [];
  const setSpares = (list: Spare[]) => onChange(withOptional(record, "spares", list));

  const printed = (member: "labels" | "packaging", title: TextKey, add: TextKey) => {
    const list = record[member] ?? [];
    const set = (next: Printed[]) => onChange(withOptional(record, member, next));
    return (
      <>
        <h4>{t(title)}</h4>
        {list.map((item, at) => (
          <fieldset key={at}>
            <legend>
              {t(title)} {at + 1}
            </legend>
            <Text label={t("fab_id")} value={item.id} onChange={(id) => set(replaced(list, at, { ...item, id }))} />
            <FilesInto label={`${t("pj_file")} (${t(title)} ${at + 1})`} folder={member} onFile={onFile} onAdded={([file]) => set(replaced(list, at, { ...item, file }))} />
            {item.file !== "" && <code>{item.file}</code>}
            <Choice label={t("fab_variant")} value={item.variant ?? ""} empty={t("fab_all_variants")} options={variants.map((v) => v.id)} onChange={(v) => set(replaced(list, at, withOptional(item, "variant", v)))} />
            <button type="button" onClick={() => set(without(list, at))}>
              {t("fab_remove_entry")}
            </button>
          </fieldset>
        ))}
        <button type="button" onClick={() => set([...list, { id: "", file: "" }])}>
          {t(add)}
        </button>
      </>
    );
  };

  return (
    <>
      <h4>{t("fab_variants")}</h4>
      {variants.map((v, at) => (
        <fieldset key={at}>
          <legend>
            {t("fab_variant")} {at + 1}
          </legend>
          <Text label={t("fab_id")} hint={t("fab_id_hint")} value={v.id} onChange={(id) => setVariant(at, { ...v, id })} />
          <Languages label={t("acc_name")} value={v.name} onChange={(name) => setVariant(at, { ...v, name })} />
          <Text label={t("fab_sku")} value={v.sku ?? ""} onChange={(sku) => setVariant(at, withOptional(v, "sku", sku))} />
          <button type="button" onClick={() => onChange({ ...record, variants: without(variants, at) })}>
            {t("fab_remove_variant")}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => onChange({ ...record, variants: [...variants, { id: "", name: {} }] })}>
        {t("fab_add_variant")}
      </button>

      {printed("labels", "fab_labels", "fab_add_label")}
      {printed("packaging", "fab_packaging", "fab_add_packaging")}

      <h4>{t("fab_manuals")}</h4>
      {manuals.map((m, at) => {
        const set = (key: "lang" | "path" | "url", v: string) => setManuals(replaced(manuals, at, withOptional(m, key, v)));
        return (
          <fieldset key={at}>
            <legend>
              {t("fab_manuals")} {at + 1}
            </legend>
            <Text label={t("fab_lang")} value={m.lang ?? ""} onChange={(v) => set("lang", v)} />
            <Text label={t("fab_manual_path_label")} value={m.path ?? ""} onChange={(v) => set("path", v)} />
            <Text label={t("fab_web")} value={m.url ?? ""} onChange={(v) => set("url", v)} />
            <button type="button" onClick={() => setManuals(without(manuals, at))}>
              {t("fab_remove_entry")}
            </button>
          </fieldset>
        );
      })}
      <button type="button" onClick={() => setManuals([...manuals, {}])}>
        {t("fab_add_manual")}
      </button>

      <h4>{t("fab_declarations")}</h4>
      <p className="hint">{t("fab_declarations_hint")}</p>
      {declarations.map((d, at) => (
        <fieldset key={at}>
          <legend>
            {t("fab_declarations")} {at + 1}
          </legend>
          <Text label={t("fab_declaration_kind")} value={d.kind} onChange={(kind) => setDeclarations(replaced(declarations, at, { ...d, kind }))} />
          <Text label={t("fab_standard")} value={d.standard ?? ""} onChange={(v) => setDeclarations(replaced(declarations, at, withOptional(d, "standard", v)))} />
          <FilesInto label={`${t("pj_file")} (${t("fab_declarations")} ${at + 1})`} folder="declarations" onFile={onFile} onAdded={([file]) => setDeclarations(replaced(declarations, at, { ...d, file }))} />
          {d.file !== "" && <code>{d.file}</code>}
          <button type="button" onClick={() => setDeclarations(without(declarations, at))}>
            {t("fab_remove_entry")}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => setDeclarations([...declarations, { kind: "", file: "" }])}>
        {t("fab_add_declaration")}
      </button>

      <h4>{t("fab_spares")}</h4>
      {spares.map((s, at) => (
        <fieldset key={at}>
          <legend>
            {t("fab_spares")} {at + 1}
          </legend>
          <Text label={t("fab_part_number")} value={s.part_number} onChange={(part_number) => setSpares(replaced(spares, at, { ...s, part_number }))} />
          <Text label={t("acc_name")} value={s.name} onChange={(name) => setSpares(replaced(spares, at, { ...s, name }))} />
          <button type="button" onClick={() => setSpares(without(spares, at))}>
            {t("fab_remove_entry")}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => setSpares([...spares, { part_number: "", name: "" }])}>
        {t("fab_add_spare")}
      </button>

      <Text
        label={t("fab_support")}
        value={record.support?.url ?? ""}
        onChange={(url) => onChange(withOptional(record, "support", url === "" ? undefined : { ...record.support, url }))}
      />
    </>
  );
}
