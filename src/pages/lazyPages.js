import { lazy } from 'react'

// Code splitting: each page is its own chunk, loaded the first time it is visited.
// (Leaflet is only downloaded when someone opens /map.)
// Tests swap this module for eager imports (see src/test/setup.js), so they stay synchronous.
export const About = lazy(() => import('./About'))
export const Auth = lazy(() => import('./Auth'))
export const Calendar = lazy(() => import('./Calendar'))
export const Dashboard = lazy(() => import('./Dashboard'))
export const Discover = lazy(() => import('./Discover'))
export const EventDetails = lazy(() => import('./EventDetails'))
export const Home = lazy(() => import('./Home'))
export const MapPage = lazy(() => import('./Map'))
export const NotFound = lazy(() => import('./NotFound'))
export const Register = lazy(() => import('./Register'))
export const TicketPage = lazy(() => import('./TicketPage'))
export const CheckIn = lazy(() => import('./CheckIn'))
export const Organizer = lazy(() => import('./Organizer'))
