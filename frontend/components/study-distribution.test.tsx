import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
import {StudyDistribution} from './study-distribution';
import {api} from '../lib/api';
vi.mock('../lib/api',()=>({api:vi.fn()}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
it('changes distribution separately from audience and requires an explicit choice to broaden it',async()=>{
 vi.mocked(api).mockResolvedValue({data:{items:[{id:'group',name:'Young Adults',account_count:2}]},etag:''});const change=vi.fn();
 render(<StudyDistribution churchId="church" value={{mode:'groups',groupIds:['group']}} disabled={false} onChange={change}/>);
 const details=screen.getByText('Distribution · 1 selected groups').closest('details')!;details.open=true;fireEvent(details,new Event('toggle'));
 const checkbox=await screen.findByRole('checkbox',{name:/Young Adults/});fireEvent.click(checkbox);expect(change).not.toHaveBeenCalled();expect(screen.getByRole('alert').textContent).toContain('Full Congregation explicitly');
 fireEvent.click(screen.getByRole('radio'));expect(change).toHaveBeenCalledWith({mode:'congregation',groupIds:[]});
});
