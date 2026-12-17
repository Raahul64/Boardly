import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Dashboard from '../Dashboard';
import api from '../../services/api';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { _id: 'u1', name: 'Alice' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../context/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    toggleTheme: vi.fn(),
  }),
}));

describe('Dashboard favourite toggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('optimistically updates star state and rolls back with toast on failure', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        rooms: [
          {
            _id: 'room-1',
            name: 'Design Review',
            roomCode: 'XYZ123',
            role: 'owner',
            isFavourite: false,
            updatedAt: '2026-12-10T10:00:00.000Z',
          },
        ],
      },
    });
    api.put.mockResolvedValueOnce({ data: { boardId: 'room-1', isFavourite: true } });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const starBtn = await screen.findByRole('button', {
      name: 'Add Design Review to favourites',
    });
    expect(starBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(starBtn);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/boards/room-1/favourite');
      expect(
        screen.getByRole('button', { name: 'Remove Design Review from favourites' })
      ).toHaveAttribute('aria-pressed', 'true');
    });

    // Now simulate failure when un-favouriting and verify rollback + toast
    api.delete.mockRejectedValueOnce({
      response: { data: { message: 'Server unavailable' } },
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Design Review from favourites' })
    );

    await waitFor(() => {
      expect(screen.getByText('Server unavailable')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Remove Design Review from favourites' })
      ).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
