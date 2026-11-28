import { z } from 'zod';
import { memberV2ConfigurationSchema, memberV2AvailabilitySchema } from './member-v2.js';
const uuid = z.uuid().toLowerCase();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const number = z.number().int().safe().nonnegative();
const hex = z.string().regex(/^#[a-fA-F0-9]{6}$/).toLowerCase();
const text = (max:number) => z.string().trim().max(max).refine(v => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v), 'Plain text required');
export const themeTokensV1Schema = z.strictObject({brand:hex,brandStrong:hex,accent:hex,pageSurface:hex,panelSurface:hex,navSurface:hex,actionSurface:hex,focusRing:hex,textOnBrand:hex,textOnSurface:hex,border:hex});
export const brandBindingV1Schema = z.strictObject({themeRevisionId:uuid.nullable(),hash:digest});
export const desiredBrandV1Schema = z.strictObject({churchName:text(200).min(1),mode:z.enum(['light','dark','system']),tokens:themeTokensV1Schema,assetId:uuid.nullable()});
export const currentBrandV1Schema = desiredBrandV1Schema.extend({themeRevisionId:uuid.nullable(),hash:digest});
const renderFields = {schemaVersion:z.literal(1),template:z.enum(['editorial','quiet']),typeface:z.enum(['editorial','sansSerif']),welcome:z.strictObject({heading:text(120).min(1),body:text(250)}),orderedModules:z.array(z.enum(['games','rankings','groups','growth','insights','journeys','coWriter','community','memberAi'])).max(9).refine(v=>new Set(v).size===v.length)};
export const publicHomepageAppearanceV1Schema = z.strictObject(renderFields);
export const memberV2AppearanceV1Schema = z.strictObject({...renderFields,desiredBrand:desiredBrandV1Schema,baseBrand:brandBindingV1Schema});
export const revisionBindingV1Schema = z.strictObject({revisionId:uuid,number:number.refine(v=>v>0),hash:digest});
export const homepageBundleV1Schema = z.strictObject({schemaVersion:z.literal(1),configuration:revisionBindingV1Schema,appearance:revisionBindingV1Schema});
export const homepageDraftInputV1Schema = z.strictObject({schemaVersion:z.literal(1),configuration:memberV2ConfigurationSchema,appearance:memberV2AppearanceV1Schema});
export const homepageExactInputV1Schema = z.strictObject({schemaVersion:z.literal(1),bundleId:uuid,bundleHash:digest});
export const homepagePublishInputV1Schema = homepageExactInputV1Schema.extend({reviewId:uuid});
export const homepageRestoreInputV1Schema = z.strictObject({schemaVersion:z.literal(1),sourcePublicationId:uuid});
export const homepageDraftV1Schema = z.strictObject({schemaVersion:z.literal(1),workspaceVersion:number,etag:z.string(),bundleId:uuid.nullable(),bundleHash:digest.nullable(),bundle:homepageBundleV1Schema.nullable(),configuration:memberV2ConfigurationSchema,appearance:memberV2AppearanceV1Schema,currentBrand:currentBrandV1Schema,publicationVersion:number,publicationEtag:z.string(),publishedBundle:homepageBundleV1Schema.nullable()});
export const homepageAccessV1Schema = z.strictObject({canConfigure:z.boolean(),canPublish:z.boolean()});
export const publicHomepageSnapshotV1Schema = z.strictObject({schemaVersion:z.literal(1),configuration:memberV2ConfigurationSchema,appearance:publicHomepageAppearanceV1Schema,binding:z.strictObject({bundleId:uuid,bundleHash:digest,configuration:revisionBindingV1Schema,appearance:revisionBindingV1Schema,brandActivation:z.strictObject({themeRevisionId:uuid,hash:digest})})});
export const homepagePublishedV1Schema = z.discriminatedUnion('published',[z.strictObject({schemaVersion:z.literal(1),published:z.literal(false),publicationVersion:z.literal(0),appearance:z.null(),availability:memberV2AvailabilitySchema}),z.strictObject({schemaVersion:z.literal(1),published:z.literal(true),publicationVersion:number.refine(v=>v>0),publishedAt:z.iso.datetime(),appearance:publicHomepageAppearanceV1Schema,availability:memberV2AvailabilitySchema})]);
export const publishedHomeResponseV1Schema = z.strictObject({schemaVersion:z.literal(1),church:z.strictObject({slug:z.string(),churchName:z.string(),timeZone:z.string()}),theme:z.strictObject({mode:z.enum(['light','dark','system']),tokens:themeTokensV1Schema,logoUrl:z.string().nullable(),revisionId:uuid.nullable()}),homepage:homepagePublishedV1Schema});
export const homepageHistoryV1Schema = z.strictObject({schemaVersion:z.literal(1),nextCursor:z.string().regex(/^[1-9][0-9]*$/).nullable(),publications:z.array(z.strictObject({publicationId:uuid,number:number.refine(v=>v>0),publishedAt:z.iso.datetime(),bundleId:uuid,bundleHash:digest}))});
export const homepageLogoV1Schema = z.strictObject({schemaVersion:z.literal(1),assetId:uuid,paletteCandidates:z.array(z.strictObject({color:hex,confidence:z.number().min(0).max(1)})),suggestedTokens:themeTokensV1Schema});
export type ThemeTokensV1 = z.infer<typeof themeTokensV1Schema>;
export type MemberV2AppearanceV1 = z.infer<typeof memberV2AppearanceV1Schema>;
export type HomepageDraftV1 = z.infer<typeof homepageDraftV1Schema>;
export type PublishedHomeResponseV1 = z.infer<typeof publishedHomeResponseV1Schema>;
export type PublicHomepageSnapshotV1 = z.infer<typeof publicHomepageSnapshotV1Schema>;
export type HomepageHistoryV1 = z.infer<typeof homepageHistoryV1Schema>;
export type HomepageLogoV1 = z.infer<typeof homepageLogoV1Schema>;

export const homepagePreviewV1Schema = z.strictObject({schemaVersion:z.literal(1),preview:z.literal(true),appearance:publicHomepageAppearanceV1Schema,church:z.strictObject({slug:z.string(),churchName:z.string(),timeZone:z.string()}),theme:z.strictObject({mode:z.enum(['light','dark','system']),tokens:themeTokensV1Schema,revisionId:uuid.nullable(),logoUrl:z.string().nullable()}),availability:memberV2AvailabilitySchema});
export type HomepagePreviewV1 = z.infer<typeof homepagePreviewV1Schema>;


