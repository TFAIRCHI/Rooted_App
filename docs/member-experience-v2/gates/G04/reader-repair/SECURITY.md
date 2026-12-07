# G04 reader repair security review

## Disposition

Source review passed for `cddba2993b80d8181d84726fc0a19b31f5293c9e`. This review covers the reader repair in `691545765517c9a1923cadf6a844933e8da846c4` and the subsequent availability fix. No release-blocking findings remain in the assigned security scope.

## Availability finding resolved

The original reader repair expanded every distinct citation from all Scripture blocks into a single uncached response. Full chapters and overlapping ranges could substantially increase the CPU, memory and transfer cost of an anonymous read of a large approved study.

The updated parser stops after 12 distinct citation candidates and preserves the existing source priority, beginning with the saved structured reading. The experience route attempts at most 12 local passage resolutions, emits at most 256 verified verses in total, and omits unresolved and over-budget passages. The bounded response also bounds Scripture rendering in the reader. The extraction limit applies before resolution, so unresolved candidates use citation slots. A large set of citations may be shortened in the reader.

## Verified controls

- The experience route binds the request slug to a church through the existing authenticated-member or public-visitor path. It sets church and actor scope in the transaction, checks both public-reading switches for guests, requires an enabled published reader module, and resolves citations only after selecting an accessible live publication. The read filters by church and publication ID and excludes deleted, withdrawn, and superseded publications. Migration `047_group_publication_access.sql` retains the restrictive group publication policy.
- The citation parser uses a fixed book list and string operations. It strips HTTP(S) URLs before scanning. The resolver builds lookup keys for a fixed local file path and reads chapter and verse text from the checked-in `backend/scripture/kjv-1769-vpl.txt` after verifying its SHA-256 digest. The parser and resolver call no network or provider API.
- Co-Writer callers retain `resolveKjv`. The moved book table has the same entries. The strict reference expression, 30-verse limit, canonical output, `KjvReading` fields and digest calculation are unchanged. The reader-only resolver handles chapter references. The reviewed commits contain no Co-Writer route, workflow, or generated wire-schema change.
- The sidebar still renders `StudySharing` only when `shareAllowed` is true. The API requires public reading and excludes group-only distribution from that flag. The card uses verse text from the local resolver, or the saved featured verse when its number and text agree with the resolver. The sidebar move preserves the same encoded study path and share component.

This review used commit and source inspection. No tests ran and no deployment was performed. The only authored file was this handoff.
