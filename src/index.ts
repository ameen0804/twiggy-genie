import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { searchRestaurants } from "./services/restaurant.service";
import { getMenu } from "./services/menu.service";
import {
  addToCart,
  viewCart,
  clearCart,
  updateCartQuantity,
  removeFromCart
} from "./services/cart.service";
import { dishes, restaurants } from "./config/data";
import {
  previewOrder,
  placeOrder,
  getOrder,
  getUserOrders,
  cancelOrder,
  updateOrderStatus
} from "./services/order.service";import {
  createConfirmation,
  verifyConfirmation,
  confirmHighValueOrder
} from "./services/confirmation.service";
import {
  registerUser,
  loginUser,
  authenticateToken,
  getUserProfile
} from "./services/auth.service";
import { authMiddleware } from "./middleware/auth.middleware";
import crypto from "crypto";
import { createTwiggyMcpServer } from "./mcp/server";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { generateGenieReply } from "./services/ai.service";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "success",
    message: "Twiggy Genie API is running!"
  });
});

// Register a new user
app.post("/api/auth/register", (req, res) => {
  try {
    const { email, password, profile } = req.body;

    if (!email || !password || !profile) {
      return res.status(400).json({
        error: "Email, password, and profile are required."
      });
    }

    const user = registerUser(email, password, profile);

    res.status(201).json({
      message: "User registered successfully!",
      user
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message
    });
  }
});

// Create a fresh evaluation user and return an authentication token
app.post("/api/eval/token", (req, res) => {
  try {
    const { profile } = req.body;

    if (!profile) {
      return res.status(400).json({
        error: "User profile is required."
      });
    }

    const email = `eval-${crypto.randomUUID()}@twiggy.local`;
    const password = crypto.randomBytes(16).toString("hex");

    const user = registerUser(email, password, profile);

    res.json({
      message: "Evaluation token generated successfully!",
      user_id: user.id,
      token: user.token,
      profile: user.profile
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message
    });
  }
});

// Log in an existing user
app.post("/api/auth/login", (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Email and password are required."
      });
    }

    const user = loginUser(email, password);

    res.json({
      message: "Login successful!",
      user
    });
  } catch (error: any) {
    res.status(401).json({
      error: error.message
    });
  }
});

// Chat with Twiggy Genie using Gemini
app.post("/api/chat", authMiddleware, async (req, res) => {
  try {
    const { message, history } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "A message is required."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (item: any) =>
              (item.role === "user" || item.role === "assistant") &&
              typeof item.content === "string"
          )
          .slice(-10)
      : [];

    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

const userId = res.locals.userId;
const profile = getUserProfile(userId);

if (!profile) {
  return res.status(404).json({
    error: "User profile not found."
  });
}


if (!token) {
  return res.status(401).json({
    error: "Authentication token is required."
  });
}

const reply = await generateGenieReply(
  message.trim(),
  safeHistory,
  token,
  profile
);

    res.json({ reply });
  } catch (error: any) {
    console.error("Gemini chat error:", error);

    res.status(500).json({
      error: "Twiggy Genie could not generate a reply. Please try again."
    });
  }
});

// Search restaurants
app.get("/api/restaurants", (req, res) => {
  const { city, cuisine, minRating, maxPriceBand } = req.query;

  const results = searchRestaurants({
    city: city as string,
    cuisine: cuisine as string,
    minRating: minRating ? Number(minRating) : undefined,
    maxPriceBand: maxPriceBand ? Number(maxPriceBand) : undefined
  });

  res.json({
    count: results.length,
    restaurants: results
  });
});

// Get restaurant menu
app.get("/api/restaurants/:id/menu", (req, res) => {
  const restaurantId = String(req.params.id);
  const menu = getMenu(restaurantId);

  res.json({
    restaurant_id: restaurantId,
    count: menu.length,
    menu
  });
});

// Add dish to the authenticated user's cart
app.post("/api/cart/add", authMiddleware, (req, res) => {
  try {
    const userId = res.locals.userId;
    const { dishId, quantity } = req.body;

    if (!dishId || !Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({
        error: "Valid dishId and quantity are required."
      });
    }

    const profile = getUserProfile(userId);

    if (!profile) {
      return res.status(404).json({
        error: "User profile not found."
      });
    }

    const cart = addToCart(userId, dishId, quantity, profile);

    res.json({
      message: "Dish added to cart successfully!",
      cart
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message
    });
  }
});

// View the authenticated user's cart with full dish details
app.get("/api/cart", authMiddleware, (req, res) => {
  const userId = res.locals.userId;
  const cart = viewCart(userId);

  const detailedItems = cart.items.map((item) => {
    const dish = dishes.find((d) => d.id === item.dish_id);

    return {
      ...item,
      name: dish?.name ?? item.dish_id,
      price: dish?.price ?? 0,
      veg_type: dish?.veg_type ?? "unknown",
      allergens: dish?.allergens ?? [],
      jain_friendly: dish?.jain_friendly ?? false,
      subtotal: (dish?.price ?? 0) * item.quantity
    };
  });

  res.json({
    message: "Cart retrieved successfully!",
    cart: {
      ...cart,
      items: detailedItems
    }
  });
});

