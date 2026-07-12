import { NextResponse } from "next/server";

type WeatherData = {
  temp: number | null;
  condition: string;
  description: string;
  isNight: boolean;
};

const FALLBACK: WeatherData = {
  temp: null,
  condition: "Clear",
  description: "dallas",
  isNight: false,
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

export async function GET() {
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=32.78&longitude=-96.80&current=temperature_2m,weather_code,is_day&temperature_unit=fahrenheit&timezone=America/Chicago",
      { next: { revalidate: 600 } },
    );
    if (!res.ok) return NextResponse.json(FALLBACK);

    const data = await res.json();
    const current = data?.current;
    if (!current) return NextResponse.json(FALLBACK);

    const { condition, description } = decodeWMO(current.weather_code ?? 0);
    const body: WeatherData = {
      temp: Math.round(current.temperature_2m ?? 0),
      condition,
      description,
      isNight: current.is_day === 0,
    };
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(FALLBACK);
  }
}
