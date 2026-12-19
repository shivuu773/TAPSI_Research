export type Label = 'Safe' | 'Unsafe';

export type YearChoice = number | null; // null = average of all years

export interface Location {
  location_id: string;
  name: string;
  city?: string | null;
  state?: string | null;
  zone?: string | null;
  place_type?: string | null;
  latitude: number;
  longitude: number;
}

export interface Inputs {
  rainfall_mm: number;
  temperature_c: number;
  humidity_percent: number;
  landslide_risk: number;
  crime_rate: number;
  tourist_density: number;
}

export interface Point {
  location_id: string;
  latitude: number;
  longitude: number;
  score: number;
  label: Label;
}

export interface Detail {
  location_id: string;
  score: number;
  label: Label;
  inputs: Inputs;
  disclaimer: string;
}

export interface Importance {
  feature: string;
  value: number;
}

export interface Meta {
  threshold: number;
  years: number[];
  sample: boolean;
  source: string;
}

export type Channel = 'sms' | 'email';

export interface User {
  id: string;
  channel: Channel;
  identifier_masked: string;
  created_at: string;
}