import type { getWeatherSnapshot } from "@/lib/weather";

type Weather = Awaited<ReturnType<typeof getWeatherSnapshot>>;
const service = "https://www.weather.gov/phi/";

export function WeatherV3({ weather }: { weather: Weather | null }) {
  if (!weather) return <div className="v3-page v3-empty"><h1>Weather isn’t available right now</h1><p>We couldn’t reach the National Weather Service. <a href={service}>See its local forecast</a>.</p></div>;
  const updated = weather.observedAt ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }).format(new Date(weather.observedAt)) : null;
  // One scale for the whole run, so the line between hours is honest.
  const values = weather.hourly.map((hour) => hour.temperature), low = Math.min(...values), span = Math.max(1, Math.max(...values) - low);
  return (
    <div className="v3-page v3-weather">
      <header>
        <h1>{weather.location}</h1>
        <p>{updated ? `Updated ${updated}. ` : ""}{weather.source}. <a href={service}>Full forecast from the weather service</a></p>
      </header>
      {weather.alert ? <p className="v3-weather__alert" role="status"><strong>Weather alert</strong> {weather.alert}</p> : null}
      <div className="v3-weather__now">
        <p className="v3-weather__temp">{weather.temperature}°</p>
        <div><p className="v3-weather__condition">{weather.condition}</p>
          <dl><div><dt>High</dt><dd>{weather.high}°</dd></div><div><dt>Low</dt><dd>{weather.low}°</dd></div><div><dt>Wind</dt><dd>{weather.wind}</dd></div>{weather.humidity ? <div><dt>Humidity</dt><dd>{weather.humidity}%</dd></div> : null}</dl>
        </div>
      </div>
      {weather.hourly.length ? <section><h2>Next hours</h2><ol className="v3-weather__hours" tabIndex={0} aria-label="Hour by hour">{weather.hourly.map((hour, index) => <li key={`${hour.time}-${index}`}><span style={{ height: `${0.5 + (hour.temperature - low) / span * 4}rem` }} aria-hidden="true" /><strong>{hour.temperature}°</strong><time>{hour.time}</time><small>{hour.condition}</small></li>)}</ol></section> : null}
      {weather.daily?.length ? <section><h2>Days ahead</h2><ul className="v3-weather__days">{weather.daily.map((period, index) => <li key={`${period.name}-${index}`}><strong>{period.name}</strong><span>{period.condition}</span><b>{period.temperature}°{period.temperatureUnit}</b></li>)}</ul></section> : null}
    </div>
  );
}
