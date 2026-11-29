import {
  Activity,
  Bell,
  Compass,
  Home,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Wind,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button, Card, CardContent } from '../components/ui/primitives';

const FEATURES = [
  {
    icon: Wind,
    title: 'Live Air Quality & Forecasts',
    description:
      'Check current air quality, weather, and hourly trends across your saved cities so you always know what to expect before stepping outside.',
  },
  {
    icon: MessageSquare,
    title: 'Daily Briefings & Personal Assistant',
    description:
      'Start your day with a clear, plain-language summary and ask everyday questions about outdoor plans, ventilation, and local conditions.',
  },
  {
    icon: Activity,
    title: 'Activity & Window Timing',
    description:
      'Discover the cleanest hours of the day for running, walking, or cycling, and know when it makes sense to open your windows for fresh air.',
  },
  {
    icon: Home,
    title: 'Indoor Air & Purifier Care',
    description:
      'Log indoor air readings room by room, compare indoor and outdoor conditions, and track air purifier filter changes in one place.',
  },
  {
    icon: Compass,
    title: 'Community Map & Route Planner',
    description:
      'View nearby pollution reports from your community and compare walking, cycling, or driving routes for lower exposure.',
  },
  {
    icon: Users,
    title: 'Family Profiles & Custom Alerts',
    description:
      'Tailor recommendations for children, older adults, or sensitive family members, and set alerts for sudden air-quality changes.',
  },
  {
    icon: ShieldCheck,
    title: 'Personal Exposure Journal',
    description:
      'Keep a simple record of your outdoor and indoor time to spot patterns and make healthier routine choices over time.',
  },
  {
    icon: Sparkles,
    title: 'Customizable Dashboard',
    description:
      'Describe what matters most to you and arrange your dashboard cards to highlight the insights you check every day.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const ctaPath = user ? '/dashboard' : '/auth';
  const ctaLabel = user ? 'Go to Dashboard' : 'Get Started';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-700 text-white shadow-sm"
              aria-hidden="true"
            >
              <Wind className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">AirWise</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium text-slate-600 sm:flex">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {!user && (
              <Link
                to="/auth"
                className="text-sm font-medium text-slate-700 hover:text-slate-900"
              >
                Sign In
              </Link>
            )}
            <Link to={ctaPath}>
              <Button size="sm">{ctaLabel}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="bg-gradient-to-b from-sky-50/70 via-white to-slate-50 py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1 text-xs font-semibold text-sky-800">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              Everyday Clean-Air Companion
            </div>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Breathe smarter every day with clear air-quality guidance.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              AirWise turns local air and weather conditions into simple, practical advice for
              your outdoor workouts, your home, and the people you care about.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={ctaPath}>
                <Button size="lg">{ctaLabel}</Button>
              </Link>
              <a href="#features">
                <Button variant="outline" size="lg">
                  Explore Features
                </Button>
              </a>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-6 py-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need for cleaner daily decisions
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Designed for clarity—whether you are planning a morning run, managing indoor air,
              or looking out for your family.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="h-full">
                  <CardContent className="flex h-full flex-col gap-3 pt-6">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700"
                      aria-hidden="true"
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{feature.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-5xl px-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Simple from the first minute
              </h2>
              <p className="mt-2 text-sm text-slate-600 sm:text-base">
                Set up your preferences once and let AirWise adapt to your routine.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '1',
                  title: 'Save your locations',
                  body: 'Add your home, workplace, or favorite neighborhood to track local conditions at a glance.',
                },
                {
                  step: '2',
                  title: 'Personalize your household',
                  body: 'Choose your preferred activities, indoor setup, and any family sensitivities.',
                },
                {
                  step: '3',
                  title: 'Act with confidence',
                  body: 'Check your daily briefing, pick the best outdoor window, and stay ahead of poor air.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-700 text-sm font-bold text-white">
                    {item.step}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-6 py-16 text-center">
          <div className="rounded-3xl bg-sky-700 px-6 py-12 text-white shadow-lg sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to make cleaner-air choices effortless?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-sky-100 sm:text-base">
              Join AirWise to get daily briefings, activity timing, indoor tracking, and custom
              alerts for your household.
            </p>
            <div className="mt-6">
              <Link to={ctaPath}>
                <Button
                  size="lg"
                  className="bg-white text-sky-800 hover:bg-sky-50"
                >
                  {ctaLabel}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        AirWise — Everyday Air Quality &amp; Household Guidance
      </footer>
    </div>
  );
}
