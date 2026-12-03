import { now } from './sun.js';
// Typical conditions for the local hour. The vehicle profiles are scaled to their own
// peaks: they describe daily variation, not a count of vehicles at a particular corner.
// Midtown: MTA, Congestion Relief Zone Tolling First Evaluation Report (Jan 2026),
// figs. 2-4a and 2-5a, approximate October 2025 weekday/weekend curves in thousands.
const midweek = [11,6.8,5,5.1,10,17.5,30.2,35.2,36.5,34.8,31,28.8,28,28,28.8,29.8,29.8,29.7,29.5,29.2,28.5,25.2,25.5,23.5];
const weekend = [18,14,11,9,9,11,15,21,27,28,29,30,31,32,32,32,32,32,31,30,28,27,25,23];
// NYC DOT, New York City Screenline Traffic Flow 2016. Both directions together:
// the four Newtown Creek bridges, and the three Staten Island–NJ crossings.
const newtown = [5.7,4,3.4,3.5,6.4,11.6,13.2,13.5,12.3,11.4,11.2,11.5,11.9,12.4,13.3,13.2,13.4,12.8,11.6,11.2,10.2,9.8,9.2,7.8];
const island = [2141,1318,1091,1188,2300,5882,9392,10712,11199,9018,8284,7487,7856,7784,8399,9873,11207,12646,12490,9355,6641,5433,4475,3296];
// The Times Square Alliance identifies weekday noon–2 pm and 4–7 pm as the
// busiest footfall windows and 1–6 am and 10–11 am as quiet. These relative
// weights illustrate those windows, with a later start on weekends.
const footWeek = [.42,.27,.18,.13,.12,.15,.28,.43,.54,.46,.37,.65,.96,1,.8,.83,.96,1,.94,.85,.84,.78,.68,.55];
const footEnd = [.59,.45,.25,.16,.13,.13,.16,.22,.33,.48,.64,.78,.87,.94,.96,1,.97,.96,.94,.9,.85,.79,.73,.61];
const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const clock = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', weekday:'short', hour:'numeric', minute:'numeric', hourCycle:'h23'});
const offDay = day => day === 0 || day === 6;
const streetLevel = (day, hour) => (offDay(day) ? weekend[hour] : midweek[hour]) / 36.5;
const footLevel = (day, hour) => (offDay(day) ? footEnd : footWeek)[hour];
// Screenline counts describe weekdays. For weekends the commute peak gives way
// to the later measured Manhattan pattern, retaining a third of the local curve.
function outerLevel(day, hour, profile, peak) {
  const local = profile[hour] / peak;
  return offDay(day) ? .33 * local + .67 * weekend[hour] / 36.5 : local;
}
let cachedMinute, cached;
// The clock is the page's (sun.js now: the real time, or the debug `?time=` the light also follows).
export function cityActivity(date = now()) {
  const minuteKey = Math.floor(Number(date) / 60000);
  if (minuteKey === cachedMinute) return cached;
  const parts = Object.fromEntries(clock.formatToParts(date).map(p => [p.type, p.value]));
  const day = days.indexOf(parts.weekday), hour = Number(parts.hour), minute = Number(parts.minute);
  // A count for 8–9 am belongs at 8:30. Interpolate through midnight using
  // the adjacent day's profile as well, including Friday and Sunday nights.
  const centre = hour + minute/60 - .5, h0 = Math.floor(centre), mix = centre - h0;
  const interpolate = read => {
    const value = h => read((day + Math.floor(h / 24) + 7) % 7, (h + 24) % 24);
    return value(h0) * (1 - mix) + value(h0 + 1) * mix;
  };
  const vehicles = interpolate(streetLevel), pedestrians = interpolate(footLevel);
  const queens = interpolate((d,h) => outerLevel(d,h,newtown,13.5));
  const staten = interpolate((d,h) => outerLevel(d,h,island,12646));
  cachedMinute = minuteKey;
  return cached = {weekday:parts.weekday,hour,minute,vehicles,pedestrians,
    boroughs:{Manhattan:vehicles,Queens:queens,Brooklyn:queens,'Staten Island':staten,Bronx:(vehicles + queens)/2}};
}
