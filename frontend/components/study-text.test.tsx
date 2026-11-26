import React from 'react';
import {render,screen,cleanup} from '@testing-library/react';
import {it,expect,afterEach} from 'vitest';
import {StudyText} from './study-text';
afterEach(cleanup);
it('renders authored formatting and HTTPS resources while leaving executable content inert',()=>{
 const {container}=render(<StudyText text={'**Take a step**\n\n[Resource](https://example.com/study)\n\n<script>alert(1)</script>\n\n[Unsafe](javascript:alert(1))'}/>);
 expect(screen.getByText('Take a step').tagName).toBe('STRONG');expect(screen.getByRole('link',{name:'Resource'}).getAttribute('href')).toBe('https://example.com/study');expect(container.querySelector('script')).toBeNull();expect(container.querySelectorAll('a')).toHaveLength(1);
});
