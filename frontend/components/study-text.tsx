import {Fragment,type ReactNode} from 'react';
function safeLink(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}}
/** Render the editor's small Markdown vocabulary as React nodes, never executable HTML. */
export function StudyText({text}:{text:string}){
 function inline(value:string):ReactNode[]{
  const pattern=/(!?\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  return value.split(pattern).map((part,index)=>{
   const link=/^(!?)\[([^\]]+)\]\((.+)\)$/.exec(part);
   if(link){const href=safeLink(link[3]);if(href)return link[1]?<img key={index} src={href} alt={link[2]} loading="lazy" referrerPolicy="no-referrer" style={{maxWidth:'100%',height:'auto'}}/>:<a key={index} href={href} target="_blank" rel="noopener noreferrer">{link[2]}</a>;}
   if(part.startsWith('**')&&part.endsWith('**'))return <strong key={index}>{part.slice(2,-2)}</strong>;
   if(part.startsWith('*')&&part.endsWith('*'))return <em key={index}>{part.slice(1,-1)}</em>;
   return <Fragment key={index}>{part}</Fragment>;
  });
 }
 return <>{text.split(/\n\s*\n/).filter(Boolean).map((paragraph,index)=>{
  if(/^#{1,3} /.test(paragraph))return <h3 key={index}>{inline(paragraph.replace(/^#{1,3} /,''))}</h3>;
  const lines=paragraph.split('\n');if(lines.every(line=>/^- /.test(line)))return <ul key={index}>{lines.map((line,lineIndex)=><li key={lineIndex}>{inline(line.slice(2))}</li>)}</ul>;
  return <p key={index} className="preserve-lines">{inline(paragraph)}</p>;
 })}</>;
}
