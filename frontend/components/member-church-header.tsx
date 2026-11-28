import type { ReactNode } from "react";
import type { PublishedHomeResponseV1 } from "../lib/generated/contracts";
import { ChurchLogo } from "./church-brand";
import { memberHomeThemeStyle } from "./member-home-v2";
import s from "./member-home-v2.module.css";

export type MemberChurchHeaderProps = {
  churchName: string;
  slug: string;
  logoUrl: string | null;
  typeface?: "editorial" | "sansSerif";
  theme?: PublishedHomeResponseV1["theme"];
  preview?: boolean;
  children?: ReactNode;
};

export function MemberChurchHeader({ churchName, slug, logoUrl, typeface = "editorial", theme, children, preview = false }: MemberChurchHeaderProps) {
  const href = `/c/${encodeURIComponent(slug)}`;
  const wordmark = <><ChurchLogo src={logoUrl} className={s.logo}/><span>{churchName}<small>Scripture for the everyday</small></span></>;
  return <div className={`${s.shell} ${typeface === "sansSerif" ? s.sans : ""}`} style={theme && memberHomeThemeStyle(theme)}><header className={s.churchHeader}>{preview ? <div className={s.wordmark}>{wordmark}</div> : <a className={s.wordmark} href={href}>{wordmark}</a>}<nav className={s.churchNav} aria-label={preview ? "Church navigation preview" : "Church navigation"}>{preview ? <><span>Home · Preview</span><span>Studies · Preview</span></> : <><a href={href}>Home</a><a href={`${href}?all=1#previous-studies`}>Studies</a>{children}</>}</nav></header></div>;
}
