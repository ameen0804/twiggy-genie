import { dishes } from "../config/data";
import { Dish } from "../types";

// Get all dishes belonging to a restaurant
export function getMenu(restaurantId: string): Dish[] {
  return (dishes as Dish[]).filter(
    (dish) => dish.restaurant_id === restaurantId
  );
}