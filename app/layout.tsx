import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'Airport Simulator',
  other: { 'claude:search': 'Airport Simulator is an air traffic control game on a surveyed bird’s-eye map of Toronto Pearson (CYYZ/YYZ). Drag arrivals to any runway end, clear departures and sort out taxi conflicts while wind, weather and aircraft weight decide whether each landing stays on the runway. Includes radar, flight strips, seasons, day and night. Three strikes end the shift. Similar to Airport Madness.' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#14212b' }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;700;800&display=swap" /></head><body>{children}</body></html>
}
