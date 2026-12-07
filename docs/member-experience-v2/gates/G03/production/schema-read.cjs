const pg=require('pg'),fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto');
(async()=>{const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();try{await c.query('BEGIN READ ONLY');const rows=(await c.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;const manifest={
  "version": 1,
  "algorithm": "sha256",
  "historySource": "docs/member-experience-v2/gates/G02/evidence/production-migration-inventory.log (rooted-migrate-9dekhut, read-only inventory)",
  "migrations": [
    {
      "name": "001_core.sql",
      "sha256": "ad28717a354cb950132a7ddbbf8055ed78cdf3200f1e0c7f5fefff7b7a68c7cc",
      "status": "applied-production"
    },
    {
      "name": "002_providers.sql",
      "sha256": "44afe9ce336c082842def5f72cd498381a1d910ae16b76e966293345d90136cf",
      "status": "applied-production"
    },
    {
      "name": "003_core_hardening.sql",
      "sha256": "53f96d973f9d195d9ba70f215580a91ce5294bd7e746a0e2b7e4b0cd2dc8a597",
      "status": "applied-production"
    },
    {
      "name": "004_community_and_onboarding.sql",
      "sha256": "dcb6da8bce3114dd45e1cffaf377bf19c8633b71849355a87eb7d8dc97424353",
      "status": "applied-production"
    },
    {
      "name": "005_privacy_and_participation.sql",
      "sha256": "3f06264ff44623d088abcaf409f1d66a92ca0d13e7149be8624c506d216fb508",
      "status": "applied-production"
    },
    {
      "name": "006_revision_source_snapshots.sql",
      "sha256": "885ffb88bf48de66a43df3a61e8fd761d955ccfd75523fc2349e3cf08dfd2cc2",
      "status": "applied-production"
    },
    {
      "name": "007_rooted_theme.sql",
      "sha256": "fda03999f13da6736dbae5b865a3ad82c33bd2b377ad408f6c5ef6570d662d3f",
      "status": "applied-production"
    },
    {
      "name": "008_unified_study_approval.sql",
      "sha256": "59b733fea430c7d547723508a9cef2596a55acb04b3b5fc9a43e4f3792228ebc",
      "status": "applied-production"
    },
    {
      "name": "009_rooted_brand_assets.sql",
      "sha256": "0468ad7994fe82c3905f0790a69945fb4ab74f60f89481522ea69d7fbd29f6af",
      "status": "applied-production"
    },
    {
      "name": "010_theme_capability_backfill.sql",
      "sha256": "65a165c6a7f7efa93379b21a6bbedf1475cbb7e9ff60b4733a2428f14f13ffc9",
      "status": "applied-production"
    },
    {
      "name": "011_unique_study_dates.sql",
      "sha256": "197d205ff5b8227743d3aa12cac41fbd187b17778fdcd83aa93387f06322b58c",
      "status": "applied-production"
    },
    {
      "name": "012_study_review_requests.sql",
      "sha256": "cd9170372b19bb7cb007c674cf07b742cd99f3deaba3e7ff75aa81729448691e",
      "status": "applied-production"
    },
    {
      "name": "013_engagement_read.sql",
      "sha256": "66c4bde45f799689466fe211fc7131327c2c3e2539b2d76bcdd5f9d514faf301",
      "status": "applied-production"
    },
    {
      "name": "014_manual_publication_mode.sql",
      "sha256": "73fcc64a73cc7610407c1d9641e2a05c37b873af4aecaccd3cf67301029295e7",
      "status": "applied-production"
    },
    {
      "name": "015_local_demo_credentials.sql",
      "sha256": "a7a006cd75fc111b6e1ddc821685025d6f394538990c58a3e794597d7a9f38bd",
      "status": "applied-production"
    },
    {
      "name": "016_single_study_approval.sql",
      "sha256": "9c7299b7c579426d51c625ed2289e9d446d9f2715da58910cab715b4661247b8",
      "status": "applied-production"
    },
    {
      "name": "017_study_lifecycle.sql",
      "sha256": "16004d3ab8bc8e4a3dad9b3d83f54c5a3dd5588c53ef1491b54961e362f78175",
      "status": "applied-production"
    },
    {
      "name": "018_community_engagement.sql",
      "sha256": "3e2f7a29934c44f2990e3e22e407e077dfd62023f4b115f5377464929d7fa48e",
      "status": "applied-production"
    },
    {
      "name": "019_study_cowriter.sql",
      "sha256": "24b1bebad94e416f534cd64e57377bf514c2dfebf3177c47603d63e26addbb16",
      "status": "applied-production"
    },
    {
      "name": "020_cowriter_day_scope.sql",
      "sha256": "5c03d2a94fdbc9946302ee550cdeeb2928c5e2616540afbf862e439928ffbc45",
      "status": "applied-production"
    },
    {
      "name": "021_guided_study_workflows.sql",
      "sha256": "6bafe33075cc221cbab77f14becf69a5c10484fd6a00c3819de21e20e8217fc2",
      "status": "applied-production"
    },
    {
      "name": "022_cowriter_day_confirmation.sql",
      "sha256": "12084c2df50d5a0225157e686dd6b344c3b3a112ac399af9299b6c56500202d4",
      "status": "applied-production"
    },
    {
      "name": "023_cowriter_conversation_first.sql",
      "sha256": "d78bd13f6d7637cb2d9508df89454165e613a08d4565bbef8dc0c270f638a10d",
      "status": "applied-production"
    },
    {
      "name": "024_conversation_plan_bridge.sql",
      "sha256": "25ded5e3be636cee036610e53e119cfb4c1222b485cba8595851b4c3b98e58cd",
      "status": "applied-production"
    },
    {
      "name": "025_auth_continuation.sql",
      "sha256": "48f137dfdb504d097eac8836b152d9c4108ed428a3ffdac510bc91293c0ae8c6",
      "status": "applied-production"
    },
    {
      "name": "026_positive_reactions.sql",
      "sha256": "3c100618ee5dc1ffcdb7bbc67e819731b9fceb38266743946e7783f586fd335c",
      "status": "applied-production"
    },
    {
      "name": "027_access_based_sessions.sql",
      "sha256": "61b7ce165fe54702314c72af02614a0b09f09e1920b584c1cac0336a7291c3ba",
      "status": "applied-production"
    },
    {
      "name": "028_admin_review_authority.sql",
      "sha256": "e0cda23db4879d5d3ada927df58650a77052b27741f2b70b610ab0018a3df8f7",
      "status": "applied-production"
    },
    {
      "name": "029_public_study_migration.sql",
      "sha256": "9725b8b91d8cecd00c5ae81d2d5982f3b9f9478d796f64171ee74e9ebed082d6",
      "status": "applied-production"
    },
    {
      "name": "030_sms_keyword_optin.sql",
      "sha256": "1a0e190478bac9102d6f8c59fa4594a7d4d7435082fc3f8fa393f8619a6aee51",
      "status": "applied-production"
    },
    {
      "name": "031_email_invitations.sql",
      "sha256": "0d6981b2d9d0be423054b6a7eec1d3111c4c9a5adcc7745df7165bfd2f816d5e",
      "status": "applied-production"
    },
    {
      "name": "032_cowriter_guidance_series.sql",
      "sha256": "ce0ad93bd4f4ef20721db4ec231806bf732047f3cc612947ebf9e2fcbacdaa43",
      "status": "applied-production"
    },
    {
      "name": "033_cowriter_orchestration.sql",
      "sha256": "f457d2b5618a34bfb840bd5c547cfb66c7f2ed37f25226b92f117150660b1d2d",
      "status": "applied-production"
    },
    {
      "name": "034_workflow_study_reviews.sql",
      "sha256": "973d1959d45efede1251e485fa50975fc84c63771460440ece647c7a0622b467",
      "status": "applied-production"
    },
    {
      "name": "035_study_images.sql",
      "sha256": "2a7af6c38d083d0a9d3e200d06e94083eb7e5941b5c24279a8090fa06f2a62ce",
      "status": "applied-production"
    },
    {
      "name": "036_cowriter_manager_plan.sql",
      "sha256": "6700c2ecedf4bc2acb91a28ff46d5f86c10e2d4d03d35e0927af811ac4ffbd0e",
      "status": "applied-production"
    },
    {
      "name": "037_cowriter_manager_commands.sql",
      "sha256": "9bcdcd74908cb9d58ae385407d54a45236452d71496715b21c4f4f986c134b4b",
      "status": "applied-production"
    },
    {
      "name": "038_manager_image_recovery.sql",
      "sha256": "06de934e94e4e8392f5be62be5d58b65a4721d2a41d82ba83a9d8659a0471da4",
      "status": "applied-production"
    },
    {
      "name": "039_manager_image_terminal_recovery.sql",
      "sha256": "535b99565268c8767d1a47369856b4a79eafbb394a232566f36e07587026dddf",
      "status": "applied-production"
    },
    {
      "name": "040_cowriter_request_manager.sql",
      "sha256": "3e98181e94bdf444c374b29bd8ddf676bd1e6a1bd7da36950c61868f95a1d21b",
      "status": "applied-production"
    },
    {
      "name": "041_selected_study_workflows.sql",
      "sha256": "81d6dd0b9a5ef1b2f9f3bec059567b62dda87b382aea588a6889106f3f1f23a9",
      "status": "applied-production"
    },
    {
      "name": "042_contributor_review_and_delete.sql",
      "sha256": "6d9642649b2cba030143d020ebca9590e291a24c84e6cc771f6494186a2c2863",
      "status": "applied-production"
    },
    {
      "name": "043_contributor_publication.sql",
      "sha256": "c76176cf030d36b6b94556c2d5e138b774a6ca84a0cc4ac76f20b65ac859a29d",
      "status": "applied-production"
    },
    {
      "name": "044_study_narrations.sql",
      "sha256": "66aeae56b9e1bfd08f3b71152e9ac8b194b11cda69f275097ce38736036cf626",
      "status": "applied-production"
    },
    {
      "name": "045_ministry_groups.sql",
      "sha256": "504abf2de95a6fb88b39b8cdf3509bed2a9b5b3249f88c7b58921c3385e85c9e",
      "status": "applied-production"
    },
    {
      "name": "046_cowriter_block_context.sql",
      "sha256": "a5abf6cffbe639566755f6e4a99749e30a54313b815473176219d12457af8244",
      "status": "applied-production"
    },
    {
      "name": "047_group_publication_access.sql",
      "sha256": "340819ebc56d8b3c4bebb9a3f80af55e164b9f0358b03d5524edaff6011c263c",
      "status": "applied-production"
    },
    {
      "name": "048_shared_study_dates.sql",
      "sha256": "bb4ff4f55593de5be10a04d988463a5e374ca5dae75479730c4b65484df2b7af",
      "status": "applied-production"
    },
    {
      "name": "049_member_v2_foundation.sql",
      "sha256": "3ec88fdb2731634185eb6bd2edc41ef193232325f915491c51bb8dda08d15bb8",
      "status": "applied-production"
    },
    {
      "name": "050_member_v2_homepage.sql",
      "sha256": "72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8",
      "status": "pending-candidate"
    }
  ]
}
;assert.equal(rows.length,49);for(const r of rows)assert.equal(r.checksum,manifest.migrations.find(m=>m.name===r.name)?.sha256);const ids=[...new Set(JSON.parse(process.env.ROOTED_PREVIEW_ADMIN_USER_IDS||'[]'))].sort();console.log('G03_PREFLIGHT '+JSON.stringify({count:rows.length,checksums:'49/49 ALL_MATCH',last:rows.at(-1),previewGrantCount:ids.length,previewGrantFingerprint:crypto.createHash('sha256').update(ids.join(',')).digest('hex').slice(0,16),mode:'BEGIN READ ONLY; runtime existing API; no sessions or member rows read'}));await c.query('ROLLBACK');}finally{await c.end();}})().catch(e=>{console.error('G03_PREFLIGHT failed code='+String(e.code||'assertion'));process.exit(1)});
