import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GuidedStudyCowriter } from './guided-study-cowriter';
import type { WorkspaceData } from '../lib/types';
import type { Session } from '../lib/api';
import type { WorkflowSummary } from '../../backend/contracts/study-workflow';

afterEach(()=>{cleanup();vi.restoreAllMocks();localStorage.clear();sessionStorage.clear();window.history.replaceState({},"","/");});
it('shows image confirmation and adjustment in the conversation without opening the menu',async()=>{
  const church={id:'church',slug:'church',name:'Grace',capabilities:['ai:use','series:manage','plans:edit','content:edit']};
  const session:Session={user:{id:'writer',displayName:'Writer'},churches:[church],csrfToken:'csrf'};
  const data:WorkspaceData={church,slots:[],members:[],series:[],plans:[],content:[],sermons:[],notifications:[],integrations:{}};
  const run={tokensUsed:0,tokensReserved:0,jobs:[],id:'run',state:'partially_completed',version:1,seriesId:null,plan:null,messages:[],mapping:[{date:'2026-11-16',slotId:'slot',contentId:'content',revisionId:'revision',planId:'plan'}],orchestration:[],reviews:[],publicationReadiness:[],managerPlan:{intent:'create_series',desiredEndState:'Review images',assumptions:[],tasks:[{id:'image',action:'generate_image',targetId:'content',dependsOn:[]},{id:'attach',action:'attach_image',targetId:'content',dependsOn:['image']}]},managerLedger:{completed:['image'],artifacts:[{taskId:'image',artifactId:'asset'}]}} as unknown as WorkflowSummary;
  const requests:{url:string;body:Record<string,unknown>}[]=[];
  vi.spyOn(globalThis,'fetch').mockImplementation(async(input,options)=>{
    const url=String(input);
    if(options?.method==='POST')requests.push({url,body:JSON.parse(String(options.body))});
    return Response.json(url.endsWith('/study-workflows/run')||options?.method==='POST'?run:{items:[],configured:true});
  });
  Object.defineProperty(HTMLElement.prototype,'scrollTo',{configurable:true,value:vi.fn()});
  render(<GuidedStudyCowriter data={data} session={session} />);
  await act(async()=>{window.dispatchEvent(new CustomEvent('rooted:plan-studies',{detail:{workflow:run}}));});
  await act(async()=>{window.dispatchEvent(new Event('rooted:plan-studies'));});
  const confirm=await screen.findByRole('button',{name:'Confirm image & attach to draft'});
  expect(confirm).toBeDisabled();
  expect(screen.getByRole('img',{name:/Proposed study illustration/})).toHaveAttribute('src',expect.stringContaining('/images/asset/file'));
  expect(requests).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('What should change?'),{target:{value:'Use one simple sunrise'}});
  fireEvent.click(screen.getByRole('button',{name:'Adjust image'}));
  await waitFor(()=>expect(requests).toHaveLength(1));
  expect(requests[0].url).toContain('/manager/adjust-image');
  expect(requests[0].body).toMatchObject({taskId:'image',assetId:'asset',prompt:'Use one simple sunrise'});
});


function assistantFixture(){
 const church={id:'church',slug:'church',name:'Grace',capabilities:['ai:use','series:manage','plans:edit','content:edit']};
 const session:Session={user:{id:'writer',displayName:'Writer'},churches:[church],csrfToken:'csrf'};
 const data={church,slots:[{id:'slot',localDate:'2036-11-23',assigneeIds:['writer']}],content:[{id:'content',slotId:'slot',head:{payload:{title:'Faithful steps'}}}],members:[],series:[],plans:[],sermons:[],notifications:[],integrations:{}} as unknown as WorkspaceData;
 return {data,session};
}
it('retains the floating assistant message and explains a failed editor save before any AI write',async()=>{
 const {data,session}=assistantFixture();const posts:string[]=[];
 vi.spyOn(globalThis,'fetch').mockImplementation(async(input,options)=>{if(options?.method==='POST')posts.push(String(input));return Response.json({items:[],configured:true});});
 render(<GuidedStudyCowriter data={data} session={session}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Open Study Co-Writer'}));
 fireEvent.change(screen.getByRole('textbox',{name:'Message the Study Co-Writer'}),{target:{value:'Make this easier to understand.'}});
 fireEvent.click(screen.getByRole('button',{name:'Close Study Co-Writer'}));fireEvent.click(screen.getByRole('button',{name:'Open Study Co-Writer'}));
 expect(screen.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue('Make this easier to understand.');
 const guard=(event:Event)=>{(event as CustomEvent).detail.promise=Promise.reject(new Error('Resolve the newer study revision before continuing.'));};
 window.addEventListener('rooted:prepare-study',guard);
 try{fireEvent.click(screen.getByRole('button',{name:'Send planning message'}));await screen.findByText('Resolve the newer study revision before continuing.');expect(posts).toEqual([]);expect(screen.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue('Make this easier to understand.');}finally{window.removeEventListener('rooted:prepare-study',guard);}
});
it('preserves an audience adaptation handoff through Strict Mode effect replay',async()=>{
 const {data,session}=assistantFixture();window.history.replaceState({},'','/?slot=slot&cowriter=1');
 sessionStorage.setItem('rooted:assistant-ui:writer:church',JSON.stringify({task:'',open:false}));sessionStorage.setItem('rooted:cowriter-draft:church:slot','Tailor this study for Young Adults.');
 vi.spyOn(globalThis,'fetch').mockImplementation(async()=>Response.json({items:[],configured:true}));
 render(<React.StrictMode><GuidedStudyCowriter data={data} session={session}/></React.StrictMode>);
 await waitFor(()=>expect(screen.getByRole('textbox',{name:'Message the Study Co-Writer'})).toHaveValue('Tailor this study for Young Adults.'));
 expect(screen.getAllByRole('dialog',{name:'Study Co-Writer'})).toHaveLength(1);
});
