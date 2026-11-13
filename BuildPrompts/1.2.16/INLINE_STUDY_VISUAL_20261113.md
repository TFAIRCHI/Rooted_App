# Generated image visibility

Generated image candidates now load directly beneath study content instead of requiring the Create or edit a study image toggle. The editor polls image status while the page is visible, including when no image task existed at mount, so Co-Writer images appear as they become available. Description and attachment controls remain visible beside the candidates.

Frontend typecheck, lint, 61 unit tests and the production build passed. Coverage verifies the image panel is present in the editor and a candidate created after mount appears without a panel-opening action.

Source: `a3a944d`. Frontend tag: `study-visual-20261113-1`. Registry digest: `sha256:7b6f287a285661f7858bf0f84286d0a68bc853790ac2f3a0962cf945242bd81c`. Revision: `rooted-frontend-centralus--visual1-111326`. This frontend-only release requires no migration or worker update.
