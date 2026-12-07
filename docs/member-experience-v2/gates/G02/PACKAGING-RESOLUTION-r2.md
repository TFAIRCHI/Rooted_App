# Read-only packaging verification resolution

The RELEASE agent hit the session usage limit after creating the manifest/helper/Dockerfile change, before tests or handoff. ORCH resumed serial RELEASE duties from the same scoped packet; no independent completion is claimed for the failed turn.

Further source investigation found the existing copy-assets.mjs already normalizes packaged SQL to LF. An actual running-image inventory verified ALL49 packaged files match the frozen production001–048 hashes plus candidate049. The raw checkout warning was not an actual image mismatch. No historical SQL or stored checksum needs modification.

Therefore remove the unnecessary build-write mode. Keep a strictly READ ONLY frozen manifest verifier, invoked after the existing build/copy step. It rejects missing/unknown/path-invalid/semantically changed migrations and any packaged byte mismatch. Source check mode reports harmless expected line-ending conversions without writing. Docker packaging continues through the existing copier, with a new exact-byte assertion only. Meaningful focused tests and an actual packaged048→049 isolated upgrade follow. Existing source SQL, copier, migrate.ts and production checksum records remain unchanged.
