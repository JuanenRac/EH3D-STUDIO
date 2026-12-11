// =============================================================================
// EH3D-STUDIO - src/services/bambu.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The few orders a machine of the plugin `bambu` takes (docs/MACHINE_PLUGINS.md of EH3D-SERVER): light, part fan, a temperature held for a time, pause and stop. A group of orders
 * exists only when the machine names it in `detail.open_groups`; every order goes with `confirm: true` and the server decides in the end. Nothing here was tried on a real printer:
 * the server gives orders only to its simulated one. GPL-3.0-or-later.
 */
import type { ServiceHttp } from "./http";
import type { WorkMachineInfo } from "./types";

export type BambuGroup = "light_fan" | "temperature" | "print_control";
export type Heater = "nozzle" | "bed";

export interface BambuOrderState {
  groups: BambuGroup[];
  nozzleMaxC: number;
  bedMaxC: number;
  heatMaxS: number;
}

/** What the machine says of its orders. What is missing or is not a number is closed: no group, a ceiling of zero. */
export function bambuOrders(machine: Pick<WorkMachineInfo, "detail">): BambuOrderState {
  const detail = machine.detail ?? {};
  const open = Array.isArray(detail.open_groups) ? detail.open_groups : [];
  const limits = (typeof detail.limits === "object" && detail.limits !== null ? detail.limits : {}) as Record<string, unknown>;
  const whole = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);
  return {
    groups: (["light_fan", "temperature", "print_control"] as const).filter((g) => open.includes(g)),
    nozzleMaxC: whole(limits.nozzle_max_c),
    bedMaxC: whole(limits.bed_max_c),
    heatMaxS: whole(limits.heat_max_s),
  };
}

/** A whole number from `min` to `max` as a person typed it, else null. */
export function wholeWithin(text: string, min: number, max: number): number | null {
  if (!/^\d{1,6}$/.test(text.trim())) return null;
  const n = Number(text.trim());
  return n >= min && n <= max ? n : null;
}

const route = (machine: string, order: string) => `/work/machines/${encodeURIComponent(machine)}/bambu/${order}`;

export function bambuLight(http: ServiceHttp, machine: string, on: boolean) {
  return http.json<unknown>("POST", route(machine, "light"), { json: { mode: on ? "on" : "off", confirm: true } });
}

export function bambuFan(http: ServiceHttp, machine: string, percent: number) {
  return http.json<unknown>("POST", route(machine, "fan"), { json: { percent, confirm: true } });
}

/** A target of 0 switches the heater off; the time is not sent then. */
export function bambuTemperature(http: ServiceHttp, machine: string, heater: Heater, targetC: number, seconds: number) {
  return http.json<unknown>("POST", route(machine, "temperature"), { json: targetC === 0 ? { heater, target_c: 0, confirm: true } : { heater, target_c: targetC, seconds, confirm: true } });
}

export function bambuPrint(http: ServiceHttp, machine: string, action: "pause" | "stop") {
  return http.json<unknown>("POST", route(machine, "print"), { json: { action, confirm: true } });
}

/** Whether the server says it keeps a certificate of this printer that can be forgotten (`detail.access.certificate_remembered`, there only when it is true). */
export function certificateRemembered(machine: Pick<WorkMachineInfo, "detail">): boolean {
  const access = machine.detail?.access;
  return typeof access === "object" && access !== null && (access as Record<string, unknown>).certificate_remembered === true;
}

/** Makes the server forget the certificate it remembered for the printer (an administrator): the next one the printer shows is remembered instead. `forgotten` is false when it kept none. */
export function bambuForgetCertificate(http: ServiceHttp, machine: string) {
  return http.json<{ forgotten?: boolean }>("POST", route(machine, "forget-certificate"), { json: { confirm: true } });
}
