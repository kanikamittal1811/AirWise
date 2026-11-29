const { expect, test } = require('@playwright/test');

test.describe('AirWise End-to-End User Journeys', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/locations/search*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              id: 'geo-sf',
              name: 'San Francisco',
              city: 'San Francisco',
              country: 'United States',
              latitude: 37.7749,
              longitude: -122.4194,
              displayName: 'San Francisco, United States',
            },
          ],
        }),
      });
    });

    await page.route('**/api/v1/air-quality/current*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          current: {
            locationName: 'San Francisco',
            latitude: 37.7749,
            longitude: -122.4194,
            aqi: 35,
            aqiStandard: 'US',
            category: 'Good',
            pm25: 8.1,
            pm10: 15.0,
            ozone: 40,
            no2: 12,
            so2: null,
            co: null,
            dominantPollutant: 'PM2.5',
            measuredAt: Date.now(),
            provider: 'Open-Meteo Air Quality',
            dataQualityStatus: 'live',
          },
          interpretation: 'Air quality is good.',
        }),
      });
    });

    await page.route('**/api/v1/weather/current*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          current: {
            latitude: 37.7749,
            longitude: -122.4194,
            temperatureC: 19,
            humidity: 60,
            windSpeedKmh: 15,
            windDirectionDeg: 270,
            condition: 'Clear sky',
            measuredAt: Date.now(),
            provider: 'Open-Meteo Weather',
            isStale: false,
          },
        }),
      });
    });
  });

  test('completes onboarding, views dashboard, activities, indoor log, AI chat, preferences, and logout', async ({
    page,
  }) => {
    await page.goto('/');
    const bypassBtn = page.getByRole('button', { name: /Continue with Local Dev Bypass/i });
    await bypassBtn.click();

    await page.waitForURL(/\/(onboarding|dashboard)/);
    if (page.url().includes('/onboarding')) {
      await page.getByLabel(/Your Name/i).fill('Alex');
      await page.getByRole('button', { name: /Complete Setup/i }).click();
    }

    await expect(page.getByRole('heading', { name: /Air Quality Dashboard/i })).toBeVisible();

    await page.getByRole('button', { name: /Manage Locations/i }).click();
    await page.getByLabel(/Search city or region/i).fill('San Francisco');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.getByRole('button', { name: /Save San Francisco/i }).click();
    await page.keyboard.press('Escape');

    await expect(page.getByText(/Current Air Quality — San Francisco/i)).toBeVisible();

    await page.getByRole('button', { name: /Refresh AI Daily Briefing/i }).click();

    await page.getByRole('link', { name: 'Activities' }).click();
    await expect(page.getByRole('heading', { name: /Outdoor Activity Intelligence/i })).toBeVisible();

    await page.getByRole('link', { name: 'My Home' }).click();
    await page.getByLabel(/PM2\.5/i).fill('10.2');
    await page.getByRole('button', { name: /Save Reading/i }).click();
    await expect(page.getByRole('status')).toContainText(/Saved indoor reading/i);

    await page.getByRole('link', { name: 'AI Assistant' }).click();
    await page.getByLabel(/Ask AirWise AI Assistant/i).fill('Should I run today?');
    await page.getByRole('button', { name: /Send/i }).click();

    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByLabel(/Preferred AQI Standard/i).selectOption('EU');
    await page.getByRole('button', { name: /Save Preferences/i }).click();
    await expect(page.getByRole('status')).toContainText(/Preferences saved/i);

    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page.getByRole('heading', { name: 'AirWise' })).toBeVisible();
  });
});
