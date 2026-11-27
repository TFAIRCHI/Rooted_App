import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const sourceDirectory = resolve(dirname(scriptPath), '../migrations');
const manifestPath = join(sourceDirectory, 'checksums.json');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const filenamePattern = /^\d{3}_[a-z0-9_]+\.sql$/;

/** Read-only: validate complete coverage and plan exact, hash-pinned byte restoration. */
export async function prepareMigrations({ directory, manifest }) {
  if (manifest.version !== 1 || manifest.algorithm !== 'sha256' || !Array.isArray(manifest.migrations) || !manifest.migrations.length) {
    throw new Error('Invalid checksum manifest');
  }
  const expected = new Map();
  for (const [index, entry] of manifest.migrations.entries()) {
    if (!filenamePattern.test(entry.name) || Number(entry.name.slice(0, 3)) !== index + 1 ||
        !/^[a-f0-9]{64}$/.test(entry.sha256) ||
        !['applied-production', 'pending-candidate'].includes(entry.status) || expected.has(entry.name)) {
      throw new Error('Invalid or duplicate migration manifest entry');
    }
    expected.set(entry.name, entry);
  }
  if (!(await lstat(directory)).isDirectory() || (await lstat(directory)).isSymbolicLink()) {
    throw new Error('Migration directory must be a real directory');
  }
  const files = await readdir(directory, { withFileTypes: true });
  const found = new Set();
  for (const file of files) {
    if (!file.isFile() || file.isSymbolicLink()) throw new Error('Migration entries must be regular files');
    if (file.name === 'checksums.json') continue;
    if (!filenamePattern.test(file.name) || !expected.has(file.name)) throw new Error(`Unknown migration file: ${file.name}`);
    found.add(file.name);
  }
  if (found.size !== expected.size) throw new Error('Missing migration file / incomplete manifest coverage');
  const plan = [];
  for (const entry of expected.values()) {
    const original = await readFile(join(directory, entry.name));
    let bytes = original;
    let conversion = 'unchanged';
    if (hash(original) !== entry.sha256) {
      // latin1 round-trips every byte; only CR/LF pairs are transformed.
      const lf = Buffer.from(original.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
      const crlf = Buffer.from(lf.toString('latin1').replace(/\n/g, '\r\n'), 'latin1');
      if (hash(lf) === entry.sha256) { bytes = lf; conversion = 'LF'; }
      else if (hash(crlf) === entry.sha256) { bytes = crlf; conversion = 'CRLF'; }
      else throw new Error(`Unapproved migration bytes: ${entry.name}`);
    }
    plan.push({ ...entry, conversion, bytes });
  }
  return plan;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !['--check', '--verify-packaged'].includes(args[0])) {
    throw new Error('Use --check or --verify-packaged; this verifier never writes migration files');
  }
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const directory = args[0] === '--verify-packaged' ? resolve(sourceDirectory, '../dist/migrations') : sourceDirectory;
  // copy-assets.mjs already canonicalizes build output. Verify its exact bytes.
  const plan = await prepareMigrations({ directory, manifest });
  if (args[0] === '--verify-packaged' && plan.some(entry => entry.conversion !== 'unchanged')) {
    throw new Error('Packaged migration bytes differ from frozen manifest');
  }
  console.log(JSON.stringify({ mode: args[0], validated: plan.length, conversions: plan.filter(entry => entry.conversion !== 'unchanged').map(({ name, conversion }) => ({ name, conversion })) }));
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
