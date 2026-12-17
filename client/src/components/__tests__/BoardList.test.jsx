import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import BoardList from '../BoardList';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const sampleRooms = [
  {
    _id: 'room-1',
    name: 'Alpha Board',
    roomCode: 'AAA111',
    role: 'owner',
    isFavourite: false,
    updatedAt: '2026-12-10T10:00:00.000Z',
  },
  {
    _id: 'room-2',
    name: 'Beta Shared',
    roomCode: 'BBB222',
    role: 'edit',
    isFavourite: true,
    updatedAt: '2026-12-09T10:00:00.000Z',
  },
];

describe('BoardList favourites', () => {
  it('renders star toggle with accessibility attributes, sorts favourites first, and prevents navigation on star click', () => {
    const onToggleFavourite = vi.fn();
    const onCopyInvite = vi.fn();
    mockNavigate.mockClear();

    render(
      <MemoryRouter>
        <BoardList
          rooms={sampleRooms}
          onCopyInvite={onCopyInvite}
          onToggleFavourite={onToggleFavourite}
        />
      </MemoryRouter>
    );

    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(['Beta Shared', 'Alpha Board']);

    const addFavBtn = screen.getByRole('button', { name: 'Add Alpha Board to favourites' });
    const removeFavBtn = screen.getByRole('button', { name: 'Remove Beta Shared from favourites' });

    expect(addFavBtn).toHaveAttribute('aria-pressed', 'false');
    expect(removeFavBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(addFavBtn);
    expect(onToggleFavourite).toHaveBeenCalledTimes(1);
    expect(onToggleFavourite).toHaveBeenCalledWith(sampleRooms[0]);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('filters to only favourites and displays friendly empty state when none are starred', () => {
    const { rerender } = render(
      <MemoryRouter>
        <BoardList
          rooms={sampleRooms}
          onCopyInvite={vi.fn()}
          onToggleFavourite={vi.fn()}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /^Favourites/i }));
    expect(screen.getByText('Beta Shared')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Board')).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <BoardList
          rooms={[{ ...sampleRooms[0], isFavourite: false }]}
          onCopyInvite={vi.fn()}
          onToggleFavourite={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('No favourites yet - star a board to pin it here')).toBeInTheDocument();
  });
});
