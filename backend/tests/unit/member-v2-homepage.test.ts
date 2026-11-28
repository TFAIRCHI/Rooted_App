import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import * as C from '../../contracts/member-v2-homepage.js';
import { parseMemberV2PilotChurchIds } from '../../src/infrastructure/config.js';
import { disabledMemberV2Configuration, parseMemberV2DeploymentEnabled } from '../../src/modules/member-v2-configuration.js';
import { canonical, hash } from '../../src/modules/revisions.js';
import { contrastRatio, effectiveHomepageCapabilities, homepageDefaultTokens, validateHomepageContrast, verifyHomepageSnapshot, verifyHomepageAppearance } from '../../src/modules/member-v2-homepage.js';

const id=randomUUID(),other=randomUUID();
const appearance={schemaVersion:1,template:'quiet',typeface:'sansSerif',desiredBrand:{churchName:'Actual church',mode:'light',tokens:homepageDefaultTokens,assetId:null},baseBrand:{themeRevisionId:null,hash:'a'.repeat(64)},welcome:{heading:'A faithful next step, every day.',body:''},orderedModules:[]};
test('strict complete appearance: both templates, typefaces, bounded text, safe brand and unique module ordering',()=>{
 assert.ok(C.memberV2AppearanceV1Schema.safeParse(appearance).success);
 assert.ok(C.memberV2AppearanceV1Schema.safeParse({...appearance,template:'editorial',typeface:'editorial'}).success);
 for(const patch of [{template:'arbitrary'},{typeface:'https://example.com/font'},{welcome:{heading:'<script>',body:''}},{welcome:{heading:'Heading',body:'x'.repeat(251)}},{orderedModules:['games','games']},{desiredBrand:{...appearance.desiredBrand,tokens:{brand:'#ffffff'}}},{desiredBrand:{...appearance.desiredBrand,assetId:'https://example.com/logo'}},{extra:true}])assert.equal(C.memberV2AppearanceV1Schema.safeParse({...appearance,...patch}).success,false,JSON.stringify(patch));
 assert.equal(C.themeTokensV1Schema.parse({...homepageDefaultTokens,brand:'#ABCDEF'}).brand,'#abcdef');
});
test('pilot parsing and global deployment fail closed',()=>{
 assert.deepEqual(parseMemberV2PilotChurchIds(JSON.stringify([id.toUpperCase(),id])),[id]);
 for(const value of [undefined,'','true','{}',`["${id}","bad"]`,'[null]','["00000000-0000-0000-0000-000000000000"]'])assert.deepEqual(parseMemberV2PilotChurchIds(value),[]);
 for(const value of ['TRUE','1',true,undefined])assert.equal(parseMemberV2DeploymentEnabled(value),false);assert.equal(parseMemberV2DeploymentEnabled('true'),true);
});
test('current effective authority strips unsupported delegated strings and preserves legacy custom rights',()=>{
 assert.deepEqual(effectiveHomepageCapabilities(['member-v2:publish','member-v2:configure','custom:right'],true),['custom:right']);
 assert.deepEqual(effectiveHomepageCapabilities(['admin:manage','custom:right'],true),['admin:manage','custom:right','member-v2:configure','member-v2:publish']);
 assert.deepEqual(effectiveHomepageCapabilities(['workspace:read','content:edit','publication:manage'],true),['workspace:read','content:edit','publication:manage','member-v2:configure']);
 assert.deepEqual(effectiveHomepageCapabilities(['admin:manage','member-v2:publish'],false),['admin:manage']);
});
test('contrast validates actual text and focus combinations',()=>{
 assert.equal(contrastRatio('#000000','#ffffff'),21);
 for(const bg of ['brand','brandStrong','actionSurface','navSurface'] as const)assert.throws(()=>validateHomepageContrast({...homepageDefaultTokens,[bg]:homepageDefaultTokens.textOnBrand}),{code:'invalid_theme_contrast'});
 for(const bg of ['pageSurface','panelSurface'] as const)assert.throws(()=>validateHomepageContrast({...homepageDefaultTokens,[bg]:homepageDefaultTokens.textOnSurface}),{code:'invalid_theme_contrast'});
 assert.throws(()=>validateHomepageContrast({...homepageDefaultTokens,focusRing:homepageDefaultTokens.pageSurface}),{code:'invalid_theme_contrast'});
});
test('full safe snapshot envelope detects payload, church, publication, number and hash tampering',()=>{
 const binding={revisionId:randomUUID(),number:1,hash:'a'.repeat(64)};
 const payload=C.publicHomepageSnapshotV1Schema.parse({schemaVersion:1,configuration:disabledMemberV2Configuration(),appearance:{schemaVersion:1,template:'quiet',typeface:'sansSerif',welcome:appearance.welcome,orderedModules:[]},binding:{bundleId:randomUUID(),bundleHash:'b'.repeat(64),configuration:binding,appearance:binding,brandActivation:{themeRevisionId:randomUUID(),hash:'c'.repeat(64)}}});
 const bytes=canonical({schemaVersion:1,churchId:id,publicationId:other,number:1,payload});const row={church_id:id,id:other,number:1,schema_version:1,public_payload:payload,public_canonical_bytes:bytes,public_hash:hash(bytes)};
 assert.deepEqual(verifyHomepageSnapshot(row),payload);
 for(const patch of [{church_id:randomUUID()},{id:randomUUID()},{number:2},{schema_version:2},{public_hash:'c'.repeat(64)},{public_payload:{...payload,binding:{...payload.binding,brandActivation:{...payload.binding.brandActivation,hash:'d'.repeat(64)}}}},{public_payload:{...payload,configuration:{...payload.configuration,modules:{...payload.configuration.modules,homepage:true}}}},{public_payload:{...payload,reviewerId:'private'}}])assert.throws(()=>verifyHomepageSnapshot({...row,...patch}));
 assert.equal(C.publicHomepageAppearanceV1Schema.safeParse(appearance).success,false);
 assert.doesNotThrow(()=>JSON.stringify(C.publishedHomeResponseV1Schema));
});


test('persisted malformed appearance returns revision_integrity409 rather than client validation422',()=>{
 assert.throws(()=>verifyHomepageAppearance({church_id:id,id:other,number:1,schema_version:1,author_id:'synthetic-author',payload:{...appearance,template:'unsupported'},canonical_bytes:'{}',hash:'a'.repeat(64)}),{statusCode:409,code:'revision_integrity'});
});
