import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/data/derive', () => ({
  useDwellData: () => ({
    today: '2026-12-24',
    items: [
      {
        id: 'item-1',
        unitId: 'unit-1',
        name: 'Double bed',
        category: 'Furniture',
        photoFileKey: null,
        serialNumber: 'SN-1',
        purchaseDate: null,
        cost: 120_000,
        condition: 'good',
      },
    ],
    rooms: [{ unit: { id: 'unit-1', name: 'Room 2' }, site: { name: 'Osu hostel' } }],
  }),
}));

import { InventoryPage } from '../src/pages/Inventory';

afterEach(cleanup);

describe('Inventory screen (Tailwind + shadcn/Base UI)', () => {
  it('shows the item and opens the add and edit dialogs', async () => {
    const user = userEvent.setup();
    render(<InventoryPage />);

    expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument();
    expect(screen.getByText('Double bed')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter by room')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Filter by room'));
    await user.click(await screen.findByRole('option', { name: 'Room 2 · Osu hostel' }));
    expect(screen.getByLabelText('Filter by room')).toHaveTextContent('Room 2 · Osu hostel');

    await user.click(screen.getByRole('button', { name: 'Add an item' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Add an item' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit Double bed' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Edit item' })).toBeInTheDocument();
    expect(screen.getByLabelText('Item name')).toHaveValue('Double bed');
  });
});
