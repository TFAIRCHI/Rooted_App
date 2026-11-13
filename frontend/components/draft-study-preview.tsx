"use client";

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { contentPayload, type ContentDraft } from '../lib/content';
import { MemberStudyReader } from './member-study-reader';

export function DraftStudyPreview({draft,churchName,logoUrl,churchId='preview',contentId='preview',localDate='2026-01-01',existingPayload={}}:{draft:ContentDraft;churchName:string;logoUrl?:string|null;churchId?:string;contentId?:string;localDate?:string;existingPayload?:Record<string,unknown>}) {
  const frame=useRef<HTMLIFrameElement>(null);
  const [target,setTarget]=useState<HTMLElement|null>(null);
  useEffect(()=>{
    const element=frame.current;
    function connect(){
      const document=element?.contentDocument;
      if(!document?.body)return;
      document.documentElement.lang='en';
      document.body.style.margin='0';
      if(!document.head.querySelector('[data-reader-preview-style]'))for(const stylesheet of window.document.querySelectorAll('link[rel="stylesheet"],style')){
        const copy=stylesheet.cloneNode(true) as HTMLElement;copy.setAttribute('data-reader-preview-style','');document.head.appendChild(copy);
      }
      document.documentElement.style.fontSize=window.getComputedStyle(window.document.documentElement).fontSize;
      const computed=window.getComputedStyle(element!.parentElement!);
      for(const name of Array.from(computed))if(name.startsWith('--theme-'))document.documentElement.style.setProperty(name,computed.getPropertyValue(name));
      setTarget(document.body);
    }
    connect();element?.addEventListener('load',connect);
    return()=>element?.removeEventListener('load',connect);
  },[]);
  const payload=contentPayload(draft,existingPayload);
  return <iframe ref={frame} title="Draft preview using the published reader" className="draft-reader-frame">
    {target&&createPortal(<div className="member-theme-root">
      <header className="member-navigation"><span className="brand">Rooted</span><span className="member-navigation-name">{churchName}</span></header>
      {logoUrl&&<div className="member-brand-banner"><img src={logoUrl} alt={`${churchName} logo`} /></div>}
      <div className="member-study-root"><MemberStudyReader study={{id:`draft-${contentId}`,churchId,contentId,payload,publishedAt:`${localDate}T12:00:00Z`}} slug="preview" preview draftPreview imageUrl={payload.image?`/api/v1/churches/${churchId}/content/${contentId}/images/${payload.image.assetId}/file`:undefined} /></div>
    </div>,target)}
  </iframe>;
}
