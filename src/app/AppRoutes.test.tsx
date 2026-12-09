import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from './AppRoutes';
import { AppProviders } from './AppProviders';

describe('앱 라우팅', () => {
  it('없는 주소에서 홈으로 복귀하고 문서 제목과 본문 포커스를 갱신한다', async () => {
    const user = userEvent.setup();
    render(<AppProviders><MemoryRouter initialEntries={['/missing']}><AppRoutes /></MemoryRouter></AppProviders>);

    expect(screen.getByRole('heading', { name: '이 페이지는 찾을 수 없어요.' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: /홈으로 돌아가기/ }));

    expect(screen.getByRole('heading', { name: /책으로 채우는/ })).toBeTruthy();
    await waitFor(() => expect(document.title).toBe('MyShelf — 나만의 작은 서재'));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('소개 화면을 직접 열면 현재 메뉴를 표시한다', () => {
    render(<AppProviders><MemoryRouter initialEntries={['/about']}><AppRoutes /></MemoryRouter></AppProviders>);

    expect(screen.getByRole('heading', { name: '나를 닮은 책과 기록.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'MyShelf 소개' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: '홈' }).getAttribute('aria-current')).toBeNull();
  });
});
