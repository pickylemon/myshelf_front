import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookshelfExperience } from './BookshelfExperience';
import type { ShelfCanvasProps } from '../scene/ShelfCanvas';

vi.mock('../scene/ShelfCanvas', () => ({ default: (props: ShelfCanvasProps) => <div>
  3D 모형 대역
  {props.moving && <button onClick={() => props.onSettled(props.targetTurn)}>전환 완료 대역</button>}
</div> }));

describe('책장과 일반 UI 연결', () => {
  it('목록 포커스로 미리보고 선택·Esc 복귀 시 포커스를 돌려준다', async () => {
    const user = userEvent.setup();
    render(<BookshelfExperience />);
    expect(screen.getByRole('radio', { name: '3 · 고정 프레임' })).toHaveProperty('checked', true);
    const book = screen.getByRole('button', { name: '느린 오후의 기록, 한서윤 — 책 정보 보기' });
    fireEvent.focus(book);
    expect(within(screen.getByRole('complementary', { name: '책 미리보기' })).getByRole('heading', { name: '느린 오후의 기록' })).toBeTruthy();
    await user.click(book);
    expect(screen.getByRole('complementary', { name: '선택한 책 정보' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: '책 정보 닫기' })));
    expect(screen.getByRole('button', { name: '책장 오른쪽으로 회전' }).hasAttribute('disabled')).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: '선택한 책 정보' })).toBeNull();
    expect(document.activeElement).toBe(book);
  });

  it('면과 도서 묶음을 바꿔도 도서를 버리지 않고 탐색한다', async () => {
    const user = userEvent.setup();
    render(<BookshelfExperience />);
    await user.selectOptions(screen.getByRole('combobox', { name: '서재 크기' }), '160');
    expect(screen.getByRole('heading', { name: '이 면의 책 24권' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '다음 도서 묶음' }));
    expect(screen.getByRole('heading', { name: '이 면의 책 16권' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '다음 도서 묶음' }).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: '4번 면 보기' }));
    fireEvent.click(await screen.findByRole('button', { name: '전환 완료 대역' }));
    expect(screen.getByRole('button', { name: '4번 면 보기' }).getAttribute('aria-pressed')).toBe('true');
    await user.selectOptions(screen.getByRole('combobox', { name: '서재 크기' }), '8');
    expect(screen.getByRole('heading', { name: '이 면의 책 2권' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '다음 도서 묶음' })).toBeNull();
  });

  it('전환이 끝나기 전에는 기존 목록을 유지하고 중복 조작을 막는다', async () => {
    const user = userEvent.setup();
    render(<BookshelfExperience />);
    await user.click(screen.getByRole('radio', { name: '3 · 고정 프레임' }));
    await user.click(screen.getByRole('button', { name: '책장 오른쪽으로 회전' }));
    expect(screen.getByRole('button', { name: '1번 면 보기' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '책장 오른쪽으로 회전' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: '느린 오후의 기록, 한서윤 — 책 정보 보기' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: '전환 완료 대역' }));
    expect(screen.getByRole('button', { name: '2번 면 보기' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '산책의 문장들, 이도하 — 책 정보 보기' }).hasAttribute('disabled')).toBe(false);
    await user.click(screen.getByRole('radio', { name: '4 · 레일 슬라이딩' }));
    expect(screen.getByRole('button', { name: '2번 면 보기' }).getAttribute('aria-pressed')).toBe('true');
  });
});
