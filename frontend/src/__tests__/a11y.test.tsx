import { screen } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { LocationSelectorModal } from '../components/forms/LocationSelectorModal';
import { Sidebar } from '../components/layout/Sidebar';
import { AIAssistantPage } from '../pages/AIAssistantPage';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import { MyHomePage } from '../pages/MyHomePage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { renderWithProviders } from '../tests/testUtils';

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute layout/CSS color contrast
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('Automated Accessibility (axe-core)', () => {
  it('AuthPage has no axe violations', async () => {
    const { container } = renderWithProviders(<AuthPage />);
    await expectNoAxeViolations(container);
  });

  it('OnboardingPage has no axe violations', async () => {
    const { container } = renderWithProviders(<OnboardingPage />, { signedInDev: true });
    await expectNoAxeViolations(container);
  });

  it('DashboardPage has no axe violations', async () => {
    const { container } = renderWithProviders(<DashboardPage />, { signedInDev: true });
    await screen.findByText(/Current Air Quality — San Francisco/i);
    await expectNoAxeViolations(container);
  });

  it('AIAssistantPage has no axe violations', async () => {
    const { container } = renderWithProviders(<AIAssistantPage />, { signedInDev: true });
    await screen.findByText('Should I run this evening?');
    await expectNoAxeViolations(container);
  });

  it('MyHomePage has no axe violations', async () => {
    const { container } = renderWithProviders(<MyHomePage />, { signedInDev: true });
    await screen.findByText(/Latest Indoor \(Living Room\)/i);
    await expectNoAxeViolations(container);
  });

  it('LocationSelectorModal and Sidebar have no axe violations', async () => {
    const modal = renderWithProviders(<LocationSelectorModal onClose={() => {}} />, {
      signedInDev: true,
    });
    await expectNoAxeViolations(modal.container);

    const sidebar = renderWithProviders(<Sidebar />, { signedInDev: true });
    await expectNoAxeViolations(sidebar.container);
  });
});
