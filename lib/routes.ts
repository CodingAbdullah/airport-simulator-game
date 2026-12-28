/** Real city pairs flown at Pearson, plus the Sunwing, DHL and UPS flights kept by request. */
export type City = { code: string; name: string; lat: number; lon: number; tz: number; air: string[] }
const c = (code: string, name: string, lat: number, lon: number, tz: number, air: string): City => ({ code, name, lat, lon, tz, air: air.split(' ') })
export const CITIES: City[] = [
  c('YVR', 'Vancouver', 49.2, -123.2, -3, 'ACA WJA FLE POE CJT'), c('YYC', 'Calgary', 51.1, -114, -2, 'ACA WJA FLE POE'), c('YEG', 'Edmonton', 53.3, -113.6, -2, 'ACA WJA POE FDX'), c('YWG', 'Winnipeg', 49.9, -97.2, -1, 'ACA WJA FLE POE CJT'),
  c('YUL', 'Montréal', 45.5, -73.7, 0, 'ACA JZA WJA POE TSC'), c('YOW', 'Ottawa', 45.3, -75.7, 0, 'ACA WJA POE'), c('YHZ', 'Halifax', 44.9, -63.5, 1, 'ACA WJA POE FLE CJT'), c('YYT', "St. John's", 47.6, -52.7, 1.5, 'ACA ROU POE FLE'), c('YQB', 'Québec City', 46.8, -71.4, 0, 'ACA POE'),
  c('YQT', 'Thunder Bay', 48.4, -89.3, 0, 'ACA POE'), c('YTS', 'Timmins', 48.6, -81.4, 0, 'JZA'), c('YSB', 'Sudbury', 46.6, -80.8, 0, 'JZA'), c('YAM', 'Sault Ste. Marie', 46.5, -84.5, 0, 'JZA'), c('YQG', 'Windsor', 42.3, -83, 0, 'JZA'),
  c('LGA', 'New York', 40.8, -73.9, 0, 'ACA JZA AAL POE'), c('EWR', 'Newark', 40.7, -74.2, 0, 'ACA JZA'), c('BOS', 'Boston', 42.4, -71, 0, 'ACA JZA POE'), c('ORD', 'Chicago', 42, -87.9, -1, 'ACA UAL AAL'), c('ATL', 'Atlanta', 33.6, -84.4, 0, 'DAL JZA'), c('CLT', 'Charlotte', 35.2, -80.9, 0, 'AAL JZA'),
  c('DCA', 'Washington', 38.9, -77, 0, 'JZA AAL'), c('MIA', 'Miami', 25.8, -80.3, 0, 'ACA ROU AAL'), c('MCO', 'Orlando', 28.4, -81.3, 0, 'ROU WJA POE'), c('DFW', 'Dallas', 32.9, -97, -1, 'ACA AAL'), c('IAH', 'Houston', 30, -95.3, -1, 'ACA UAL'), c('DEN', 'Denver', 39.9, -104.7, -2, 'ACA UAL'),
  c('LAX', 'Los Angeles', 33.9, -118.4, -3, 'ACA POE'), c('SFO', 'San Francisco', 37.6, -122.4, -3, 'ACA UAL POE'), c('LAS', 'Las Vegas', 36.1, -115.2, -3, 'ACA ROU POE'), c('MSP', 'Minneapolis', 44.9, -93.2, -1, 'JZA SCX'), c('DTW', 'Detroit', 42.2, -83.4, 0, 'JZA'),
  c('CUN', 'Cancún', 21, -86.9, 0, 'ACA ROU WJA TSC SWG FLE'), c('PUJ', 'Punta Cana', 18.6, -68.4, 1, 'ROU WJA TSC SWG DWI'), c('MBJ', 'Montego Bay', 18.5, -77.9, 0, 'ACA WJA TSC SWG'), c('BGI', 'Barbados', 13.1, -59.5, 1, 'ACA WJA'), c('VRA', 'Varadero', 23, -81.4, 0, 'SWG'), c('MEX', 'Mexico City', 19.4, -99.1, -1, 'ACA FLE CGN AMX'),
  c('BOG', 'Bogotá', 4.7, -74.1, 0, 'ACA CGN AVA'), c('GRU', 'São Paulo', -23.4, -46.5, 2, 'ACA'), c('LIM', 'Lima', -12, -77.1, 0, 'TSC CGN'),
  c('LHR', 'London', 51.5, -0.5, 5, 'ACA BAW VIR'), c('LGW', 'London Gatwick', 51.1, -0.2, 5, 'TSC'), c('CDG', 'Paris', 49, 2.6, 6, 'ACA AFR TSC'), c('FRA', 'Frankfurt', 50, 8.6, 6, 'ACA DLH CFG'), c('AMS', 'Amsterdam', 52.3, 4.8, 6, 'ACA KLM'), c('LIS', 'Lisbon', 38.8, -9.1, 5, 'ACA TSC TAP'), c('DUB', 'Dublin', 53.4, -6.3, 5, 'ACA EIN'), c('ZRH', 'Zurich', 47.5, 8.6, 6, 'ACA SWR'), c('IST', 'Istanbul', 41.3, 28.7, 8, 'THY TSC'),
  c('DXB', 'Dubai', 25.3, 55.4, 9, 'UAE'), c('DEL', 'Delhi', 28.6, 77.1, 10.5, 'AIC ACA'), c('HKG', 'Hong Kong', 22.3, 113.9, 13, 'CPA'), c('ICN', 'Seoul', 37.5, 126.4, 14, 'KAL ACA'), c('HND', 'Tokyo', 35.6, 139.8, 14, 'ACA'),
  c('DOH', 'Doha', 25.3, 51.6, 8, 'QTR'), c('AUH', 'Abu Dhabi', 24.4, 54.7, 9, 'ETD'), c('ADD', 'Addis Ababa', 9, 38.8, 8, 'ETH'), c('CAI', 'Cairo', 30.1, 31.4, 7, 'MSR'), c('JED', 'Jeddah', 21.7, 39.2, 8, 'SVA'), c('TPE', 'Taipei', 25.1, 121.2, 13, 'EVA CAL'), c('MNL', 'Manila', 14.5, 121, 13, 'PAL'), c('PEK', 'Beijing', 40.1, 116.6, 13, 'CCA CHH'),
  c('WAW', 'Warsaw', 52.2, 21, 6, 'LOT'), c('CPH', 'Copenhagen', 55.6, 12.7, 6, 'SAS ACA'), c('KEF', 'Reykjavík', 64, -22.6, 5, 'ICE'), c('PTY', 'Panama City', 9.1, -79.4, 0, 'CMP'), c('POS', 'Port of Spain', 10.6, -61.3, 1, 'BWA ACA'), c('KIN', 'Kingston', 17.9, -76.8, 0, 'BWA WJA FLE ROU'), c('GEO', 'Georgetown', 6.5, -58.3, 1, 'BWA'),
  c('SEA', 'Seattle', 47.4, -122.3, -3, 'ASA ACA'), c('YXY', 'Whitehorse', 60.7, -135.1, -2, 'ANT'), c('BEG', 'Belgrade', 44.8, 20.3, 6, 'ASL'), c('PDL', 'Ponta Delgada', 37.7, -25.7, 4, 'RZO'), c('BDA', 'Bermuda', 32.4, -64.7, 1, 'BMA ROU'), c('DAC', 'Dhaka', 23.8, 90.4, 11, 'BBC'), c('PVG', 'Shanghai', 31.1, 121.8, 13, 'CES ACA'), c('CAN', 'Guangzhou', 23.4, 113.3, 13, 'CSN'),
  c('HEL', 'Helsinki', 60.3, 25, 7, 'FIN'), c('MAD', 'Madrid', 40.5, -3.6, 6, 'IBE'), c('FCO', 'Rome', 41.8, 12.2, 6, 'ITY ACA TSC'), c('LHE', 'Lahore', 31.5, 74.4, 10, 'PIA'), c('CMN', 'Casablanca', 33.4, -7.6, 6, 'RAM'), c('AMM', 'Amman', 31.7, 36, 8, 'RJA'),
  c('MEM', 'Memphis', 35, -90, -1, 'FDX'), c('SDF', 'Louisville', 38.2, -85.7, 0, 'UPS'), c('CVG', 'Cincinnati', 39, -84.7, 0, 'DHL'), c('YTR', 'Trenton', 44.1, -77.5, 0, 'CFC'),
]
const rad = Math.PI / 180, LA = 43.6767, LO = -79.63
/** Great-circle direction from Pearson, true degrees, and distance in km. */
export function bearing(city: City) {
  const a = LA * rad, b = city.lat * rad, d = (city.lon - LO) * rad
  const deg = (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / rad + 360) % 360
  return { deg, km: 6371 * Math.acos(Math.min(1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d))) }
}
const LONG = new Set(['A330', 'B787', 'B777', 'A380', 'B747', 'C17']), SHORT = new Set(['Q400', 'C208'])
/** Cities an airline and type could sensibly fly. */
export const citiesFor = (airline: string, type: string) => {
  const fit = CITIES.filter((q) => { if (!q.air.includes(airline)) return false; const { km } = bearing(q); return SHORT.has(type) ? km < 1300 : LONG.has(type) ? km > 2400 || airline === 'CFC' : km < 5800 })
  return fit.length ? fit : CITIES.filter((q) => q.air.includes(airline))
}
export const side = (deg: number) => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(deg / 45) % 8]

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
/** Nearest of the 16 compass points. */
export const point = (deg: number) => POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]
