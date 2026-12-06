import { z } from 'zod';
import { ApiError } from '../api/errors.js';

export type CapabilityDescriptor = {
  name: string; domain: string; nameForPeople: string; version: number; description: string;
  effect: 'read' | 'proposal'; confirmation: 'none' | 'before_saved_change';
  common?: boolean;
};
type Identity = { capabilities: string[] };
type Gate = { permissions?: string[]; enabled?: () => boolean; common?: boolean };

export function capabilityRegistry<Member extends Identity, Scope extends { member: Member }, Result>(
  result: z.ZodType<Result>,
) {
  const entries = new Map<string, { descriptor: CapabilityDescriptor; gate: Gate; execute: (scope: Scope, raw: unknown) => Promise<Result> }>();
  return {
    register<Input>(domain: string, name: string, definition: {
      description: string; effect: CapabilityDescriptor['effect']; confirmation: CapabilityDescriptor['confirmation'];
      input: z.ZodType<Input>; run: (scope: Scope, input: Input) => Promise<Result>;
    }, gate: Gate = {}) {
      if (entries.has(name)) throw new Error(`Duplicate conversational capability: ${name}`);
      const { description, effect, confirmation } = definition;
      const descriptor = { domain, name, nameForPeople: name.split('.').at(-1)!.replaceAll('_', ' '), version: 1, description, effect, confirmation, common: gate.common };
      entries.set(name, { descriptor, gate, execute: async (scope, raw) => {
        const input = definition.input.safeParse(raw);
        if (!input.success) throw new ApiError(422, 'capability_input', 'Use the listed inputs for this operation.');
        return result.parse(await definition.run(scope, input.data));
      } });
    },
    menu(member: Member) {
      return [...entries.values()].filter(entry => isAvailable(entry.gate, member)).map(entry => entry.descriptor);
    },
    async execute(scope: Scope, name: string, raw: unknown) {
      const entry = entries.get(name);
      if (!entry) throw new ApiError(422, 'unsupported_capability', 'I couldn’t find an application action for that request.');
      if (!isAvailable(entry.gate, scope.member)) throw new ApiError(403, 'capability_restricted', 'Your current permissions or church setup don’t allow that action.');
      return entry.execute(scope, raw);
    },
  };
}

function isAvailable(gate: Gate, member: Identity) {
  return (gate.enabled?.() ?? true) && (gate.permissions?.every(permission => member.capabilities.includes(permission)) ?? true);
}

export function discoverCapabilities(catalog: CapabilityDescriptor[], activeDomains: ReadonlySet<string>) {
  const capabilities = catalog.filter(entry => entry.common || activeDomains.has(entry.domain));
  const hidden = catalog.filter(entry => !entry.common && !activeDomains.has(entry.domain));
  const otherDomains = [...new Set(hidden.map(entry => entry.domain))];
  return { capabilities, otherDomains, capabilityDirectory: hidden.map(({ name, domain }) => ({ name, domain })) };
}
