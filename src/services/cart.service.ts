import { Cart, UserProfile } from "../types";
import { dishes } from "../config/data";
import { db } from "../config/database";

// Check whether a dish follows dietary preferences
function isDietAllowed(
  dish: any,
  diet: UserProfile["diet"]
): boolean {
  if (diet === "veg") {
    return dish.veg_type === "veg";
  }

  if (diet === "jain") {
    return dish.veg_type === "veg" && dish.jain_friendly === true;
  }

  if (diet === "eggetarian") {
    return dish.veg_type === "veg" || dish.veg_type === "egg";
  }

  return true;
}

// Save cart to SQLite
function saveCart(cart: Cart): void {
  db.prepare(`
    INSERT INTO carts (user_id, items)
    VALUES (?, ?)
    ON CONFLICT(user_id)
    DO UPDATE SET items = excluded.items
  `).run(cart.user_id, JSON.stringify(cart.items));
}

// Add a dish to a user's cart
export function addToCart(
  userId: string,
  dishId: string,
  quantity: number,
  profile: UserProfile
): Cart {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Quantity must be a positive whole number.");
  }

  const dish = dishes.find((d) => d.id === dishId);

  if (!dish) {
    throw new Error("Dish not found.");
  }

  if (!isDietAllowed(dish, profile.diet)) {
    throw new Error("This dish does not match your dietary preference.");
  }

  const dishAllergens = dish.allergens || [];

  const containsAllergen = dishAllergens.some(
    (allergen: string) =>
      profile.allergens.some(
        (userAllergen) =>
          userAllergen.toLowerCase() === allergen.toLowerCase()
      )
  );

  if (containsAllergen) {
    throw new Error("This dish contains an allergen from your profile.");
  }

  const cart = viewCart(userId);

  const existingItem = cart.items.find(
    (item) => item.dish_id === dishId
  );

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cart.items.push({ dish_id: dishId, quantity });
  }

  saveCart(cart);

  return cart;
}

// Change quantity of an existing cart item
export function updateCartQuantity(
  userId: string,
  dishId: string,
  quantity: number
): Cart {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Quantity must be at least 1.");
  }

  const cart = viewCart(userId);

  if (cart.items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const item = cart.items.find(
    (item) => item.dish_id === dishId
  );

  if (!item) {
    throw new Error("Dish not found in your cart.");
  }

  item.quantity = quantity;
  saveCart(cart);

  return cart;
}

// Remove a dish from a user's cart
export function removeFromCart(
  userId: string,
  dishId: string
): Cart {
  const cart = viewCart(userId);

  if (!cart.items.some((item) => item.dish_id === dishId)) {
    throw new Error("Dish not found in your cart.");
  }

  cart.items = cart.items.filter(
    (item) => item.dish_id !== dishId
  );

  saveCart(cart);

  return cart;
}

// View a user's cart
export function viewCart(userId: string): Cart {
  const row = db.prepare(
    "SELECT items FROM carts WHERE user_id = ?"
  ).get(userId) as { items: string } | undefined;

  return {
    user_id: userId,
    items: row ? JSON.parse(row.items) : []
  };
}

// Clear a user's cart after successful order
export function clearCart(userId: string): void {
  db.prepare(
    "DELETE FROM carts WHERE user_id = ?"
  ).run(userId);
}