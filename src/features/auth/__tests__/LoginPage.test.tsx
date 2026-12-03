import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../LoginPage';

vi.mock('../AuthContext', () => ({
  useAuth: () => ({
    firebaseUser: null,
    profile: null,
    loading: false,
    signingIn: false,
    authError: null,
    clearAuthError: vi.fn(),
    signInWithGoogle: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe('LoginPage', () => {
  it('hiển thị giao diện đăng nhập tiếng Việt và nút Google', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Đăng nhập vào MyNote')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tiếp tục với Google/i })).toBeInTheDocument();
  });

  it('cho phép chuyển đổi giao diện sáng / tối', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Chuyển sang giao diện (tối|sáng)/i,
    });
    const beforeDark = document.documentElement.classList.contains('dark');
    await user.click(toggleBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(!beforeDark);
  });
});
