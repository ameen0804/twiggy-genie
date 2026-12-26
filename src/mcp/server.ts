import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { searchRestaurants } from "../services/restaurant.service";
import { getMenu } from "../services/menu.service";
import {
  addToCart,
  viewCart,
  clearCart,
  updateCartQuantity,
  removeFromCart
} from "../services/cart.service";

import {
  previewOrder,
  placeOrder,
  getOrder,
  cancelOrder
} from "../services/order.service";

import { getUserProfile } from "../services/auth.service";

import {
  createConfirmation,
  verifyConfirmation,
  confirmHighValueOrder
} from "../services/confirmation.service";

import { dishes, restaurants } from "../config/data";

// Create an MCP server for one authenticated user
export function createTwiggyMcpServer(userId: string) {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0"
  });

  // 1. Search restaurants
  server.tool(
    "search_restaurants",
"Search the real restaurant database. Always provide the user's city when known. Vegetarian, vegan, Jain, eggetarian, and non-vegetarian are dietary preferences, NOT cuisine categories. Do not put dietary preferences in the cuisine field. Use cuisine only for categories such as South Indian, North Indian, Chinese, Street Food, or Italian. Return actual matching restaurants from the database. Never ask for a city if it is already provided.",    {
      city: z.string().optional(),
      cuisine: z.string().optional(),
      minRating: z.number().optional(),
      maxPriceBand: z.number().optional()
    },
    async (filters) => {
      const result = searchRestaurants(filters);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 2. Get a restaurant's menu
  server.tool(
    "get_menu",
    "Get all dishes available at a restaurant.",
    {
      restaurantId: z.string()
    },
    async ({ restaurantId }) => {
      const result = getMenu(restaurantId);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 3. Add a dish to the user's cart
  server.tool(
    "add_to_cart",
    "Add a dish to the cart after checking dietary and allergen restrictions.",
    {
      dishId: z.string(),
      quantity: z.number().int().positive()
    },
    async ({ dishId, quantity }) => {
      const profile = getUserProfile(userId);
      if (!profile) throw new Error("User profile not found.");

      const result = addToCart(userId, dishId, quantity, profile);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 4. View the user's cart
  server.tool(
    "view_cart",
    "View the authenticated user's cart.",
    {},
    async () => {
      const result = viewCart(userId);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 5. Update the quantity of an item in the user's cart
  server.tool(
    "update_cart_item",
    "Change the quantity of a dish already in the user's cart.",
    {
      dishId: z.string(),
      quantity: z.number().int().positive()
    },
    async ({ dishId, quantity }) => {
      const result = updateCartQuantity(userId, dishId, quantity);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 6. Remove an item from the user's cart
  server.tool(
    "remove_from_cart",
    "Remove a dish from the authenticated user's cart.",
    {
      dishId: z.string()
    },
    async ({ dishId }) => {
      const result = removeFromCart(userId, dishId);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }]
      };
    }
  );

  // 5. Preview the order and create a confirmation ID
  server.tool(
    "preview_order",
    "Preview the cart and generate a confirmation ID. Always show the preview to the user and wait for their approval.",
    {},
    async () => {
      const cart = viewCart(userId);
      if (cart.items.length === 0) throw new Error("Your cart is empty.");

      const result = previewOrder(cart);
      const confirmationId = createConfirmation(
        userId,
        cart,
        result.requires_extra_confirmation
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            order: result,
            confirmation_id: confirmationId,
            requires_extra_confirmation: result.requires_extra_confirmation,
            expires_in_seconds: 300
          })
        }]
      };
    }
  );

  // 6. Record additional confirmation for orders above ₹2,000
  server.tool(
    "confirm_high_value_order",
    "Record the user's additional approval for an order above ₹2,000. Only call this after the user explicitly agrees.",
    {
      confirmationId: z.string()
    },
    async ({ confirmationId }) => {
      const cart = viewCart(userId);
      const confirmed = confirmHighValueOrder(
        confirmationId,
        userId,
        cart
      );

      if (!confirmed) {
        throw new Error("Additional confirmation failed. Please preview the cart again.");
      }

      return {
        content: [{ type: "text", text: "Additional order confirmation recorded." }]
      };
    }
  );

  // 7. Place an order after verifying the confirmation ID
  server.tool(
    "place_order",
    "Place an order only after the user explicitly approves the preview. Orders above ₹2,000 also require additional confirmation.",
    {
      confirmationId: z.string()
    },
    async ({ confirmationId }) => {
      const cart = viewCart(userId);
      if (cart.items.length === 0) throw new Error("Your cart is empty.");

      for (const item of cart.items) {
        const dish = dishes.find((d) => d.id === item.dish_id);
        if (!dish) throw new Error("Dish not found.");

        const restaurant = restaurants.find(
          (r) => r.id === dish.restaurant_id
        );

        if (!restaurant || !restaurant.is_open) {
          throw new Error("A restaurant in your cart is closed and cannot accept orders.");
        }
      }

      const valid = verifyConfirmation(confirmationId, userId, cart);
      if (!valid) {
        throw new Error("Confirmation is invalid, expired, or requires additional approval.");
      }

      const order = placeOrder(userId, cart);
      clearCart(userId);

      return {
        content: [{ type: "text", text: JSON.stringify(order) }]
      };
    }
  );

  // 8. Track an order
  server.tool(
    "track_order",
    "Check the status of an order belonging to the authenticated user.",
    {
      orderId: z.string()
    },
    async ({ orderId }) => {
      const order = getOrder(orderId);
      if (!order || order.user_id !== userId) {
        throw new Error("Order not found.");
      }

      return {
        content: [{ type: "text", text: JSON.stringify(order) }]
      };
    }
  );

  // 9. Cancel an order
  server.tool(
    "cancel_order",
    "Cancel an order belonging to the authenticated user, if preparation has not started.",
    {
      orderId: z.string()
    },
    async ({ orderId }) => {
      const order = getOrder(orderId);

      if (!order || order.user_id !== userId) {
        throw new Error("Order not found.");
      }

      const cancelledOrder = cancelOrder(orderId);

      return {
        content: [{ type: "text", text: JSON.stringify(cancelledOrder) }]
      };
    }
  );

  return server;
}