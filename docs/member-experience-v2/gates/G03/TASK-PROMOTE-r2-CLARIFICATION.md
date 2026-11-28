# G03 release verification clarification r2 (immutable)

This narrowly clarifies the r1 phrase “same safe read-only smoke as G02” / “API401/no-store/noindex.” All other r1 boundaries, artifacts, rollout settings, mandatory failure recovery and pilot administrator publication requirements remain in force.

Evidence: MASTER_UPDATE.md §11 requires authenticated/restricted previews with no publicly indexed synthetic church data. It does not prescribe an X-Robots-Tag on an unauthenticated JSON API error. The actual accepted baseline gates/G02/r3/production/production-smoke.mjs asserts no-store and noindex on the protected HTML page and asserts anonymous API401. The baseline release summary compressed those separate assertions. Existing backend design-preview-routes.ts sets X-Robots-Tag after authentication; its anonymous401 has no such header. This behavior is unchanged in G03.

Named finding RQ01 is a verification-script expectation defect, not evidence of an application security regression: the new G03 smoke added a requirement for noindex on the anonymous JSON401 beyond the baseline. Retain protected HTML no-store/noindex and absence of protected data, API401/no-store, unchanged authentication/MFA/grant, and every remaining domain smoke. Remove only the extra API X-Robots-Tag assertion in focused repair1; preserve the failed result and this explanation. No application code modification, new artifact or scope waiver is authorized by this clarification.

ORCH initially directed recovery under the ambiguous r1 wording, then checked the controlling directive and actual baseline script and rescinded that instruction before recovery if no writes had begun. If recovery started, complete it safely and report state before any further promotion. RELEASE must record actual actions, not infer that recovery did or did not occur.

Continue the remaining bounded production smoke against the same accepted images when current health is established. Any actual mandatory protection, authorization, data, route or domain failure still requires the r1 stop/recovery protocol. Do not count a healthy deployment as actual pilot administrator review/publication or G03 completion.
