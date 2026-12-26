import { restaurants, dishes } from "../config/data";
import { Restaurant, Dish } from "../types";

interface SearchFilters {
  city?: string;
  cuisine?: string;
  minRating?: number;
  maxPriceBand?: number;
}

// Search available restaurants
export function searchRestaurants(filters: SearchFilters = {}): Restaurant[] {
  return (restaurants as Restaurant[]).filter((restaurant) => {
    if (!restaurant.is_open) return false;

    if (
      filters.city &&
      restaurant.city.toLowerCase() !== filters.city.toLowerCase()
    ) {
      return false;
    }

    if (
      filters.cuisine &&
      !restaurant.cuisine.toLowerCase().includes(filters.cuisine.toLowerCase())
    ) {
      return false;
    }

    if (
      filters.minRating !== undefined &&
      restaurant.rating < filters.minRating
    ) {
      return false;
    }

    if (
      filters.maxPriceBand !== undefined &&
      restaurant.price_band > filters.maxPriceBand
    ) {
      return false;
    }

    return true;
  });
}

// Calculate distance between two locations using the Haversine formula
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const earthRadius = 6371;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
}

// Calculate delivery ETA for a dish
export function calculateDeliveryEta(
  dishId: string,
  userLat: number,
  userLng: number
) {
  const dish = (dishes as Dish[]).find((d) => d.id === dishId);

  if (!dish) {
    throw new Error("Dish not found.");
  }

  const restaurant = (restaurants as Restaurant[]).find(
    (r) => r.id === dish.restaurant_id
  );

  if (!restaurant) {
    throw new Error("Restaurant not found.");
  }

  const distance = calculateDistance(
    restaurant.lat,
    restaurant.lng,
    userLat,
    userLng
  );

  // Assume an average delivery speed of 25 km/h
  const travelMinutes = Math.ceil((distance / 25) * 60);

  const totalEta = dish.prep_minutes + travelMinutes;

  return {
    dish_id: dish.id,
    restaurant_id: restaurant.id,
    distance_km: Number(distance.toFixed(2)),
    preparation_minutes: dish.prep_minutes,
    travel_minutes: travelMinutes,
    estimated_delivery_minutes: totalEta
  };
}