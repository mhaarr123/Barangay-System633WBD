import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

test("weather falls back to Open-Meteo when OpenWeatherMap rejects a key", async () => {
  const originalFetch = globalThis.fetch;
  const previousKey = process.env.OPENWEATHER_API_KEY;
  process.env.OPENWEATHER_API_KEY = "invalid-test-key";
  const start = "2026-12-11T14:00";
  const hourlyTimes = Array.from({ length: 13 }, (_, index) =>
    `2026-12-11T${String(14 + index).padStart(2, "0")}:00`
  );
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    if (url.startsWith("http://127.0.0.1:")) return originalFetch(input, options);
    if (url.includes("openweathermap.org")) return new Response("{}", { status: 401 });
    assert.match(url, /api\.open-meteo\.com/);
    return new Response(JSON.stringify({
      current: { time: start, temperature_2m: 29, relative_humidity_2m: 75, wind_speed_10m: 3, weather_code: 2 },
      hourly: {
        time: hourlyTimes,
        temperature_2m: hourlyTimes.map(() => 28),
        relative_humidity_2m: hourlyTimes.map(() => 70),
        wind_speed_10m: hourlyTimes.map(() => 2),
        weather_code: hourlyTimes.map(() => 3),
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const { default: weatherRoutes } = await import(`../routes/weather.js?test=${Date.now()}`);
  const app = express();
  app.use("/api/weather", weatherRoutes);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const response = await originalFetch(`http://127.0.0.1:${server.address().port}/api/weather`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.source, "Open-Meteo");
    assert.equal(data.current.temperatureC, 29);
    assert.equal(data.forecast.length, 3);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.OPENWEATHER_API_KEY;
    else process.env.OPENWEATHER_API_KEY = previousKey;
  }
});
