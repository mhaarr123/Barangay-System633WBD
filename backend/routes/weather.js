import express from "express";

const router = express.Router();
const LAT = 14.6;
const LON = 121.0;
const CACHE_MS = 10 * 60 * 1000;
let cached = null;
let cachedUntil = 0;
let pending = null;

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!response.ok) throw new Error(`Weather provider returned ${response.status}`);
  return response.json();
}

function weatherDescription(code) {
  if (code === 0) return "Clear sky";
  if (code >= 1 && code <= 3) return "Cloudy";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 67) return "Rainy";
  if (code >= 71 && code <= 77) return "Snowy";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 95) return "Thunderstorms";
  return "Mixed conditions";
}

async function fromOpenWeather(key) {
  const base = "https://api.openweathermap.org/data/2.5";
  const params = new URLSearchParams({ lat: String(LAT), lon: String(LON), appid: key, units: "metric" });
  const [current, forecast] = await Promise.all([
    getJson(`${base}/weather?${params}`),
    getJson(`${base}/forecast?${params}`),
  ]);
  if (!current.main || !Array.isArray(forecast.list)) throw new Error("Incomplete weather data");
  return {
    source: "OpenWeatherMap",
    current: {
      dateTime: new Date().toISOString(),
      description: current.weather?.[0]?.description || "Current conditions",
      temperatureC: current.main.temp,
      humidity: current.main.humidity,
      windMs: current.wind?.speed ?? null,
      icon: current.weather?.[0]?.icon ?? null,
    },
    forecast: forecast.list.slice(0, 3).map((item) => ({
      dateTime: item.dt_txt,
      description: item.weather?.[0]?.description || "Forecast",
      temperatureC: item.main.temp,
      humidity: item.main.humidity,
      windMs: item.wind?.speed ?? null,
      icon: item.weather?.[0]?.icon ?? null,
    })),
  };
}

async function fromOpenMeteo() {
  const params = new URLSearchParams({
    latitude: String(LAT),
    longitude: String(LON),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
    hourly: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
    wind_speed_unit: "ms",
    forecast_days: "2",
    timezone: "Asia/Manila",
  });
  const data = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!data.current || !Array.isArray(data.hourly?.time)) throw new Error("Incomplete weather data");
  const forecast = data.hourly.time
    .map((dateTime, index) => ({ dateTime, index }))
    .filter((item) => item.dateTime > data.current.time)
    .filter((_, index) => index % 3 === 0)
    .slice(0, 3)
    .map(({ dateTime, index }) => ({
      dateTime,
      description: weatherDescription(data.hourly.weather_code[index]),
      temperatureC: data.hourly.temperature_2m[index],
      humidity: data.hourly.relative_humidity_2m[index],
      windMs: data.hourly.wind_speed_10m[index],
      icon: null,
    }));
  return {
    source: "Open-Meteo",
    current: {
      dateTime: data.current.time,
      description: weatherDescription(data.current.weather_code),
      temperatureC: data.current.temperature_2m,
      humidity: data.current.relative_humidity_2m,
      windMs: data.current.wind_speed_10m,
      icon: null,
    },
    forecast,
  };
}

async function loadWeather() {
  if (process.env.OPENWEATHER_API_KEY) {
    try {
      return await fromOpenWeather(process.env.OPENWEATHER_API_KEY);
    } catch (error) {
      console.warn(`OpenWeatherMap unavailable: ${error.message}`);
    }
  }
  return fromOpenMeteo();
}

router.get("/", async (req, res) => {
  try {
    if (cached && Date.now() < cachedUntil) return res.json(cached);
    pending ??= loadWeather();
    const result = await pending;
    cached = result;
    cachedUntil = Date.now() + CACHE_MS;
    res.json(result);
  } catch (error) {
    console.error("Weather fetch failed:", error.message);
    res.status(503).json({ error: "Weather updates are temporarily unavailable" });
  } finally {
    pending = null;
  }
});

export default router;