// Update the quantity of an item in the authenticated user's cart
app.put("/api/cart/update", authMiddleware, (req, res) => {
  try {
    const userId = res.locals.userId;
    const { dishId, quantity } = req.body;

    if (!dishId || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        error: "Valid dishId and quantity (at least 1) are required."
      });
    }

    const cart = updateCartQuantity(userId, dishId, quantity);

    res.json({
      message: "Cart quantity updated successfully!",
      cart
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message
    });
  }
});

// Remove an item from the authenticated user's cart
app.delete("/api/cart/:dishId", authMiddleware, (req, res) => {
  try {
    const userId = res.locals.userId;
    const dishId = String(req.params.dishId);

    const cart = removeFromCart(userId, dishId);

    res.json({
      message: "Dish removed from cart successfully!",
      cart
    });
  } catch (error: any) {
    res.status(400).json({
      error: error.message
    });
  }
});

// Preview an order before placing it
app.get("/api/orders/preview", authMiddleware, (req, res) => {
  const userId = res.locals.userId;
  const cart = viewCart(userId);

  if (cart.items.length === 0) {
    return res.status(400).json({
      error: "Your cart is empty."
    });
  }

  const preview = previewOrder(cart);

  const confirmationId = createConfirmation(
    userId,
    cart,
    preview.requires_extra_confirmation
  );

  res.json({
    message: "Order preview generated successfully!",
    order: preview,
    confirmation_id: confirmationId,
    requires_extra_confirmation: preview.requires_extra_confirmation,
    expires_in_seconds: 300
  });
});

// Confirm a high-value order
app.post("/api/orders/confirm-high-value", authMiddleware, (req, res) => {
  const userId = res.locals.userId;
  const { confirmationId } = req.body;

  if (!confirmationId) {
    return res.status(400).json({
      error: "Confirmation ID is required."
    });
  }

  const cart = viewCart(userId);

  if (cart.items.length === 0) {
    return res.status(400).json({
      error: "Your cart is empty."
    });
  }

  const confirmed = confirmHighValueOrder(
    confirmationId,
    userId,
    cart
  );

  if (!confirmed) {
    return res.status(403).json({
      error: "Invalid confirmation or this order does not require extra confirmation."
    });
  }

  res.json({
    message: "High-value order confirmed successfully!"
  });
});

// Place order after confirmation
app.post("/api/orders/place", authMiddleware, (req, res) => {
  const userId = res.locals.userId;
  const { confirmationId } = req.body;

  if (!confirmationId) {
    return res.status(400).json({
      error: "Confirmation ID is required."
    });
  }

  const cart = viewCart(userId);

  if (cart.items.length === 0) {
    return res.status(400).json({
      error: "Your cart is empty."
    });
  }

  // Prevent orders from closed restaurants
  for (const item of cart.items) {
    const dish = dishes.find((d) => d.id === item.dish_id);

    if (!dish) {
      return res.status(404).json({
        error: "Dish not found."
      });
    }

    const restaurant = restaurants.find(
      (r) => r.id === dish.restaurant_id
    );

    if (!restaurant || !restaurant.is_open) {
      return res.status(403).json({
        error: "This restaurant is closed and cannot accept orders."
      });
    }
  }

  const preview = previewOrder(cart);
  const isValid = verifyConfirmation(confirmationId, userId, cart);

  if (!isValid) {
    return res.status(403).json({
      error: preview.requires_extra_confirmation
        ? "This order exceeds ₹2,000 or requires additional confirmation. Please confirm the order first."
        : "Invalid or expired confirmation ID."
    });
  }

  const order = placeOrder(userId, cart);
  clearCart(userId);

  res.json({
    message: "Order placed successfully!",
    order
  });
});

// Retrieve order history for the authenticated user
app.get("/api/orders", authMiddleware, (req, res) => {
  const userId = res.locals.userId;
  const userOrders = getUserOrders(userId);

  res.json({
    message: "Order history retrieved successfully!",
    count: userOrders.length,
    orders: userOrders
  });
});

// Track an order
app.get("/api/orders/:orderId", authMiddleware, (req, res) => {
  const orderId = String(req.params.orderId);
  const order = getOrder(orderId);

  if (!order) {
    return res.status(404).json({
      error: "Order not found."
    });
  }

  if (order.user_id !== res.locals.userId) {
    return res.status(403).json({
      error: "You cannot access another user's order."
    });
  }

  res.json({
    message: "Order retrieved successfully!",
    order
  });
});

// Update an order's status
app.post("/api/orders/:orderId/advance", authMiddleware, (req, res) => {
  const orderId = String(req.params.orderId);
  const order = getOrder(orderId);

  if (!order) {
    return res.status(404).json({
      error: "Order not found."
    });
  }

  if (order.user_id !== res.locals.userId) {
    return res.status(403).json({
      error: "You cannot update another user's order."
    });
  }

  const updatedOrder = updateOrderStatus(orderId);

  res.json({
    message: "Order status updated successfully!",
    order: updatedOrder
  });
});

// MCP endpoint: connect authenticated users to Twiggy's tools
app.post("/mcp", authMiddleware, async (req, res) => {
  try {
    const userId = res.locals.userId;

    const mcpServer = createTwiggyMcpServer(userId);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    await mcpServer.connect(transport);

    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "MCP server encountered an error."
      });
    }
  }
});

app.listen(PORT, () => {
  console.log(`Twiggy Genie API running on port ${PORT}`);
});