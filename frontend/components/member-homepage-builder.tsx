"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type Session } from "../lib/api";
import type { WorkspaceData } from "../lib/types";
import type { HomepageDraftV1, HomepageHistoryV1, HomepageLogoV1 } from "../lib/generated/contracts";
import { useHomepageAccess } from "../lib/use-homepage-access";
import { MemberHomeV2, MemberChurchFooter, memberHomeThemeStyle, type MemberHomePreview } from "./member-home-v2";
import { MemberChurchHeader } from "./member-church-header";
import type { ComponentProps } from "react";
import s from "./member-homepage-builder.module.css";

const tabs = ["Identity", "Colors", "Layout", "Welcome", "Sections", "Preview", "History"] as const;
type Tab = typeof tabs[number];
type Appearance = HomepageDraftV1["appearance"];
type Configuration = HomepageDraftV1["configuration"];
type Review = { reviewId: string; bundleId: string; bundleHash: string };
type Preview = MemberHomePreview & { availability: { configurationVersion: number; modules: Configuration["modules"]; games: Configuration["games"] } };
type Study = ComponentProps<typeof MemberHomeV2>["studies"][number];
const sectionNames: Record<Appearance["orderedModules"][number], string> = { games: "Bible games", rankings: "Rankings", groups: "Groups", growth: "My growth", insights: "Insights", journeys: "Journeys", coWriter: "Study Co-Writer", community: "Community", memberAi: "Study helper" };
const tokenNames: Record<keyof Appearance["desiredBrand"]["tokens"], string> = { brand: "Primary color", brandStrong: "Strong primary", accent: "Accent", pageSurface: "Page background", panelSurface: "Card background", navSurface: "Navigation background", actionSurface: "Action background", focusRing: "Focus outline", textOnBrand: "Text on actions", textOnSurface: "Body text", border: "Borders" };

