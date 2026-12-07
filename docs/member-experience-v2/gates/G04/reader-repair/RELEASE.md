# G04 reader correction and pilot closure

**G04 COMPLETE.** The owner approved and reviewed the activated pilot. Victory Baptist publication and configuration v3 were independently observed active. The owner requested placing the reference and sharing panel below the desktop audio and showing actual verse text. Both corrections passed.

Final source `72ba57fa23947e96ef7112627778eb093539dca3`. Exact local staging at 127.0.0.1:3336 used synthetic publications. Backend and frontend artifacts are in CANDIDATE.json, with final stage identity in stage-short-desktop-repair.json. Four focused KJV/citation tests, one PostgreSQL reader/audio case, scoped lint, TypeScript and Linux builds passed. Independent source review and browser evidence are in SECURITY.md and VISUAL.md. Two named desktop focus fixes and a subpixel browser harness tolerance were recorded. The first Linux candidate also required correcting shared import resolution.

Production API `rooted-api--v2-g04-reader-fix-1201` and frontend `rooted-frontend-centralus--v2-g04-reader-fix-1201` are Healthy, latestReady, and each receives 100 percent traffic. Existing worker, migration job, identity and configuration fingerprints matched preflight. No schema, provider, authentication, role, content, or notification changes. See artifacts.json and final-cloud.json. Recovery uses the exact prior images in preflight-cloud.json and the established image-only recovery path.

The study and homepage response fingerprints matched before and after promotion. The same canonical study returned all six verses of Psalm 23 and the text of John 15:11 from KJV 1769. The actual production Chrome pass at 1440 px verified the right rail below the audio. At 390 px the panel and study use one column with zero overflow. The protected preview API returned 401. Production media requests and synthesis requests were zero. See production-postdeploy.json and production-layout.json.

G05 follows as an isolated gate with the remaining D004 and D006 decisions scoped in gates/G05/RESUME-r1.md.
