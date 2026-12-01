"""Clone the documented synthetic G03 fixture into a fresh G04-only database."""
import hashlib
import json
import subprocess
import uuid
from datetime import datetime, timezone
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
CONTAINER = "rooted-v2-g03-postgres"
SOURCE = "gather_g03_stage_29e502b4491d41d195652b97e5199ff7"
GRACE = "10000000-0000-4000-8000-000000000001"
RIVERSIDE = "10000000-0000-4000-8000-000000000002"
PUBLICATION = "69adb123-5bb6-4b01-b8a7-a5a4a197484b"
CONTENT = "0f10a839-9ba9-4ea0-8684-ce9e59e47c29"
LIMIT = 64 * 1024 * 1024


def docker(*args, archive=None, timeout=30):
    return subprocess.run(
        ["docker", *args], input=archive, stdout=subprocess.PIPE,
        check=True, timeout=timeout,
    ).stdout


def query(database, sql, user="postgres"):
    return docker(
        "exec", CONTAINER, "psql", "-XAt", "-v", "ON_ERROR_STOP=1",
        "-U", user, "-d", database, "-c", sql,
    ).decode().strip()


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def snapshot(database):
    return json.loads(query(database, f"""
      SELECT json_build_object(
        'churches', (SELECT json_agg(json_build_array(id,slug,public_read_enabled) ORDER BY slug) FROM churches),
        'fixtureUsernames', (SELECT json_agg(username ORDER BY username) FROM local_credentials WHERE enabled),
        'providerRows', (SELECT count(*) FROM provider_connections) +
          (SELECT count(*) FROM integration_states) + (SELECT count(*) FROM provider_contacts) +
          (SELECT count(*) FROM provider_send_intents),
        'narrations', (SELECT count(*) FROM study_narrations),
        'publishedStudy', (SELECT count(*) FROM publications p JOIN aggregates a
          ON a.church_id=p.church_id AND a.live_publication_id=p.id
          WHERE p.church_id='{GRACE}' AND p.id='{PUBLICATION}' AND p.content_id='{CONTENT}'),
        'morganCanAdministerGrace', (SELECT count(*) FROM memberships m JOIN local_credentials c
          ON c.user_id=m.user_id WHERE c.username='morgan.admin' AND c.enabled
          AND m.church_id='{GRACE}' AND m.active AND 'admin:manage'=ANY(m.capabilities)),
        'publicConfiguration', (SELECT s.public_payload->'configuration'->'modules'
          FROM member_experience_homepage_snapshots s JOIN member_experience_homepage_publication_head h
          ON h.church_id=s.church_id AND h.publication_id=s.id WHERE h.church_id='{GRACE}')
      )
    """))


def migrations(database):
    return dict(
        row.split("|") for row in query(database, "SELECT name,checksum FROM schema_migrations ORDER BY name").splitlines()
    )


def main():
    database_evidence = DIRECTORY / "database-preflight.json"
    require(not database_evidence.exists(), "G04 database evidence already exists. Retain the existing database.")
    container = json.loads(docker("inspect", CONTAINER))[0]
    require(container["Config"]["Labels"].get("rooted.initiative") == "member-v2-g03", "Wrong PostgreSQL label")
    require(container["State"]["Running"] and container["HostConfig"]["PortBindings"] ==
            {"5432/tcp": [{"HostIp": "127.0.0.1", "HostPort": "54350"}]}, "Expected running loopback fixture PostgreSQL")
    source_size = int(query("postgres", f"SELECT pg_database_size('{SOURCE}')"))
    require(0 < source_size < LIMIT, "Fixture database exceeds the bounded copy size")

    source = snapshot(SOURCE)
    require(source["churches"] == [[GRACE, "grace", True], [RIVERSIDE, "riverside", False]], "Unexpected fixture churches")
    require(source["fixtureUsernames"] == ["anna.contributor", "james.contributor", "morgan.admin", "riley.member"],
            "Unexpected fixture credentials")
    require(source["providerRows"] == 0 and source["narrations"] == 0, "Unexpected provider or narration data")
    require(source["publishedStudy"] == 1 and source["morganCanAdministerGrace"] == 1, "Missing study or Morgan fixture")
    require(source["publicConfiguration"]["homepage"] is True and
            source["publicConfiguration"]["studyReader"] is False, "Unexpected existing release flags")

    manifest = json.loads((DIRECTORY.parents[4] / "backend/migrations/checksums.json").read_text())
    expected = {entry["name"]: entry["sha256"] for entry in manifest["migrations"]}
    require(len(expected) == 50 and migrations(SOURCE) == expected, "G03 source migration checksums differ")
    archive = docker(
        "exec", CONTAINER, "pg_dump", "-U", "postgres", "-d", SOURCE,
        "--format=custom", "--lock-wait-timeout=5000",
        "--exclude-table-data=public.auth_flows", "--exclude-table-data=public.auth_sessions",
    )
    require(0 < len(archive) < LIMIT, "Export exceeds the bounded copy size")

    target = f"gather_g04_stage_{uuid.uuid4().hex}"
    print(f"Creating fresh fixture database {target}", flush=True)
    query("postgres", f"CREATE DATABASE {target} TEMPLATE template0")
    docker(
        "exec", "-i", CONTAINER, "pg_restore", "-U", "postgres", "-d", target,
        "--single-transaction", "--exit-on-error", archive=archive,
    )
    require(migrations(target) == expected, "Restored migration checksums differ")
    require(snapshot(target) == source, "Restored fixture checks differ")
    require(query(target, "SELECT (SELECT count(*) FROM auth_sessions) + (SELECT count(*) FROM auth_flows)") == "0",
            "Transient authentication records were copied")
    require(query(target, "SELECT current_user,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user",
                  user="gather_runtime") == "gather_runtime|f|f", "Unexpected runtime role")
    require(query(target, "SELECT count(*) FROM publications", user="gather_runtime") == "0",
            "Unexpected unscoped visibility under RLS")

    evidence = {
        "preparedAtUtc": datetime.now(timezone.utc).isoformat(),
        "clusterContainer": CONTAINER,
        "sourceDatabase": SOURCE,
        "stageDatabase": target,
        "sourceBytes": source_size,
        "archiveBytes": len(archive),
        "archiveSha256": hashlib.sha256(archive).hexdigest(),
        "archiveRetention": "in-memory only",
        "excludedTableData": ["auth_flows", "auth_sessions"],
        "canonicalMigrationsMatched": len(expected),
        "baseline": source,
        "restoreFixtureMatches": True,
        "runtimeRole": "gather_runtime, no superuser or RLS bypass; unscoped publication count 0",
    }
    database_evidence.write_text(json.dumps(evidence, indent=2) + "\n")
    print(f"Verified canonical migrations and stage fixture; wrote {database_evidence.name}")


if __name__ == "__main__":
    main()
