import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { Database } from '../infrastructure/database.js';
import { ApiError } from '../api/errors.js';

export type TaskKey = [church: string, actor: string, thread: string, id: string];
type Task = { domain: string; capability: string; version: number; payload: unknown; session_hash: string; deadline: Date };
const keyed = 'church_id=$1 AND actor_id=$2 AND thread_id=$3 AND id=$4';

export async function queueIntelligenceTask(client: PoolClient, key: TaskKey,
  task: { domain: string; capability: string; version: number; payload: unknown }, sessionHash: string) {
  await client.query(`INSERT INTO intelligence_tasks(church_id,actor_id,thread_id,id,domain,capability,version,payload,session_hash)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
  [...key, task.domain, task.capability, task.version, task.payload, sessionHash]);
}

export function intelligenceTaskWorker(database: Database, requireMfa: boolean) {
  const handlers = new Map<string, { permissions: readonly string[]; run: (key: TaskKey, payload: unknown, signal: AbortSignal) => Promise<void> }>();
  return {
    register<T>(domain: string, capability: string, version: number, permissions: readonly string[], schema: z.ZodType<T>,
      handler: (key: TaskKey, payload: T, signal: AbortSignal) => Promise<void>) {
      const identifier = JSON.stringify([domain, capability, version]);
      if (handlers.has(identifier)) throw new Error('Duplicate durable intelligence handler');
      handlers.set(identifier, { permissions, run: (key, payload, signal) => handler(key, schema.parse(payload), signal) });
    },
    async run() {
      const { rows } = await database.pool.query<{ church_id: string; actor_id: string; thread_id: string; id: string }>('SELECT * FROM intelligence_tasks_ready()');
      for (const candidate of rows) {
        const key: TaskKey = [candidate.church_id, candidate.actor_id, candidate.thread_id, candidate.id];
        const scoped = <T>(action: (client: PoolClient) => Promise<T>) =>
          database.transaction(key[0], key[1], action);
        let task: Task | undefined;
        try {
          task = await scoped(async client => {
            const claimed = await client.query<Task>(`UPDATE intelligence_tasks SET state='running' WHERE ${keyed}
              AND state='queued' AND deadline>now() RETURNING domain,capability,version,payload,session_hash,deadline`, key);
            return claimed.rows[0];
          });
          if (!task) continue;
          const session = await database.pool.query(`SELECT 1 FROM auth_sessions WHERE token_hash=$1 AND user_id=$2
            AND (expires_at IS NULL OR expires_at>now()) AND (NOT $3 OR mfa_verified_until>now())`,
          [task.session_hash, key[1], requireMfa]);
          if (!session.rowCount) throw new ApiError(403, 'session_expired', 'Contributor access expired.');
          const handler = handlers.get(JSON.stringify([task.domain, task.capability, task.version]));
          if (!handler) throw new ApiError(409, 'unsupported_task_version', 'This background action needs a newer worker.');
          await database.transaction(key[0], key[1], async (_client, member) => {
            if (!handler.permissions.every(permission => member.capabilities.includes(permission))) {
              throw new ApiError(403, 'permission_changed', 'Your workspace permissions changed.');
            }
          });
          await handler.run(key, task.payload, AbortSignal.timeout(Math.max(1, task.deadline.getTime() - Date.now())));
          await scoped(client => client.query(`UPDATE intelligence_tasks SET state='completed',settled_at=now(),payload='{}'::jsonb
            WHERE ${keyed} AND state='running'`, key));
        } catch (error) {
          if (task) await scoped(client => client.query(`UPDATE intelligence_tasks SET state='failed',failure=$5,settled_at=now(),payload='{}'::jsonb
            WHERE ${keyed} AND state='running'`, [...key, error instanceof ApiError ? error.code : 'execution_interrupted'])).catch(() => {});
          else if (!(error instanceof ApiError && error.statusCode === 404)) throw error;
        }
      }
    },
  };
}
