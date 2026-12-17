// Floor 5: the admission policy the player writes, the images that arrive, and how the policy decides.
// Pure functions (the game and the tests use them).
import { IMAGE_TAG, SIGNING_KEY } from './digests.ts';

export type SigRule = 'none' | 'any' | 'ours';
export type CveRule = 'ignore' | 'critical' | 'all';
export interface Policy { sig: SigRule; cve: CveRule; latestOnly: boolean; trustRegistry: boolean }
export const DEFAULT_POLICY: Policy = { sig: 'none', cve: 'ignore', latestOnly: false, trustRegistry: false };
export const SIG_LABEL: Record<SigRule, string> = { none: 'No signature needed', any: 'Any valid signature', ours: `Signed with our key (${SIGNING_KEY})` };
export const CVE_LABEL: Record<CveRule, string> = { ignore: 'Ignore CVEs', critical: 'Block critical CVEs', all: 'Block every CVE, even low ones' };

export interface Arrival { name: string; tag: string; fromOurRegistry: boolean; sig: 'ours' | 'stranger' | 'none'; cves: 'none' | 'low' | 'critical'; ours?: boolean }
const SIG_TEXT = { ours: `signed with ${SIGNING_KEY}`, stranger: 'signed with an unknown key', none: 'not signed' };
const CVE_TEXT = { none: 'no known CVEs', low: '2 low CVEs', critical: '1 critical CVE' };
export const describeArrival = (a: Arrival) => `${a.name} · ${a.fromOurRegistry ? 'our registry' : 'outside registry'} · ${SIG_TEXT[a.sig]} · ${CVE_TEXT[a.cves]}`;

/** Images arriving at the cluster in floor-5 room n (your release first; the others must be refused). */
export function arrivals(room: number): Arrival[] {
  const ours: Arrival = { name: `${IMAGE_TAG} (your release)`, tag: '1.4', fromOurRegistry: true, sig: 'ours', cves: 'low', ours: true };
  const names = ['metrics', 'cache', 'web', 'report', 'queue'];
  const n = names[(room - 1) % names.length];
  const stranger: Arrival = { name: `${n}:2.${room}`, tag: `2.${room}`, fromOurRegistry: room % 2 === 0, sig: 'stranger', cves: 'none' };
  const critical: Arrival = { name: `${names[room % names.length]}:3.1`, tag: '3.1', fromOurRegistry: false, sig: 'ours', cves: 'critical' };
  const latest: Arrival = { name: 'tools:latest', tag: 'latest', fromOurRegistry: true, sig: 'none', cves: 'none' };
  return [ours, stranger, critical, latest];
}

export interface Decision { admit: boolean; reason: string }
export function decide(p: Policy, a: Arrival): Decision {
  if (p.trustRegistry && a.fromOurRegistry) return { admit: true, reason: 'from our registry, so no checks ran' };
  if (p.latestOnly && a.tag !== 'latest') return { admit: false, reason: 'tag is not latest' };
  if (p.sig === 'any' && a.sig === 'none') return { admit: false, reason: 'not signed' };
  if (p.sig === 'ours' && a.sig !== 'ours') return { admit: false, reason: a.sig === 'none' ? 'not signed' : 'not signed with our key' };
  if (p.cve === 'critical' && a.cves === 'critical') return { admit: false, reason: 'critical CVE' };
  if (p.cve === 'all' && a.cves !== 'none') return { admit: false, reason: a.cves === 'low' ? 'has low CVEs' : 'critical CVE' };
  const checks = [p.sig === 'ours' ? 'signature verified with our key' : p.sig === 'any' ? 'has a signature' : 'no signature check', p.cve === 'ignore' ? 'CVEs not checked' : 'no blocked CVEs'];
  return { admit: true, reason: checks.join(', ') };
}

/** Why a policy got an arrival wrong (shown in the admission replay, held until the player moves on). */
export function policyWhy(p: Policy, a: Arrival): string {
  if (a.ours) {
    if (p.latestOnly) return 'Your own release is tagged 1.4, so "latest only" refused it. Tags are names, not proof: check signatures and CVEs instead.';
    if (p.cve === 'all') return 'Your release has 2 low CVEs, so "block every CVE" refused it. Most images have some; block the critical ones.';
    return 'Your own release was refused.';
  }
  if (p.trustRegistry && a.fromOurRegistry) return 'Skipping checks for your own registry let it in. Anyone who can push there could slip an image past the gate.';
  if (a.sig === 'stranger') return 'Its signature is valid, but for a stranger’s key. Require signatures from your own key.';
  if (a.sig === 'none') return 'It is not signed. Require a signature from your own key.';
  if (a.cves === 'critical') return 'It is signed by you, but has a critical CVE. Block critical CVEs too.';
  return 'It should have been refused.';
}

export const policyIsRight = (p: Policy, room: number) => arrivals(room).every((a) => decide(p, a).admit === !!a.ours);

