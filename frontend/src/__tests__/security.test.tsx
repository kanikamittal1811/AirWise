import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { MarkdownContent } from '../components/ui/MarkdownContent';
import { ExplorePage } from '../pages/ExplorePage';
import { server } from '../tests/mocks/server';
import { renderWithProviders } from '../tests/testUtils';

const boundPopupContents: Array<string | HTMLElement> = [];

vi.mock('leaflet', () => {
  const layerMock = {
    bindPopup: vi.fn((content: string | HTMLElement) => {
      boundPopupContents.push(content);
      return layerMock;
    }),
    addTo: vi.fn(() => layerMock),
  };
  const mapMock = {
    setView: vi.fn(() => mapMock),
    eachLayer: vi.fn(),
    removeLayer: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mapMock),
      tileLayer: vi.fn(() => layerMock),
      circleMarker: vi.fn(() => layerMock),
      polyline: vi.fn(() => layerMock),
      TileLayer: class {},
    },
  };
});

describe('Frontend Security Controls', () => {
  it('renders XSS payloads in community reports safely as DOM text without HTML injection', async () => {
    boundPopupContents.length = 0;
    const xssPayload = '<img src=x onerror="window.__xss=true"><script>alert(1)</script>';

    server.use(
      http.get('*/community/reports', () =>
        HttpResponse.json({
          reports: [
            {
              id: 'rep-xss',
              userId: 'attacker',
              type: 'waste_burning',
              locationName: 'Test Area',
              latitude: 28.61,
              longitude: 77.2,
              description: xssPayload,
              reportedAqi: 120,
              observedAt: Date.now(),
              createdAt: Date.now(),
              moderationStatus: 'approved',
              isCommunityReport: true,
            },
          ],
        })
      )
    );

    renderWithProviders(<ExplorePage />, { signedInDev: true, route: '/explore' });

    await waitFor(() => {
      expect(screen.getByText(xssPayload)).toBeInTheDocument();
    });

    // Verify Leaflet popup received an HTMLElement built with textContent, not an HTML string
    const reportPopup = boundPopupContents.find(
      (c) => c instanceof HTMLElement && c.textContent?.includes(xssPayload)
    );
    expect(reportPopup).toBeInstanceOf(HTMLElement);
    if (reportPopup instanceof HTMLElement) {
      expect(reportPopup.querySelector('img')).toBeNull();
      expect(reportPopup.querySelector('script')).toBeNull();
    }
  });

  it('renders Markdown formatting safely and blocks javascript: links and raw HTML', () => {
    const md = [
      '## Air Quality Advice',
      '',
      'Current **AQI is 85** with `PM2.5` at 28 ug/m3.',
      '',
      '- Close windows',
      '- Use [EPA Guide](https://www.epa.gov)',
      '- Ignore [bad link](javascript:alert(1))',
      '',
      '<script>alert("xss")</script>',
    ].join('\n');

    const { container } = renderWithProviders(<MarkdownContent content={md} />);

    expect(screen.getByText('Air Quality Advice').tagName).toBe('H4');
    expect(screen.getByText('AQI is 85').tagName).toBe('STRONG');
    expect(screen.getByText('PM2.5').tagName).toBe('CODE');
    expect(screen.getByRole('link', { name: 'EPA Guide' })).toHaveAttribute(
      'href',
      'https://www.epa.gov'
    );
    expect(screen.queryByRole('link', { name: 'bad link' })).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });
});
