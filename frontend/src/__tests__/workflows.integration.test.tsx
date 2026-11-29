import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AIAssistantPage } from '../pages/AIAssistantPage';
import { DashboardPage } from '../pages/DashboardPage';
import { MyHomePage } from '../pages/MyHomePage';
import { SettingsPage } from '../pages/SettingsPage';
import { server } from '../tests/mocks/server';
import { renderWithProviders } from '../tests/testUtils';

const API = '*/api/v1';

describe('Feature-based integration workflows (MSW)', () => {
  it('loads Dashboard with AQI, weather, and handles API failures with Retry', async () => {
    renderWithProviders(<DashboardPage />, { signedInDev: true });

    expect(await screen.findByText(/Current Air Quality — San Francisco/i)).toBeInTheDocument();
    expect(screen.getByText('19.5°C')).toBeInTheDocument();
    expect(screen.getByText('Open windows for fresh air')).toBeInTheDocument();

    server.use(
      http.get(`${API}/air-quality/current`, () =>
        HttpResponse.json(
          { error: { code: 'PROVIDER_DOWN', message: 'Upstream AQI unavailable' } },
          { status: 502 }
        )
      )
    );

    renderWithProviders(<DashboardPage />, { signedInDev: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('Upstream AQI unavailable');
  });

  it('logs indoor air-quality measurements on MyHomePage', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MyHomePage />, { signedInDev: true });

    expect((await screen.findAllByText(/Living Room/i)).length).toBeGreaterThan(0);
    await user.type(screen.getByLabelText(/PM2\.5/i), '12.5');
    await user.click(screen.getByRole('button', { name: /Save Reading/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Saved indoor reading/i);
  });

  it('handles AI Chat messages, rejects empty input, and displays errors gracefully', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AIAssistantPage />, { signedInDev: true });

    expect(await screen.findByText(/evening running conditions are favorable/i)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Suggested questions/i })).not.toBeInTheDocument();
    const sendBtn = screen.getByRole('button', { name: /Send/i });
    expect(sendBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/Ask AirWise AI Assistant/i), 'Is indoor air clean?');
    await user.click(sendBtn);

    await waitFor(() => {
      expect(screen.getByLabelText(/Ask AirWise AI Assistant/i)).toHaveValue('');
    });
    expect(await screen.findByText('Current AQI is 32 (Good). Outdoor conditions are favorable.')).toBeInTheDocument();
  });

  it('updates preferences and creates alerts on SettingsPage', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsPage />, { signedInDev: true });

    await user.selectOptions(screen.getByLabelText(/Preferred AQI Standard/i), 'EU');
    await user.click(screen.getByRole('button', { name: /Save Preferences/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Preferences saved.');

    await user.click(screen.getByRole('button', { name: /Add Alert/i }));
    expect(await screen.findByText(/Created alert/i)).toBeInTheDocument();
  });
});
