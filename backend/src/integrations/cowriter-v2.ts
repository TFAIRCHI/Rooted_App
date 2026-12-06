import { CowriterAdapter, cowriterConfig } from './cowriter.js';
import type { DecisionModel } from '../modules/cowriter-v2-orchestrator.js';

export const conversationalModel: DecisionModel = async (input, instructions, options) => {
  const config = cowriterConfig();
  return new CowriterAdapter({ ...config, timeoutMs: 18_000 }).chat(input, instructions, {
    ...options, json: process.env.STUDY_COWRITER_V2_PROVIDER_JSON_MODE === 'true',
  });
};
