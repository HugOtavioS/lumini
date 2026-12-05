import * as Location from 'expo-location';

// Coordenadas da instalação para a busca de HSP (RF03, subfluxo 2.2).
// Ordem: GPS do aparelho (o técnico está no local) → geocodificação da
// cidade/UF. Se o GPS estiver longe da cidade informada (cadastro feito no
// escritório, por exemplo), vale a cidade. Nunca lança erro.

const FAR_FROM_CITY_KM = 50;
const GPS_TIMEOUT_MS = 6000;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

function distanceKm(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function fromGps(): Promise<Coordinates | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    const position = last ?? (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), GPS_TIMEOUT_MS));
    return position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : null;
  } catch {
    return null;
  }
}

async function fromCity(city: string, state: string): Promise<Coordinates | null> {
  try {
    const results = await withTimeout(Location.geocodeAsync(`${city}, ${state}, Brasil`), GPS_TIMEOUT_MS);
    const first = results?.[0];
    return first ? { latitude: first.latitude, longitude: first.longitude } : null;
  } catch {
    // Geocodificação indisponível (web, sem rede ou sem serviço no aparelho).
    return null;
  }
}

export async function locateInstallation(city: string, state: string): Promise<Coordinates | null> {
  const [gps, cityPoint] = await Promise.all([fromGps(), fromCity(city, state)]);
  if (gps && cityPoint && distanceKm(gps, cityPoint) > FAR_FROM_CITY_KM) return cityPoint;
  return gps ?? cityPoint;
}
