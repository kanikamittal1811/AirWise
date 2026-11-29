import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthPage } from '../pages/AuthPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { renderWithProviders } from '../tests/testUtils';

const signInWithPopupMock = vi.fn();

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn((_auth, cb) => {
    cb(null);
    return () => {};
  }),
  signInWithPopup: (...args: unknown[]) => signInWithPopupMock(...args),
  signOut: vi.fn(),
}));

describe('Authentication and Onboarding flows', () => {
  it('renders Google Sign-In button and local dev bypass option', () => {
    renderWithProviders(<AuthPage />);

    expect(screen.getByRole('heading', { name: 'AirWise' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Local Dev Bypass/i })).toBeInTheDocument();
  });

  it('completes onboarding and allows skipping optional preferences', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingPage />, { signedInDev: true, route: '/onboarding' });

    await user.type(screen.getByLabelText(/Your Name/i), 'Jordan');
    await user.click(screen.getByRole('button', { name: 'cycling' }));
    await user.click(screen.getByRole('button', { name: /Complete Setup/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Complete Setup/i })).not.toBeDisabled();
    });
  });
});