function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const values = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
  };
  const values = [light(a), light(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
}

function failureMessage(failure: unknown) {
  if (failure instanceof ApiError && failure.code === "stale_brand") return "Church details changed after this draft was saved. Start a new draft, then save and review it. Your proposed changes will be kept.";

  if (failure instanceof ApiError) {
    if (failure.status === 412) return "This draft changed in another window. Reload the saved draft before continuing. Your unsaved changes remain here.";
    if (failure.status === 403) return "Your current access does not allow this action. Check access again or contact a church administrator.";
    const notes = failure.details ? Object.values(failure.details).flatMap(value => typeof value === "string" ? [value] : Array.isArray(value) ? value.filter((note): note is string => typeof note === "string") : []).slice(0, 6) : [];
    return [failure.message, ...notes].join(" ") + (failure.code ? ` (${failure.code.replaceAll("_", " ")})` : "");
  }
  return failure instanceof Error ? failure.message : "The request could not be completed. Try again.";
}

export function MemberHomepageBuilder({ data, session, refresh }: { data: WorkspaceData; session: Session; refresh?: () => Promise<void> }) {
  // A church switch remounts all draft, preview and review state together.
  return <Builder key={data.church.id} data={data} session={session} refresh={refresh} />;
}

function Builder({ data, session, refresh }: { data: WorkspaceData; session: Session; refresh?: () => Promise<void> }) {
  const churchId = data.church.id;
  const base = `/churches/${encodeURIComponent(churchId)}/member-v2/homepage`;
  const permission = useHomepageAccess(churchId);
  const [saved, setSaved] = useState<HomepageDraftV1 | null>(null);
  const [appearance, setAppearance] = useState<Appearance | null>(null);
  const [configuration, setConfiguration] = useState<Configuration | null>(null);
  const [tab, setTab] = useState<Tab>("Identity");
  const [identityPart, setIdentityPart] = useState<"Name" | "Logo">("Name");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refreshNeeded, setRefreshNeeded] = useState(false);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [studies, setStudies] = useState<readonly Study[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [width, setWidth] = useState(390);
  const [history, setHistory] = useState<HomepageHistoryV1 | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [changingLogo, setChangingLogo] = useState(false);
  const [colorGroup, setColorGroup] = useState("Actions");

  function acceptDraft(draft: HomepageDraftV1) {
    setSaved(draft); setAppearance(draft.appearance); setConfiguration(draft.configuration); setRefreshNeeded(false);
    setDirty(false); setPreview(null); setReview(null); setReviewConfirmed(false);
  }
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await api<HomepageDraftV1>(base); acceptDraft(result.data); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setLoading(false); }
  }, [base]);
  useEffect(() => { if (permission.access?.canConfigure && !saved) void load(); }, [permission.access?.canConfigure, load, saved]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function edit(next: Appearance) { setAppearance(next); setDirty(true); setPreview(null); setReview(null); setReviewConfirmed(false); setMessage(""); }
  async function action(work: () => Promise<void>) {
    setBusy(true); setError(""); setMessage("");
    try { await work(); } catch (failure) { setError(failureMessage(failure)); if (failure instanceof ApiError && failure.code === "stale_brand") setRefreshNeeded(true); } finally { setBusy(false); }
  }
  const tokens = appearance?.desiredBrand.tokens;
  const contrasts = tokens ? [
    ["Action text", tokens.textOnBrand, tokens.actionSurface, 4.5], ["Primary text", tokens.textOnBrand, tokens.brand, 4.5],
    ["Strong primary text", tokens.textOnBrand, tokens.brandStrong, 4.5], ["Navigation text", tokens.textOnBrand, tokens.navSurface, 4.5],
    ["Body text", tokens.textOnSurface, tokens.pageSurface, 4.5], ["Card text", tokens.textOnSurface, tokens.panelSurface, 4.5],
    ["Page focus outline", tokens.focusRing, tokens.pageSurface, 3], ["Card focus outline", tokens.focusRing, tokens.panelSurface, 3],
  ] as const : [];
  const invalidContrast = contrasts.some(([, text, surface, minimum]) => contrast(text, surface) < minimum);
  const canPublish = permission.access?.canPublish === true;
  const brandStale = refreshNeeded || !!(saved && appearance && (appearance.baseBrand.hash !== saved.currentBrand.hash || appearance.baseBrand.themeRevisionId !== saved.currentBrand.themeRevisionId));
  const exact = saved?.bundleId && saved.bundleHash ? { schemaVersion: 1 as const, bundleId: saved.bundleId, bundleHash: saved.bundleHash } : null;
  const savedReady = !!exact && !dirty && !busy;
  async function save() {
    if (!saved || !appearance || !configuration) return;
    await action(async () => {
      if (invalidContrast) throw new Error("Adjust the flagged colors before saving: text needs 4.5:1 contrast and focus outlines need 3:1.");
      const result = await api<HomepageDraftV1>(`${base}/draft`, { method: "PUT", csrf: session.csrfToken, etag: saved.etag, body: { schemaVersion: 1, configuration, appearance } });
      acceptDraft(result.data); setMessage("Draft saved. Preview this version before requesting approval or publishing.");
    });
  }
  async function showPreview() {
    if (!saved || !exact || dirty) return;
    await action(async () => {
      setPreview(null); setReview(null); setReviewConfirmed(false);
      const [render, published] = await Promise.all([
        api<Preview>(`${base}/preview`, { method: "POST", csrf: session.csrfToken, etag: saved.etag, body: exact }),
        api<{ items: Study[] }>(`/public/churches/${encodeURIComponent(data.church.slug)}/studies`),
      ]);
      setPreview(render.data); setStudies(published.data.items); setMessage("Saved draft preview loaded. Review the page at each width before confirming.");
    });
  }
  async function upload() {
    if (!file || !appearance) return;
    await action(async () => {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5_000_000) throw new Error("Choose a PNG, JPEG, or WebP logo no larger than 5 MB.");
      const body = new FormData(); body.append("logo", file);
      const response = await fetch(`/api/v1${base}/assets/logo`, { method: "POST", credentials: "same-origin", headers: { Accept: "application/json", "X-CSRF-Token": session.csrfToken, "Idempotency-Key": crypto.randomUUID() }, body });
      const result = await response.json();
      if (!response.ok) throw new ApiError(response.status, result?.message ?? "The logo could not be processed.", result?.details, result?.code);
      const logo = result as HomepageLogoV1;
      edit({ ...appearance, desiredBrand: { ...appearance.desiredBrand, assetId: logo.assetId } });
      setFile(null); setChangingLogo(false); setMessage("Logo ready. Save draft to keep it.");
    });
  }
  async function loadHistory(before?: string) {
    await action(async () => {
      const result = await api<HomepageHistoryV1>(`${base}/history?limit=20${before ? `&before=${encodeURIComponent(before)}` : ""}`);
      setHistory(previous => before && previous ? { ...result.data, publications: [...previous.publications, ...result.data.publications] } : result.data);
    });
  }
  async function refreshBrandBase() {
    await action(async () => {
      const result = await api<HomepageDraftV1>(base);
      if (!appearance || !saved) return;
      if (result.data.workspaceVersion !== saved.workspaceVersion) throw new Error("Another editor saved a newer draft. Reload it before changing the draft base.");
      setSaved({ ...saved, currentBrand: result.data.currentBrand, publicationEtag: result.data.publicationEtag, publicationVersion: result.data.publicationVersion });
      edit({ ...appearance, baseBrand: { themeRevisionId: result.data.currentBrand.themeRevisionId, hash: result.data.currentBrand.hash } });
      setRefreshNeeded(false); setMessage("Draft started. Save your changes.");
    });
  }
  if (permission.loading) return <p role="status">Checking homepage access…</p>;
  if (permission.error) return <div className={s.builder}><p role="alert">{permission.error}</p><button onClick={permission.reload}>Check access again</button></div>;
  if (!permission.access?.canConfigure) return <p>This homepage builder is not available for your current workspace access.</p>;
  if (!saved || !appearance || !configuration) return <div className={s.builder}>{error && <p role="alert">{error}</p>}<p role="status">{loading ? "Loading saved homepage…" : "The homepage could not be loaded."}</p><button disabled={loading} onClick={() => void load()}>Reload homepage</button></div>;

  const changeToken = (key: keyof typeof appearance.desiredBrand.tokens, value: string) => {
    const strong = "#" + [1, 3, 5].map(start => Math.round(parseInt(value.slice(start, start + 2), 16) * .76).toString(16).padStart(2, "0")).join("");
    const nextTokens = key === "brand" ? { ...appearance.desiredBrand.tokens, brand: value, brandStrong: strong, actionSurface: value, textOnBrand: "#ffffff" } : { ...appearance.desiredBrand.tokens, [key]: value };
    edit({ ...appearance, desiredBrand: { ...appearance.desiredBrand, tokens: nextTokens } });
  };
  function suggestReadableColors() {
    if (!appearance) return;
    const current = appearance.desiredBrand.tokens;
    const foreground = contrast("#ffffff", current.brand) >= contrast("#000000", current.brand) ? "#ffffff" : "#000000";
    const candidates = [current.textOnSurface, "#000000", "#ffffff", "#767676"];
    const onSurfaces = (color: string) => Math.min(contrast(color, current.pageSurface), contrast(color, current.panelSurface));
    const body = [...candidates].sort((a, b) => onSurfaces(b) - onSurfaces(a))[0];
    const focus = [current.focusRing, current.textOnSurface, ...candidates].find(color => onSurfaces(color) >= 3) ?? current.focusRing;
    edit({ ...appearance, desiredBrand: { ...appearance.desiredBrand, tokens: { ...current,
      brandStrong: current.brand, actionSurface: current.brand, textOnBrand: foreground,
      navSurface: contrast(foreground, current.navSurface) >= 4.5 ? current.navSurface : current.brand,
      textOnSurface: onSurfaces(current.textOnSurface) >= 4.5 ? current.textOnSurface : body, focusRing: focus,
    } } });
    setMessage("Suggested colors are in your draft. Review them in Preview before publishing.");
  }
  const colorKeys: (keyof typeof appearance.desiredBrand.tokens)[] = colorGroup === "Actions" ? ["brandStrong", "actionSurface", "textOnBrand"] : colorGroup === "Surfaces" ? ["pageSurface", "panelSurface", "navSurface", "textOnSurface"] : ["focusRing", "border"];
  const logoControls = <><label>Church logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} /></label><p className={s.muted}>PNG, JPG or WebP. Up to 5 MB.</p><div className={s.actions}><button disabled={busy || !file} onClick={() => void upload()}>Process logo</button>{appearance.desiredBrand.assetId && <button disabled={busy} onClick={() => { edit({ ...appearance, desiredBrand: { ...appearance.desiredBrand, assetId: null } }); setFile(null); setChangingLogo(false); }}>Use name without logo</button>}</div></>;
  return <div className={s.builder} aria-busy={busy || loading}>
    <header className={s.heading}><div><p className={s.eyebrow}>Church homepage</p><h1>Church homepage</h1></div><div className={s.status}><span>{dirty ? "Unsaved changes" : saved.workspaceVersion ? "Draft saved" : "Draft not saved"}</span><span>{saved.publicationVersion ? `Published version ${saved.publicationVersion}` : "Not published"}</span></div></header>
    {error && <div className={s.error} role="alert"><p>{error}</p><button disabled={busy || loading} onClick={() => { if (!dirty || window.confirm("Discard unsaved changes and reload the server draft?")) void load(); }}>Reload saved draft</button><button disabled={busy} onClick={permission.reload}>Check access again</button></div>}
    {message && <p className={s.notice} role="status">{message}</p>}
    {brandStale && <div className={s.notice} role="status"><p>To make further changes, start a new draft. Your proposed changes will be kept.</p><button disabled={busy} onClick={() => void refreshBrandBase()}>Start new draft</button></div>}
    <nav className={s.tabs} aria-label="Homepage tasks">{tabs.map(name => <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => { setTab(name); if (name === "History") void loadHistory(); }} disabled={busy}>{name}</button>)}</nav>
    <section className={s.panel} aria-label={`${tab} settings`}>
      {tab === "Identity" && <><div className={s.identityTabs} role="group" aria-label="Identity details">{(["Name", "Logo"] as const).map(part => <button key={part} aria-pressed={identityPart === part} disabled={busy} onClick={() => { setIdentityPart(part); setFile(null); setChangingLogo(false); }}>{part}</button>)}</div>{identityPart === "Name" ? <><h2>Your church, clearly named.</h2><label>Church name<input maxLength={200} value={appearance.desiredBrand.churchName} onChange={event => edit({ ...appearance, desiredBrand: { ...appearance.desiredBrand, churchName: event.target.value } })} /></label></> : <><h2>Church logo</h2>{appearance.desiredBrand.assetId ? <><div className={s.logo}><img src={`/api/v1${base}/assets/${appearance.desiredBrand.assetId}/lockup`} alt="Draft church logo" /></div><details open={changingLogo} onToggle={event => setChangingLogo(event.currentTarget.open)}><summary>Change logo</summary>{logoControls}</details></> : logoControls}</>}</>}
      {tab === "Colors" && <><p className={s.eyebrow}>A thoughtful palette</p><h2>Church colors</h2><button disabled={busy} onClick={suggestReadableColors}>Suggest readable colors</button><div className={s.colors}>{(["brand", "accent"] as const).map(key => <label key={key}>{tokenNames[key]}<input type="color" aria-label={tokenNames[key]} value={appearance.desiredBrand.tokens[key]} onChange={event => changeToken(key, event.target.value)} /><span>{appearance.desiredBrand.tokens[key]}</span></label>)}</div><details><summary>More colors</summary><label>Color group<select value={colorGroup} onChange={event => setColorGroup(event.target.value)}><option>Actions</option><option>Surfaces</option><option>Details</option></select></label><div className={s.colors}>{colorKeys.map(key => <label key={key}>{tokenNames[key]}<input type="color" aria-label={tokenNames[key]} value={appearance.desiredBrand.tokens[key]} onChange={event => changeToken(key, event.target.value)} /><span>{appearance.desiredBrand.tokens[key]}</span></label>)}</div></details><details><summary>Color accessibility</summary>{contrasts.map(([name, text, surface, minimum]) => <p key={name}>{name}: {contrast(text, surface).toFixed(2)}:1 {contrast(text, surface) < minimum ? `— adjust to reach ${minimum}:1` : "— passes"}</p>)}</details></>}
      {tab === "Layout" && <><p className={s.eyebrow}>Make space for the message</p><h2>A considered layout.</h2><label>Homepage template<select value={appearance.template} onChange={event => edit({ ...appearance, template: event.target.value as Appearance["template"] })}><option value="editorial">Editorial</option><option value="quiet">Quiet</option></select></label><label>Heading typeface<select value={appearance.typeface} onChange={event => edit({ ...appearance, typeface: event.target.value as Appearance["typeface"] })}><option value="editorial">Editorial serif</option><option value="sansSerif">Sans serif</option></select></label><p className={s.muted}>Use Preview to see both choices with your current published studies.</p></>}
      {tab === "Welcome" && <><p className={s.eyebrow}>An open door</p><h2>A few words of welcome.</h2><label>Welcome heading<input maxLength={120} value={appearance.welcome.heading} onChange={event => edit({ ...appearance, welcome: { ...appearance.welcome, heading: event.target.value } })} /></label><label>Welcome message<textarea maxLength={250} rows={3} value={appearance.welcome.body} onChange={event => edit({ ...appearance, welcome: { ...appearance.welcome, body: event.target.value } })} /></label><p className={s.muted}>{appearance.welcome.body.length}/250 characters</p></>}
      {tab === "Sections" && <><p className={s.eyebrow}>A focused homepage</p><h2>Only what is ready.</h2><label className={s.check}><input type="checkbox" checked={configuration.modules.homepage} onChange={event => { setConfiguration({ ...configuration, modules: { ...configuration.modules, homepage: event.target.checked } }); edit(appearance); }} />Enable the published homepage</label><label className={s.check}><input type="checkbox" checked={configuration.modules.studyReader} onChange={event => { setConfiguration({ ...configuration, modules: { ...configuration.modules, studyReader: event.target.checked } }); edit(appearance); }} />Enable enhanced study reading and listening</label><p className={s.muted}>Church identity and the latest published study stay first. Other sections become available as they are released.</p><details><summary>Sections coming later</summary><ul className={s.sections}>{(Object.keys(sectionNames) as Appearance["orderedModules"]).map(key => <li key={key}><span>{sectionNames[key]}</span><span className={s.muted}>Not released</span></li>)}</ul></details><details><summary>Section order</summary><p>Saved section order is retained. These sections are unavailable in this release, so they do not appear or open member destinations.</p>{appearance.orderedModules.map((key, index) => <div key={key} className={s.order}><span>{sectionNames[key]}</span><button aria-label={`Move ${sectionNames[key]} earlier`} disabled={index === 0 || busy} onClick={() => { const order = [...appearance.orderedModules]; [order[index - 1], order[index]] = [order[index], order[index - 1]]; edit({ ...appearance, orderedModules: order }); }}>Move earlier</button></div>)}</details></>}
      {tab === "Preview" && <><p className={s.eyebrow}>Review before publishing</p><h2>See the saved page.</h2><p className={s.muted}>{dirty ? "Save your changes to create the version you will review." : "Preview uses your saved draft and current published studies."}</p><div className={s.actions}><button disabled={!savedReady} onClick={() => void showPreview()}>Load saved preview</button><label>Preview width<select value={width} onChange={event => setWidth(Number(event.target.value))}><option value={390}>Mobile · 390 px</option><option value={768}>Tablet · 768 px</option><option value={1440}>Desktop · 1440 px</option></select></label></div>{preview && <>{preview.availability.modules.studyReader && <p className={s.muted}>This saved version enables Scripture references, sharing, and reading and audio resume on published studies.</p>}<div className={s.previewScroll}><div className={s.preview} style={{ width, ...memberHomeThemeStyle(preview.theme) }}><MemberChurchHeader preview churchName={preview.church.churchName} slug={preview.church.slug} logoUrl={preview.theme.logoUrl} theme={preview.theme} typeface={preview.appearance.typeface} /><MemberHomeV2 home={preview} studies={studies} preview /><MemberChurchFooter churchName={preview.church.churchName} typeface={preview.appearance.typeface} /></div></div>{canPublish ? <div className={s.review}><label className={s.check}><input type="checkbox" checked={reviewConfirmed} onChange={event => setReviewConfirmed(event.target.checked)} disabled={busy || !!review} />I reviewed this saved homepage, its identity, colors, and published study links.</label><div className={s.actions}><button disabled={!savedReady || !reviewConfirmed || !!review} onClick={() => void action(async () => { const result = await api<Review>(`${base}/reviews`, { method: "POST", csrf: session.csrfToken, etag: saved.etag, body: exact }); setReview(result.data); setMessage("Review recorded for this saved version. It is ready for a separate publish action."); })}>Confirm review of saved version</button><button className={s.primary} disabled={!savedReady || !review || !reviewConfirmed} onClick={() => void action(async () => { await api(`${base}/publish`, { method: "POST", csrf: session.csrfToken, etag: saved.publicationEtag, body: { ...exact, reviewId: review?.reviewId } }); await load(); setMessage("Homepage published. Members now see this version when homepage availability is enabled."); if (refresh) await refresh(); })}>Publish reviewed homepage</button></div></div> : <button disabled={!savedReady} onClick={() => void action(async () => { await api(`${base}/review-requests`, { method: "POST", csrf: session.csrfToken, etag: saved.etag, body: exact }); setMessage("Approval request recorded for this saved version. A church administrator must review and publish it."); })}>Request administrator approval</button>}</>}</>}
      {tab === "History" && <><p className={s.eyebrow}>Published versions</p><h2>A clear record of changes.</h2><button disabled={busy} onClick={() => void loadHistory()}>Refresh history</button>{history && (history.publications.length ? <ol className={s.history}>{history.publications.map(item => <li key={item.publicationId}><div><strong>Version {item.number}</strong><p>{new Date(item.publishedAt).toLocaleString()}</p></div>{canPublish && <button disabled={busy || dirty} onClick={() => void action(async () => { const result = await api<HomepageDraftV1>(`${base}/restore`, { method: "POST", csrf: session.csrfToken, etag: saved.etag, body: { schemaVersion: 1, sourcePublicationId: item.publicationId } }); acceptDraft(result.data); setTab("Preview"); setMessage("Version restored into a new draft. Review and publish it before it becomes live."); })}>Restore as new draft</button>}</li>)}</ol> : <p>No homepage versions have been published.</p>)}{history?.nextCursor && <button disabled={busy} onClick={() => void loadHistory(history.nextCursor ?? undefined)}>Load earlier versions</button>}<p className={s.muted}>Restoring creates a draft and requires a fresh review and publication.</p></>}
    </section>
    <footer className={s.savebar}><span>{dirty ? "You have unsaved changes." : `Saved draft · version ${saved.workspaceVersion}`}</span><button className={s.primary} disabled={busy || loading || !dirty || invalidContrast || !appearance.desiredBrand.churchName.trim() || !appearance.welcome.heading.trim()} onClick={() => void save()}>{busy ? "Working…" : "Save draft"}</button></footer>
    {invalidContrast && <p className={s.error}>Some text colors need more contrast. Open Colors → Color accessibility to adjust them.</p>}
    <details className={s.help}><summary>Help with drafting and publishing</summary><p>Saving keeps a private draft. Preview the saved version, confirm its review, then publish. Editing invalidates the current review. Contributors can save and request administrator approval.</p><p>If church identity changed elsewhere, refresh the draft base, then save and review your proposed identity again.</p><button disabled={busy} onClick={() => void refreshBrandBase()}>Refresh current church brand base</button></details>
  </div>;
}
