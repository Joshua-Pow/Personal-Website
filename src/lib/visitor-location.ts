import { getOrCreateVisitorId } from "@/lib/visitor-id";

export interface VisitorData {
  location: string;
  latitude: string;
  longitude: string;
}

export interface VisitorLocationResponse {
  currentLocation: string;
  previousLocation?: string;
  previousLatitude?: string;
  previousLongitude?: string;
}

export const visitorLocationQueryKey = ["visitor-location"] as const;

export async function fetchVisitorLocation() {
  const visitorId = getOrCreateVisitorId();

  const response = await fetch("/api/visitor-location", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ visitorId }),
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data: VisitorLocationResponse = await response.json();

  return data;
}

export function selectPreviousVisitor(data: VisitorLocationResponse) {
  const { previousLocation, previousLatitude, previousLongitude } = data;

  return previousLocation && previousLatitude && previousLongitude
    ? {
        location: previousLocation,
        latitude: previousLatitude,
        longitude: previousLongitude,
      }
    : undefined;
}
