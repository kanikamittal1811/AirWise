import { useState } from 'react';
import { Wind } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { isDevAuthBypass, isFirebaseConfigured } from '../lib/firebase';
import { Button, Card, CardContent } from '../components/ui/primitives';

export function AuthPage() {
  const { signInWithGoogle, signInDevBypass } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-sky-50/40 to-slate-100 p-6"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-700 text-white shadow-md"
            aria-hidden="true"
          >
            <Wind className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">AirWise</h1>
          <p className="mt-1 text-sm text-slate-600">
            GenAI-powered environmental intelligence for daily clean-air decisions.
          </p>
        </div>

        <Card>
          <CardContent className="space-y-4 pt-6">
            {!isFirebaseConfigured && (
              <div
                role="note"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
              >
                Firebase Web SDK environment variables are not configured in <code>.env</code>.
                {isDevAuthBypass
                  ? ' You can use Local Dev Bypass below to test the application.'
                  : ' Add VITE_FIREBASE_* keys to enable Google Sign-In.'}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
              >
                {error}
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              onClick={handleGoogleSignIn}
              disabled={submitting || !isFirebaseConfigured}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {submitting ? 'Signing in...' : 'Continue with Google'}
            </Button>

            {isDevAuthBypass && (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={signInDevBypass}
              >
                Continue with Local Dev Bypass
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
