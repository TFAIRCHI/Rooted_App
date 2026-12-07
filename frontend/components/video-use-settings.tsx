"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { Notice } from "./ui";

type Decision = {
  use: "direct_analysis" | "publication";
  status: "authorized" | "revoked" | "review_required" | "not_reviewed";
  revision: number;
  reviewedAt: string | null;
};
type Policy = { policyVersion: string; approvalScope: "platform" | "church"; decisions: Decision[] };

const reviewCopy = {
  direct_analysis: {
    title: "YouTube link analysis",
    description: "Eligible video links can be sent to Google Cloud for teaching analysis. Direct YouTube input is a Preview capability.",
    commercial: "I have reviewed the provider and YouTube terms and confirmed that our intended use is permitted and the church has the required processing rights.",
    privacy: "I have reviewed the data sent to Google Cloud, handling and retention, and safeguards for people in the recording, including minors.",
  },
  publication: {
    title: "YouTube video in published studies",
    description: "Members can access reviewed teaching excerpts within a study through official YouTube playback.",
    commercial: "I have reviewed YouTube’s platform terms and confirmed that the church’s use, attribution and subscription access comply.",
    privacy: "I have reviewed video use for our study audiences, including minors, and confirmed the applicable notices, permissions and safeguards.",
  },
} as const;

function VideoUseDecisionForm({ decision, onSave, busy }: {
  decision: Decision;
  onSave: (decision: Decision, authorization: "authorized" | "revoked") => Promise<void>;
  busy: boolean;
}) {
  const [commercial, setCommercial] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const allowed = decision.status === "authorized";
  const copy = reviewCopy[decision.use];
  const status = { authorized: "Authorized", revoked: "Revoked", review_required: "Review again", not_reviewed: "Awaiting review" }[decision.status];

  function authorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (commercial && privacy) void onSave(decision, "authorized");
  }

  return <div className="settings-request">
    <div className="settings-row"><strong>{copy.title}</strong><span className="settings-tag">{status}</span></div>
    <p>{copy.description}</p>
    {decision.reviewedAt && <p className="fine">Decision recorded <time dateTime={decision.reviewedAt}>{new Date(decision.reviewedAt).toLocaleDateString()}</time>.</p>}
    {allowed ? revoking ? <div>
      <p className="settings-info">{decision.use === "publication" ? "Revocation stops publication of new video studies and hides playback in published studies." : "Revocation stops new link analysis and reuse of its results in new AI drafts."}</p>
      <div className="actions"><button type="button" onClick={() => void onSave(decision, "revoked")} disabled={busy}>Confirm revocation</button><button type="button" onClick={() => setRevoking(false)} disabled={busy}>Cancel</button></div>
    </div> : <button type="button" onClick={() => setRevoking(true)} disabled={busy}>Revoke authorization</button> :
      <details><summary>Review and authorize</summary><form onSubmit={authorize}>
        {decision.use === "direct_analysis" && <p className="fine"><a href="https://cloud.google.com/terms/service-terms" target="_blank" rel="noreferrer">Google Cloud service terms</a></p>}
        <p className="fine"><a href="https://developers.google.com/youtube/terms/developer-policies" target="_blank" rel="noreferrer">YouTube developer policies</a></p>
        <label className="check"><input type="checkbox" checked={commercial} onChange={event => setCommercial(event.target.checked)} required />{copy.commercial}</label>
        <label className="check"><input type="checkbox" checked={privacy} onChange={event => setPrivacy(event.target.checked)} required />{copy.privacy}</label>
        <button type="submit" disabled={busy || !commercial || !privacy}>{decision.use === "direct_analysis" ? "Authorize link analysis" : "Authorize video publication"}</button>
      </form></details>}
  </div>;
}

export function VideoUseSettings({ churchId, csrf, canManage }: { churchId: string; csrf: string; canManage: boolean }) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `/churches/${churchId}/study-video-policy`;
  useEffect(() => {
    let cancelled = false;
    void api<Policy>(path).then(result => {
      if (!cancelled) setPolicy(result.data);
    }).catch(failure => {
      if (!cancelled && canManage) setError(failure instanceof Error ? failure.message : "Video use settings could not be loaded.");
    });
    return () => { cancelled = true; };
  }, [canManage, path]);

  async function save(decision: Decision, next: "authorized" | "revoked") {
    if (!policy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const confirmation = next === "authorized" ? { commercialConfirmed: true, privacyConfirmed: true } : { confirmed: true };
      const result = await api<Policy>(path, { method: "POST", csrf, body: { use: decision.use, decision: next, revision: decision.revision, policyVersion: policy.policyVersion, ...confirmation } });
      setPolicy(result.data);
      setNotice(next === "authorized" ? "Church authorization recorded." : "Church authorization revoked.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The decision could not be saved.");
      if (failure instanceof ApiError && failure.status === 409) {
        try { setPolicy((await api<Policy>(path)).data); } catch { /* Keep the decision error visible. */ }
      }
    } finally {
      setBusy(false);
    }
  }

  if (policy?.approvalScope === "platform") return <section id="study-video-policy" className="settings-panel settings-section" aria-label="YouTube study permissions">
    <h2>YouTube study permissions</h2>
    <p>Rooted Together has approved eligible YouTube analysis and publication for all churches. Confirm permission for each recording before submitting it for analysis.</p>
  </section>;

  if (!canManage) return null;

  return <section id="study-video-policy" className="settings-panel settings-section" aria-label="YouTube study permissions">
    <h2>YouTube study permissions</h2>
    <p className="muted">Record the church’s commercial and privacy review for link analysis and publication. Each permission takes effect when its service is available.</p>
    {error && <Notice error>{error}</Notice>}
    {notice && <Notice>{notice}</Notice>}
    {!policy && !error && <p role="status">Loading YouTube permissions…</p>}
    {policy?.decisions.map(decision => <VideoUseDecisionForm key={`${decision.use}:${decision.revision}`} decision={decision} onSave={save} busy={busy} />)}
  </section>;
}
