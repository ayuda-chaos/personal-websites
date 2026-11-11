"use client";

import { useId, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { PulseTrace } from "@/components/Pulse";
import { HOME, LOCATION, NOW, NOW_UPDATED, TIMEZONE } from "@/lib/content";
import { agoLabel, useLiveStatus, useNow } from "@/lib/useLiveStatus";
import { useWeather } from "@/lib/useWeather";

const CLOCK_PLACEHOLDER = "--:--:--";
const timeFormat = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone,
  });
const dateFormat = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone });

const dallasClock = timeFormat(TIMEZONE);
const kathmanduClock = timeFormat("Asia/Kathmandu");
const dallasDate = dateFormat(TIMEZONE);
const kathmanduDate = dateFormat("Asia/Kathmandu");
const dallasZone = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, timeZoneName: "short" });

type Clocks = {
  dallas: string;
  kathmandu: string;
  zone: string;
  dallasDate: string;
  kathmanduDate: string;
  dallasMinutes: number;
  kathmanduHour: number;
};
const SERVER_CLOCK: Clocks = {
  dallas: CLOCK_PLACEHOLDER,
  kathmandu: CLOCK_PLACEHOLDER,
  zone: "",
  dallasDate: "",
  kathmanduDate: "",
  dallasMinutes: -1,
  kathmanduHour: -1,
};
let clockSnapshot: Clocks = SERVER_CLOCK;

function subscribeClock(onStoreChange: () => void) {
  const update = () => {
    const d = new Date();
    const dallas = dallasClock.format(d);
    const kathmandu = kathmanduClock.format(d);
    clockSnapshot = {
      dallas,
      kathmandu,
      zone: dallasZone.formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "",
      dallasDate: dallasDate.format(d),
      kathmanduDate: kathmanduDate.format(d),
      dallasMinutes: Number(dallas.slice(0, 2)) * 60 + Number(dallas.slice(3, 5)),
      kathmanduHour: Number(kathmandu.slice(0, 2)),
    };
    onStoreChange();
  };

  queueMicrotask(update);
  const id = setInterval(update, 1000);
  return () => clearInterval(id);
}

function getClockSnapshot() {
  return clockSnapshot;
}

/** "06:21" from an Open-Meteo local ISO string ("2026-07-19T06:21"). */
function isoMinutes(iso: string): number {
  return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
}
function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The day's real arc — sunrise to sunset with the sun where it actually is. */
function SunArc({
  sunrise,
  sunset,
  minutes,
}: {
  sunrise: string | null;
  sunset: string | null;
  minutes: number;
}) {
  if (!sunrise || !sunset || minutes < 0) return null;
  const rise = isoMinutes(sunrise);
  const set = isoMinutes(sunset);
  if (!Number.isFinite(rise) || !Number.isFinite(set) || set <= rise) return null;
  const t = (minutes - rise) / (set - rise);
  const up = t >= 0 && t <= 1;
  const a = Math.PI * Math.min(1, Math.max(0, t));
  const x = 50 - 42 * Math.cos(a);
  const y = 30 - 24 * Math.sin(a);
  return (
    <p className="home-sun" title={`sunrise ${clockLabel(rise)} · sunset ${clockLabel(set)}`}>
      <span className="home-sun-t">↑ {clockLabel(rise)}</span>
      <svg viewBox="0 0 100 34" aria-hidden>
        <line className="home-sun-h" x1="2" y1="30" x2="98" y2="30" />
        <path className="home-sun-arc" d="M 8 30 A 42 24 0 0 1 92 30" />
        {up && <circle className="home-sun-dot" cx={x} cy={y} r="2.6" />}
      </svg>
      <span className="home-sun-t">↓ {clockLabel(set)}</span>
    </p>
  );
}

function DayDot({ day }: { day: boolean }) {
  return <i aria-hidden className={`home-dn ${day ? "is-day" : ""}`} title={day ? "daytime" : "night"} />;
}

