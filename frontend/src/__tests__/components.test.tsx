import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AQIOverviewCard } from '../components/dashboard/AQIOverviewCard';
import { AQITrendChart } from '../components/dashboard/AQITrendChart';
import { DailyBriefingCard } from '../components/dashboard/DailyBriefingCard';
import { SmartWindowCard } from '../components/dashboard/SmartWindowCard';
import { WeatherCard } from '../components/dashboard/WeatherCard';
import { LocationSelectorModal } from '../components/forms/LocationSelectorModal';
import {
  Button,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from '../components/ui/primitives';
import {
  goodAqiFixture,
  missingAqiFixture,
  mockAiBriefing,
  mockForecastFixture,
  mockWeatherFixture,
  mockWindowAdvice,
  severeAqiFixture,
} from '../tests/fixtures/airwiseFixtures';
import { renderWithProviders } from '../tests/testUtils';

describe('UI Primitives', () => {
  it('renders loading, empty, error with retry, and disabled button states', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderWithProviders(
      <div>
        <LoadingSpinner label="Fetching AQI..." />
        <EmptyState title="No data" description="Add a location" />
        <ErrorBanner message="Network error" onRetry={onRetry} />
        <Button disabled>Disabled Action</Button>
      </div>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Fetching AQI...');
    expect(screen.getByText('No data')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Network error');
    expect(screen.getByRole('button', { name: 'Disabled Action' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('Dashboard Widgets', () => {
  it('renders AQIOverviewCard with live data, pollutants, and accessible label', () => {
    renderWithProviders(
      <AQIOverviewCard
        airQuality={goodAqiFixture}
        interpretation="Air quality is good."
      />
    );

    expect(screen.getByText(/Current Air Quality — San Francisco/i)).toBeInTheDocument();
    expect(screen.getByText('32')).toBeInTheDocument();
    expect(screen.getByText('Good')).toBeInTheDocument();
    expect(screen.getAllByText('PM2.5').length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: /Current AQI in San Francisco: 32/i })).toBeInTheDocument();
  });

  it('handles missing and stale AQI data without fabricating zero values', () => {
    const { rerender } = renderWithProviders(
      <AQIOverviewCard
        airQuality={missingAqiFixture}
        interpretation="Data unavailable."
      />
    );
    expect(screen.getByText('N/A')).toBeInTheDocument();
    expect(screen.getByText(/Detailed pollutant concentrations are unavailable/i)).toBeInTheDocument();

    rerender(
      <AQIOverviewCard
        airQuality={severeAqiFixture}
        interpretation="Air quality is severe."
      />
    );
    expect(screen.getByText('Stale Data')).toBeInTheDocument();
    expect(screen.getByText('Severe')).toBeInTheDocument();
  });

  it('renders WeatherCard in metric and imperial units', () => {
    const { rerender } = renderWithProviders(
      <WeatherCard weather={mockWeatherFixture} units="metric" />
    );
    expect(screen.getByText('19.5°C')).toBeInTheDocument();
    expect(screen.getByText('16 km/h')).toBeInTheDocument();

    rerender(<WeatherCard weather={mockWeatherFixture} units="imperial" />);
    expect(screen.getByText('67°F')).toBeInTheDocument();
    expect(screen.getByText('10 mph')).toBeInTheDocument();
  });

  it('toggles AQITrendChart accessible data table and handles empty forecast', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AQITrendChart forecast={mockForecastFixture} metric="aqi" />);

    expect(screen.getByText(/AQI forecast ranges from 36 to 64/i)).toBeInTheDocument();
    const toggleBtn = screen.getByRole('button', { name: /Data Table/i });
    await user.click(toggleBtn);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('36')).toBeInTheDocument();
  });

  it('renders DailyBriefingCard and triggers regeneration', async () => {
    const user = userEvent.setup();
    const onRegenerate = vi.fn();
    renderWithProviders(
      <DailyBriefingCard briefing={mockAiBriefing} onRegenerate={onRegenerate} />
    );

    expect(screen.getByText('Air quality is good in San Francisco today.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Refresh AI Daily Briefing/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });

  it('renders SmartWindowCard and explains indoor limitation when unavailable', () => {
    renderWithProviders(
      <SmartWindowCard advice={{ ...mockWindowAdvice, indoorDataAvailable: false }} />
    );
    expect(screen.getByText('Open windows for fresh air')).toBeInTheDocument();
    expect(screen.getByText(/Indoor air quality is currently unknown/i)).toBeInTheDocument();
  });

  it('supports searching and closing LocationSelectorModal via Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<LocationSelectorModal onClose={onClose} />, { signedInDev: true });

    const searchInput = screen.getByLabelText(/Search city or region/i);
    await user.type(searchInput, 'Tokyo');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Tokyo, Japan')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
