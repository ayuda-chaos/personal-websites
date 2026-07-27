import { NextResponse } from "next/server";

type WeatherData = {
  temp: number | null;
  condition: string;
  description: string;
  isNight: boolean;
  feels: number | null;
  humidity: number | null;
  wind: number | null;
  windDeg: number | null;
  high: number | null;
  low: number | null;
  sunrise: string | null;
  sunset: string | null;
};

const FALLBACK: WeatherData = {
  temp: null,
  condition: "Clear",
  description: "updating",
  isNight: false,
  feels: null,
  humidity: null,
  wind: null,
  windDeg: null,
  high: null,
  low: null,
  sunrise: null,
  sunset: null,
};

// WMO weather codes → condition group + human description
function decodeWMO(code: number): { condition: string; description: string } {
  if (code <= 1) return { condition: "Clear", description: "clear sky" };
  if (code <= 3) return { condition: "Clouds", description: "cloudy" };
  if (code <= 48) return { condition: "Fog", description: "fog" };
  if (code <= 57) return { condition: "Drizzle", description: "drizzle" };
  if (code <= 67) return { condition: "Rain", description: "rain" };
  if (code <= 77) return { condition: "Snow", description: "snow" };
  if (code <= 82) return { condition: "Rain", description: "rain showers" };
  if (code <= 86) return { condition: "Snow", description: "snow showers" };
  if (code <= 99) return { condition: "Thunderstorm", description: "thunderstorm" };
  return { condition: "Clear", description: "clear" };
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

export async function GET() {
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=32.78&longitude=-96.80&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min&forecast_days=1&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America/Chicago",
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(4500) },
    );
    if (!res.ok) return NextResponse.json(FALLBACK);

    const data = await res.json();
    const current = data?.current;
    if (!current) return NextResponse.json(FALLBACK);

    const daily = data?.daily;
    const { condition, description } = decodeWMO(current.weather_code ?? 0);
    const body: WeatherData = {
      temp: Math.round(current.temperature_2m ?? 0),
      condition,
      description,
      isNight: current.is_day === 0,
      feels: num(current.apparent_temperature),
      humidity: num(current.relative_humidity_2m),
      wind: num(current.wind_speed_10m),
      windDeg: num(current.wind_direction_10m),
      high: num(daily?.temperature_2m_max?.[0]),
      low: num(daily?.temperature_2m_min?.[0]),
      sunrise: typeof daily?.sunrise?.[0] === "string" ? daily.sunrise[0] : null,
      sunset: typeof daily?.sunset?.[0] === "string" ? daily.sunset[0] : null,
    };
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(FALLBACK);
  }
}
