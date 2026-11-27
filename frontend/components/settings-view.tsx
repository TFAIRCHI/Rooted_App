"use client";

import { useRouter } from "next/navigation";
import type { Session } from "../lib/api";
import type { WorkspaceData } from "../lib/types";
import { SettingsMembers } from "./settings-members";
import { SettingsChurch } from "./settings-church";
import { SettingsReading } from "./settings-reading";
import { SettingsIntegrations } from "./settings-integrations";

export function SettingsView({ section, data, session, refresh }: { section: string; data: WorkspaceData; session: Session; refresh: () => Promise<void> }) {
  const router = useRouter();
  const capabilities = session.churches.find(church => church.id === data.church.id)?.capabilities ?? [];
  const canManageSettings = capabilities.includes("settings:manage");
  const sections = [
    { value: "church", label: "Church", visible: canManageSettings || capabilities.includes("theme:manage") },
    { value: "members", label: "People", visible: capabilities.includes("memberships:manage") },
    { value: "reading", label: "Reading", visible: canManageSettings },
    { value: "integrations", label: "Connected tools", visible: canManageSettings },
  ].filter(item => item.visible);
  const currentSection = sections.some(item => item.value === section) ? section : "";

  return <>
    {sections.length > 0 && <form className="actions" key={`${data.church.id}:${section}`} onSubmit={event => {
      event.preventDefault();
      const destination = new FormData(event.currentTarget).get("section");
      if (typeof destination === "string" && sections.some(item => item.value === destination)) {
        router.push(`/settings/${destination}?church=${encodeURIComponent(data.church.id)}`);
      }
    }}>
      <label>Settings section<select name="section" defaultValue={currentSection} required>
        {!currentSection && <option value="" disabled>Choose a section</option>}
        {sections.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select></label>
      <button type="submit">Open section</button>
    </form>}
    {section === "members" ? <SettingsMembers key={data.church.id} data={data} session={session} refresh={refresh} />
      : section === "church" ? <SettingsChurch key={data.church.id} data={data} session={session} refresh={refresh} />
      : section === "reading" ? <SettingsReading key={data.church.id} data={data} session={session} refresh={refresh} />
      : <SettingsIntegrations key={data.church.id} data={data} session={session} />}
  </>;
}
