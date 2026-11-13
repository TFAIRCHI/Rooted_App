import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudyImages } from './study-images';
import { api } from '../lib/api';
import type { Aggregate } from '../lib/types';

vi.mock('../lib/api',()=>({api:vi.fn()}));
afterEach(()=>{cleanup();vi.useRealTimers();vi.resetAllMocks();});

it('shows a generated candidate without opening a panel and discovers images created after mount',async()=>{
  vi.useFakeTimers();
  let ready=false;
  vi.mocked(api).mockImplementation(async(path)=>({data:String(path).endsWith('/tasks')?{items:[]}:{configured:true,items:ready?[{id:'candidate',width:1024,height:1024,status:'proposed',parentAssetId:null}]:[]}} as Awaited<ReturnType<typeof api>>));
  render(<StudyImages churchId="church" content={{id:'study'} as Aggregate} csrf="csrf" canEdit beforeAttach={async()=>null} onAttached={()=>{}} />);
  await act(async()=>{});
  expect(screen.queryByRole('img')).toBeNull();
  ready=true;
  await act(async()=>{await vi.advanceTimersByTimeAsync(5000);});
  expect(screen.getByRole('img')).toHaveAttribute('src','/api/v1/churches/church/content/study/images/candidate/file');
  expect(screen.getByLabelText('Description for readers')).toBeVisible();
  expect(screen.getByRole('button',{name:'Attach to study draft'})).toBeVisible();
});
