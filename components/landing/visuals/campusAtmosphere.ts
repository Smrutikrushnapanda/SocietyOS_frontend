export type Daylight = 'morning' | 'day' | 'evening' | 'night';
export type Season = 'spring' | 'summer' | 'monsoon' | 'autumn' | 'winter';
export type DaylightChoice = Daylight | 'auto';
export type SeasonChoice = Season | 'auto';

export const daylightOptions: Daylight[] = ['morning','day','evening','night'];
export const seasonOptions: Season[] = ['spring','summer','monsoon','autumn','winter'];
export const labels: Record<Daylight | Season, string> = {
  morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night',
  spring: 'Spring', summer: 'Summer', monsoon: 'Monsoon', autumn: 'Autumn', winter: 'Winter',
};
export function getCampusClock(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',month:'numeric',hour:'numeric',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const month = Number(parts.find(part => part.type === 'month')?.value);
  const hour = Number(parts.find(part => part.type === 'hour')?.value);
  const minute = Number(parts.find(part => part.type === 'minute')?.value);
  const daylight: Daylight = hour >= 5 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'evening' : 'night';
  const season: Season = month === 12 || month <= 2 ? 'winter' : month === 3 ? 'spring' : month <= 5 ? 'summer' : month <= 9 ? 'monsoon' : 'autumn';
  return {month, hour, minute, daylight, season};
}
export const lightPresets = {
  morning: {ambient:1.45, sun:2.55, sunColor:'#ffd7a1', hemi:'#d4e8ff', ground:'#727e72', position:[-10,7,7] as [number,number,number], fog:'#d9e5df'},
  day: {ambient:1.55,sun:2.65,sunColor:'#fff3d9',hemi:'#d2eaff',ground:'#809183',position:[-5,15,8] as [number,number,number],fog:'#dbe9e6'},
  evening: {ambient:.85,sun:2.3,sunColor:'#ffb174',hemi:'#b2c6fa',ground:'#77636c',position:[9,5,5] as [number,number,number],fog:'#c3b1b0'},
  night: {ambient:.46,sun:.36,sunColor:'#9dbdff',hemi:'#789be3',ground:'#48516a',position:[-8,10,4] as [number,number,number],fog:'#283e57'},
};
export const seasonColors: Record<Season,string> = {spring:'#4d8f52',summer:'#66884a',monsoon:'#376d4e',autumn:'#9b8550',winter:'#627c70'};
