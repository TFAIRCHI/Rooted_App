import React,{useState} from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect} from 'vitest';
import {ModularStudyBuilder} from './modular-study-builder';
import {requestsStudyEdit,requestsStudyVisual} from '../lib/cowriter-intent';
import type {ContentDraft} from '../lib/content';
afterEach(cleanup);
const initial:ContentDraft={title:'A study',body:'Original teaching',reflection:'Consider this',discussionQuestion:'What do you notice?',application:'Take a step',outboundPreview:'Preview',referencesText:'John 6:68'};
function Builder(){const [draft,setDraft]=useState(initial);return <><ModularStudyBuilder draft={draft} disabled={false} onChange={setDraft}/><output data-testid="draft">{JSON.stringify(draft)}</output></>;}
it('duplicates and reorders blocks with keyboard-operable buttons while retaining legacy text',()=>{
 render(<Builder/>);fireEvent.click(screen.getByRole('button',{name:/Introduction.*Original teaching/}));fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));
 let draft=JSON.parse(screen.getByTestId('draft').textContent!);expect(draft.blocks).toHaveLength(6);expect(new Set(draft.blocks.map((item:{id:string})=>item.id)).size).toBe(6);
 fireEvent.click(screen.getByRole('button',{name:'Move up'}));draft=JSON.parse(screen.getByTestId('draft').textContent!);expect(draft.blocks[1].text).toBe('Original teaching');expect(draft.body).toBe('Original teaching\n\nOriginal teaching');
});
it('recognizes conversational edit requests while leaving explanatory questions conversational',()=>{
 for(const request of ['Give me another question about this verse.','Make this more applicable to young adults.','Make this part easier to understand.','Help me improve the flow.'])expect(requestsStudyEdit(request)).toBe(true);
 expect(requestsStudyEdit('How can I improve the flow?')).toBe(false);
 expect(requestsStudyVisual('Add something visual.')).toBe(true);
 expect(requestsStudyVisual('Create an illustration for this passage.')).toBe(true);
 expect(requestsStudyVisual('Do not add an image.')).toBe(false);
 expect(requestsStudyVisual('Don’t generate a picture.')).toBe(false);
});
it('duplicates typed review quizzes as independently editable blocks',()=>{
 render(<Builder/>);fireEvent.click(screen.getByRole('button',{name:'Review quiz'}));fireEvent.change(screen.getByLabelText('Quiz question'),{target:{value:'What does this passage reveal about trust?'}});fireEvent.click(screen.getByRole('button',{name:'Duplicate'}));fireEvent.change(screen.getByLabelText('Quiz question'),{target:{value:'How should we respond to this passage?'}});
 const quizzes=JSON.parse(screen.getByTestId('draft').textContent!).blocks.filter((block:{type:string})=>block.type==='quiz');expect(quizzes).toHaveLength(2);expect(quizzes[0].quiz.prompt).toBe('What does this passage reveal about trust?');expect(quizzes[1].quiz.prompt).toBe('How should we respond to this passage?');
});

it('does not report an impossible Co-Writer section move as applied',()=>{
 render(<Builder/>);const operation={id:'00000000-0000-4000-8000-000000000001',action:'up',applied:false,reason:''};window.dispatchEvent(new CustomEvent('rooted:block-operation',{detail:operation}));expect(operation.applied).toBe(false);expect(operation.reason).toContain('position has not changed');expect(JSON.parse(screen.getByTestId('draft').textContent!)).toEqual(initial);
});