/** The running-live badge — a pulsing dot + LIVE. Only shown when the plate's
 *  data is genuinely live (real weather / the ticking clock); never faked. */
function LiveChip() {
  return (
    <span className="home-live" role="img" aria-label="Live">
      <i aria-hidden />
      <span aria-hidden className="home-live-label">LIVE</span>
    </span>
  );
}

/**
 * What is on the bench right now — one row per line of the status, each with
 * its own lamp. The lamp is WARM while the text is the site's own copy: it
 * says "this is in progress", never "this data is fresh". Only a status that
 * really came from Notion turns it the live-data green (the rule the inline
 * dot always followed: freshness is never faked).
 */
function NowLines({ lines, live, className }: { lines: string[]; live: boolean; className: string }) {
  return (
    <ul className={className}>
      {lines.map((line, i) => (
        <li key={line} style={{ "--i": i } as CSSProperties}>
          <i aria-hidden className={`home-inst-lamp ${live ? "is-live" : ""}`} />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

/** Where the work lives — one click from the plate (owner-requested). */
function NowLink() {
  if (!NOW.link) return null;
  return (
    <a className="home-inst-link" href={NOW.link.href} target="_blank" rel="noopener noreferrer">
      {NOW.link.label}
      <span aria-hidden>↗</span>
    </a>
  );
}

/**
 * The home's instruments — two corner plates (weather top-left, "right now"
 * top-right: clocks + current work), the middle left open for the sky. Data
 * stays live through the same hooks; every time-derived value renders from
 * the clock store, which holds its server placeholder through hydration and
 * first ticks post-subscribe (the 2026-07-16 rule).
 */
export function InstrumentFrame() {
  const [weatherExpanded, setWeatherExpanded] = useState(false);
  const [statusExpanded, setStatusExpanded] = useState(false);
  const weatherDetailsId = useId();
  const statusDetailsId = useId();
  const time = useSyncExternalStore(subscribeClock, getClockSnapshot, () => SERVER_CLOCK);
  const weather = useWeather();
  const live = useLiveStatus();
  const ago = agoLabel(live.updatedAt, useNow());
  const weatherLive = weather.temp !== null;
  // the clock is genuinely live once it ticks past its server placeholder
  // (hydration rule: the chip is absent on the server/first paint)
  const clockLive = time.dallas !== CLOCK_PLACEHOLDER;
  const micro = [
    weather.feels !== null ? `feels ${weather.feels}°` : null,
    weather.wind !== null ? `wind ${weather.wind} mph` : null,
    weather.humidity !== null ? `${weather.humidity}% hum` : null,
  ].filter(Boolean);
  // ponytail: Kathmandu day/night is an hour heuristic (6–18); swap in the
  // Journey subsolar math if the approximation ever reads wrong.
  const kathmanduDay = time.kathmanduHour >= 6 && time.kathmanduHour < 18;
  // the status may carry several things, one per line
  const nowLines = live.status.split("\n").map((line) => line.trim()).filter(Boolean);
  const fromNotion = live.source === "notion";

  return (
    <aside aria-label="Live information" className="home-instruments rise rise-1" data-no-drag>
      <section aria-label={`${LOCATION} weather`} className="home-inst home-inst-conditions">
        <header className="home-inst-head">
          <span>{LOCATION}</span>
          {weatherLive ? <LiveChip /> : <i aria-hidden className="is-muted" />}
        </header>
        <p aria-live="polite" aria-atomic="true" className="home-inst-primary home-inst-weather">
          <strong className="home-inst-value">{weather.temp === null ? "…" : weather.temp}°F</strong>
          <span className="capitalize">{weather.description}</span>
        </p>
        {weather.high !== null && weather.low !== null && (
          <p className="home-inst-hl">H {weather.high}° · L {weather.low}°</p>
        )}
        <button type="button" className="home-inst-toggle" aria-label={`${weatherExpanded ? "Hide" : "Show"} Dallas weather details`} aria-expanded={weatherExpanded} aria-controls={weatherDetailsId} onClick={() => setWeatherExpanded(!weatherExpanded)}>
          {weatherExpanded ? "Less" : "Details"}<span aria-hidden>{weatherExpanded ? "−" : "+"}</span>
        </button>
        <div id={weatherDetailsId} className={`home-inst-details ${weatherExpanded ? "is-expanded" : ""}`}>
          {micro.length > 0 && (
            <p className="home-inst-micro">
              {micro.map((item, index) => (
                <span className="home-inst-detail" key={item}>
                  {index > 0 && <span className="home-inst-detail-separator" aria-hidden> · </span>}
                  {item}
                </span>
              ))}
            </p>
          )}
          <SunArc sunrise={weather.sunrise} sunset={weather.sunset} minutes={time.dallasMinutes} />
          {micro.length === 0 && !weather.sunrise && <p className="home-inst-mobile home-inst-meta">Weather details are updating.</p>}
        </div>
      </section>

      <section aria-label={HOME.statusLabel} className="home-inst home-inst-right">
        <header className="home-inst-head">
          <span className="home-inst-heading">
            {HOME.statusLabel}
            {time.dallasDate && <span className="home-inst-date">{time.dallasDate}</span>}
          </span>
          {clockLive ? <LiveChip /> : <i aria-hidden className="is-muted" />}
        </header>
        <div className="home-inst-clocks home-inst-desktop">
          <p className="home-inst-primary home-inst-clock">
            <span className="home-inst-time">{time.dallas}</span>
            <em>{time.zone ? `${time.zone} · ` : ""}{LOCATION}</em>
            {weatherLive && <DayDot day={!weather.isNight} />}
          </p>
          <p className="home-inst-primary home-inst-clock">
            <span className="home-inst-time">{time.kathmandu}</span>
            <em>NPT · Kathmandu</em>
            {time.kathmanduHour >= 0 && <DayDot day={kathmanduDay} />}
          </p>
        </div>
        <div className="home-inst-mobile home-inst-summary">
          <div className="home-inst-short-clocks">
            <p><span>Dallas</span><time>{time.dallas.slice(0, 5)}</time></p>
            <p><span>Kathmandu</span><time>{time.kathmandu.slice(0, 5)}</time></p>
          </div>
          {!statusExpanded && (
            <>
              <NowLines lines={nowLines} live={fromNotion} className="home-inst-preview" />
              <NowLink />
            </>
          )}
        </div>
        <button type="button" className="home-inst-toggle" aria-label={`${statusExpanded ? "Hide" : "Show"} right now details`} aria-expanded={statusExpanded} aria-controls={statusDetailsId} onClick={() => setStatusExpanded(!statusExpanded)}>
          {statusExpanded ? "Less" : "Details"}<span aria-hidden>{statusExpanded ? "−" : "+"}</span>
        </button>
        <div id={statusDetailsId} className={`home-inst-details ${statusExpanded ? "is-expanded" : ""}`}>
          <p className="home-inst-mobile home-inst-meta">{time.dallasDate}{time.zone ? ` · ${time.zone}` : ""}</p>
          {time.kathmanduDate !== "" && time.kathmanduDate !== time.dallasDate && (
            <p className="home-inst-meta">Kathmandu is already {time.kathmanduDate}</p>
          )}
          {/* the plate's inner rule is alive: the Pulse trace (real weather,
              day and night), still when the pointer lands on it */}
          <span className="home-inst-pulse" aria-hidden>
            <PulseTrace condition={weather.condition} isNight={weather.isNight} />
          </span>
          <div aria-live="polite" aria-atomic="true">
            <NowLines lines={nowLines} live={fromNotion} className="home-inst-primary home-inst-status" />
          </div>
          <NowLink />
          <p className="home-inst-meta home-inst-updated">{ago ?? `updated ${NOW_UPDATED}`}</p>
        </div>
      </section>
    </aside>
  );
}
