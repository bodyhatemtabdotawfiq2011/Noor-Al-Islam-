const PrayerTimes = (() => {
  const toRad = d => (d * Math.PI) / 180;
  const toDeg = r => (r * 180) / Math.PI;
  const fixHour = h => h - 24 * Math.floor(h / 24);
  const fixAngle = a => a - 360 * Math.floor(a / 360);

  function julianDate(year, month, day) {
    if (month <= 2) { year -= 1; month += 12; }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(toRad(g)) + 0.020 * Math.sin(toRad(2 * g)));
    const e = 23.439 - 0.00000036 * D;
    const RA = toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L)))) / 15;
    const d = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));
    const EqT = q / 15 - fixHour(RA);
    return { declination: d, equation: EqT };
  }

  function computeDayTimes(date, lat, lng, tz, fajrAngle = 19.5, ishaAngle = 17.5) {
    const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / (15 * 24);
    const { declination: d, equation: eqT } = sunPosition(jd);
    const dhuhr = fixHour(12 + tz - lng / 15 - eqT);

    const sunAngleTime = (angle, dir = 1) => {
      const cosH = (-Math.sin(toRad(angle)) - Math.sin(toRad(d)) * Math.sin(toRad(lat))) /
        (Math.cos(toRad(d)) * Math.cos(toRad(lat)));
      if (cosH > 1 || cosH < -1) return NaN;
      const H = toDeg(Math.acos(cosH)) / 15;
      return dhuhr + dir * H;
    };

    const fajr = sunAngleTime(fajrAngle, -1);
    const sunrise = sunAngleTime(0.833, -1);
    const sunset = sunAngleTime(0.833, 1);
    const isha = sunAngleTime(ishaAngle, 1);

    const cot = x => 1 / Math.tan(x);
    const acot = x => Math.atan(1 / x);
    const asrAngle = toDeg(acot(1 + cot(toRad(Math.abs(lat - d)))));
    const asr = sunAngleTime(asrAngle, 1);
    const maghrib = sunset + (3 / 60);

    return { fajr, sunrise, dhuhr, asr, maghrib, isha };
  }

  function formatTime(hoursFloat) {
    if (Number.isNaN(hoursFloat)) return '--:--';
    const totalMins = Math.round(fixHour(hoursFloat) * 60);
    const h24 = Math.floor(totalMins / 60) % 24;
    const m = totalMins % 60;
    const period = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
  }

  function getTimes(date = new Date(), location = { lat: 31.124, lng: 31.301, tz: 2 }) {
    const raw = computeDayTimes(date, location.lat, location.lng, location.tz);
    const toDateObj = h => {
      const totalMins = Math.round(fixHour(h) * 60);
      const d = new Date(date);
      d.setHours(Math.floor(totalMins / 60) % 24, totalMins % 60, 0, 0);
      return d;
    };
    return {
      raw,
      formatted: {
        Fajr: formatTime(raw.fajr),
        Sunrise: formatTime(raw.sunrise),
        Dhuhr: formatTime(raw.dhuhr),
        Asr: formatTime(raw.asr),
        Maghrib: formatTime(raw.maghrib),
        Isha: formatTime(raw.isha)
      },
      dates: {
        Fajr: toDateObj(raw.fajr),
        Dhuhr: toDateObj(raw.dhuhr),
        Asr: toDateObj(raw.asr),
        Maghrib: toDateObj(raw.maghrib),
        Isha: toDateObj(raw.isha)
      }
    };
  }

  return { getTimes };
})();
