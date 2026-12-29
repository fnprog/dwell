import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SiteCoordinates } from '../src/components/SiteCoordinates';

function Harness() {
  const [address, setAddress] = useState('Osu, Accra');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  return (
    <>
      <SiteCoordinates
        address={address}
        onAddressChange={setAddress}
        lat={lat}
        lng={lng}
        onLatChange={setLat}
        onLngChange={setLng}
      />
      <output data-testid="coords">{`${lat},${lng}`}</output>
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SiteCoordinates address search', () => {
  it('suggests matching places while typing and fills the address and pin', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => [
        { lat: '5.6037', lon: '-0.1870', display_name: 'Accra, Greater Accra, Ghana' },
        { lat: '5.5560', lon: '-0.1969', display_name: 'Osu, Accra, Ghana' },
      ],
    }));
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(<Harness />);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(fetchMock).not.toHaveBeenCalled();

    const input = screen.getByRole('combobox', { name: 'Address' });
    await user.clear(input);
    await user.type(input, 'Osu');

    const option = await screen.findByRole('option', { name: /Osu, Accra, Ghana/ });
    await user.click(option);

    await waitFor(() =>
      expect(screen.getByTestId('coords')).toHaveTextContent('5.556000,-0.196900'),
    );
    expect(input).toHaveValue('Osu, Accra, Ghana');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=Osu'),
      expect.anything(),
    );
  });
});
