import { useEffect, useState } from "react";
import {
  Send,
  ShoppingBag,
  Sparkles,
  Utensils,
  Plus,
  MapPin,
  Bot,
  User,
  CheckCircle,
  Search,
} from "lucide-react";

type Message = {
  role: "assistant" | "user";
  content: string;
};

type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  price_band: number;
  description: string;
};

type Dish = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  price: number;
  allergens: string[];
  prep_minutes: number;
};

type CartItem = {
  dish_id: string;
  quantity: number;
};

type Cart = {
  user_id: string;
  items: CartItem[];
};

type Preview = {
  order: {
    items: {
      dish_id: string;
      name: string;
      quantity: number;
      price: number;
      subtotal: number;
    }[];
    total: number;
    requires_extra_confirmation: boolean;
    warning: string | null;
  };
  confirmation_id: string;
  requires_extra_confirmation: boolean;
};

const API = import.meta.env.VITE_API_URL || "";

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hey there! 👋 I'm Twiggy Genie. Tell me what you're craving, and I'll find real restaurants and dishes for you!",
    },
  ]);

  const [input, setInput] = useState("");
const [token, setToken] = useState(
  () => localStorage.getItem("twiggy_token") || ""
);
const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<Dish[]>([]);
  const [cart, setCart] = useState<Cart | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");
  const [trackingOrderId, setTrackingOrderId] = useState("");
  const [orderHistory, setOrderHistory] = useState<any[]>([]);

  const cartCount =
    cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  const cartTotal =
    preview?.order.total ??
    0;

  async function request(
    path: string,
    options: RequestInit = {},
    authenticated = false
  ) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string> || {}),
    };

    if (authenticated && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    return data;
  }

  async function refreshCart() {
    if (!token) return;

    const data = await request("/api/cart", {}, true);
    setCart(data.cart);
  }

async function handleAuth() {
  try {
    setBusy(true);
    setError("");

    const endpoint =
      authMode === "signup"
        ? "/api/auth/register"
        : "/api/auth/login";

    const body =
      authMode === "signup"
        ? {
            email,
            password,
            profile: {
              diet: "veg",
              allergens: [],
              city: "Bengaluru",
              budget: 500,
            },
          }
        : { email, password };

    const data = await request(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });

    const newToken = data.user.token;

    localStorage.setItem("twiggy_token", newToken);
    setToken(newToken);

    const cartData = await request("/api/cart", {
      headers: {
        Authorization: `Bearer ${newToken}`,
      },
    });

    setCart(cartData.cart);
    setEmail("");
    setPassword("");

    addMessage(
      "assistant",
      authMode === "signup"
        ? "Your Twiggy Genie account has been created successfully! 🎉"
        : "Welcome back! You're successfully logged in. 👋"
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Authentication failed."
    );
  } finally {
    setBusy(false);
  }
}

  useEffect(() => {
  async function initialize() {
    const savedToken = localStorage.getItem("twiggy_token");

    if (!savedToken) {
      setToken("");
      return;
    }

    try {
      setToken(savedToken);

      const cartData = await request("/api/cart", {
        headers: {
          Authorization: `Bearer ${savedToken}`,
        },
      });

      setCart(cartData.cart);
    } catch (err) {
      localStorage.removeItem("twiggy_token");
      setToken("");
    }
  }

  initialize();
}, []);

  function addMessage(role: "assistant" | "user", content: string) {
    setMessages((previous) => [...previous, { role, content }]);
  }

  async function searchFood(text: string) {
    const lower = text.toLowerCase();

    const cuisine =
      lower.includes("south indian") || lower.includes("idli")
        ? "South Indian"
        : lower.includes("north indian")
        ? "North Indian"
        : lower.includes("chinese")
        ? "Chinese"
        : lower.includes("pizza")
        ? "Pizza"
        : undefined;

    const data = await request(
      `/api/restaurants?city=Bengaluru${
        cuisine ? `&cuisine=${encodeURIComponent(cuisine)}` : ""
      }`
    );

    setRestaurants(data.restaurants);
    setSelectedRestaurant(null);
    setMenu([]);

    if (data.restaurants.length === 0) {
      addMessage(
        "assistant",
        "I couldn't find open restaurants matching that request in Bengaluru. Try another cuisine!"
      );
      return;
    }

    addMessage(
      "assistant",
      `I found ${data.restaurants.length} open restaurants in Bengaluru. Choose one below to explore its menu.`
    );
  }

  async function openMenu(restaurant: Restaurant) {
    try {
      setBusy(true);
      setError("");
      setSelectedRestaurant(restaurant);

      const data = await request(
        `/api/restaurants/${restaurant.id}/menu`
      );

      setMenu(data.menu);
      addMessage(
        "assistant",
        `Here is the menu at ${restaurant.name}. Choose a dish to add it to your cart.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load menu.");
    } finally {
      setBusy(false);
    }
  }

  async function addDish(dish: Dish) {
    try {
      setBusy(true);
      setError("");
      setPreview(null);
      setOrderMessage("");

      await request(
        "/api/cart/add",
        {
          method: "POST",
          body: JSON.stringify({
            dishId: dish.id,
            quantity: 1,
          }),
        },
        true
      );

      await refreshCart();
      addMessage(
        "assistant",
        `${dish.name} was added to your cart successfully!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add dish.");
    } finally {
      setBusy(false);
    }
  }

 async function sendMessage() {
  const text = input.trim();
  if (!text || !token || busy) return;

  setInput("");
  addMessage("user", text);
  setIsTyping(true);
  setError("");

  try {
    const history = messages
      .filter((item) => item.role === "user" || item.role === "assistant")
      .slice(-10)
      .map((item) => ({
        role: item.role,
        content: item.content
      }));

    const data = await request(
      "/api/chat",
      {
        method: "POST",
        body: JSON.stringify({
          message: text,
          history
        })
      },
      true
    );
    await refreshCart();
    addMessage("assistant", data.reply);
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Genie could not respond."
    );
  } finally {
    setIsTyping(false);
  }
}

  async function makePreview() {
    try {
      setBusy(true);
      setError("");
      setOrderMessage("");

      const data = await request(
        "/api/orders/preview",
        {},
        true
      );

      setPreview(data);
      addMessage(
        "assistant",
        `Your order preview is ready. Total: ₹${data.order.total}. Please review it and approve before placing the order.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (!preview) return;

    try {
      setBusy(true);
      setError("");

      if (preview.requires_extra_confirmation) {
        await request(
          "/api/orders/confirm-high-value",
          {
            method: "POST",
            body: JSON.stringify({
              confirmationId: preview.confirmation_id,
            }),
          },
          true
        );
      }

      const data = await request(
        "/api/orders/place",
        {
          method: "POST",
          body: JSON.stringify({
            confirmationId: preview.confirmation_id,
          }),
        },
        true
      );

      setOrderMessage(
        `Order placed successfully! Order ID: ${data.order.order_id}`
      );

      setPreview(null);
      await refreshCart();

      addMessage(
        "assistant",
        "Your order has been placed successfully! 🎉 You can track it using your order ID."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order.");
    } finally {
      setBusy(false);
    }
  }

async function trackOrder() {
  const orderId = trackingOrderId.trim();

  if (!orderId) {
    setError("Please enter an order ID.");
    return;
  }

  try {
    setBusy(true);
    setError("");
    setOrderMessage("");

    const data = await request(
      `/api/orders/${encodeURIComponent(orderId)}`,
      {},
      true
    );

    const order = data.order;

    setOrderMessage(
      `Order status: ${order.status} | Total: ₹${order.total}`
    );

    addMessage(
      "assistant",
      `Your order status is ${order.status}. Order ID: ${order.order_id}`
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Could not track this order."
    );
  } finally {
    setBusy(false);
  }
}

async function loadOrderHistory() {
  try {
    setBusy(true);
    setError("");
    setOrderMessage("");

    const data = await request("/api/orders", {}, true);

    setOrderHistory(data.orders);

    setOrderMessage(
      `You have ${data.count} previous order(s).`
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Could not load order history."
    );
  } finally {
    setBusy(false);
  }
}

  async function changeQuantity(dishId: string, quantity: number) {
    if (quantity < 1) {
      await removeDish(dishId);
      return;
    }

    try {
      setBusy(true);
      setError("");
      setPreview(null);

      await request(
        "/api/cart/update",
        {
          method: "PUT",
          body: JSON.stringify({ dishId, quantity }),
        },
        true
      );

      await refreshCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update quantity.");
    } finally {
      setBusy(false);
    }
  }

  async function removeDish(dishId: string) {
    try {
      setBusy(true);
      setError("");
      setPreview(null);

      await request(
        `/api/cart/${encodeURIComponent(dishId)}`,
        { method: "DELETE" },
        true
      );

      await refreshCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove dish.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Utensils size={23} />
          </div>
          <div>
            <h1>Twiggy Genie</h1>
            <p>Your AI food companion</p>
          </div>
        </div>

{token && (
  <button
  className="logout-button"
    onClick={() => {
      localStorage.removeItem("twiggy_token");
      setToken("");
      setCart(null);
      setOrderHistory([]);
      setMessages([]);
      setError("");
    }}
  >
    Log Out
  </button>
)}

        <div className="location">
          <MapPin size={17} />
          <span>Bengaluru, India</span>
        </div>
      </header>

      <main className="layout">
{token ? (
  <>
        <section className="chat-panel">
          <div className="chat-heading">
            <div className="genie-avatar">
              <Sparkles size={23} />
            </div>
            <div>
              <h2>Chat with Genie</h2>
              <p>
                <span className="online-dot"></span>{" "}
                {token ? "Connected to Twiggy API" : "Connecting..."}
              </p>
            </div>
          </div>

          <div className="messages">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`message-row ${message.role}`}
              >
                <div className="message-avatar">
                  {message.role === "assistant" ? (
                    <Bot size={18} />
                  ) : (
                    <User size={18} />
                  )}
                </div>
                <div className="message-bubble">{message.content}</div>
              </div>
            ))}

            {isTyping && (
              <div className="typing">Genie is searching...</div>
            )}

            {restaurants.length > 0 && !selectedRestaurant && (
              <div className="result-list">
                {restaurants.map((restaurant) => (
                  <div className="result-card" key={restaurant.id}>
                    <h3>{restaurant.name}</h3>
                    <p>
                      {restaurant.cuisine} · ⭐ {restaurant.rating}
                    </p>
                    <p>{restaurant.description}</p>
                    <button
                      onClick={() => openMenu(restaurant)}
                      disabled={busy}
                    >
                      <Search size={15} /> View menu
                    </button>
                  </div>
                ))}
              </div>
            )}

            {selectedRestaurant && menu.length > 0 && (
              <div className="result-list">
                <h3>{selectedRestaurant.name} — Menu</h3>
                {menu.map((dish) => (
                  <div className="result-card" key={dish.id}>
                    <h3>{dish.name}</h3>
                    <p>
                      ₹{dish.price} · {dish.veg_type} ·{" "}
                      {dish.prep_minutes} min
                    </p>
                    <p>
                      {dish.jain_friendly ? "Jain friendly" : "Not marked Jain"}
                      {dish.allergens?.length
                        ? ` · Allergens: ${dish.allergens.join(", ")}`
                        : ""}
                    </p>
                    <button
                      onClick={() => addDish(dish)}
                      disabled={busy}
                    >
                      <Plus size={15} /> Add to cart
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="suggestions">
            {[
              "Find vegetarian food",
              "Show me South Indian food",
              "I'm hungry!",
            ].map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => setInput(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form
            className="chat-input"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Tell Genie what you'd like to eat..."
            />
            <button type="submit" aria-label="Send message" disabled={!token}>
              <Send size={19} />
            </button>
          </form>

          {error && <p className="error-message">{error}</p>}
        </section>

        <aside className="cart-panel">
          <div className="cart-heading">
            <div>
              <h2>
                <ShoppingBag size={21} /> Your Cart
              </h2>
              <p>{cartCount} items</p>
            </div>
            <span className="cart-badge">{cartCount}</span>
          </div>

          {!cart || cart.items.length === 0 ? (
            <div className="empty-cart">
              <div className="empty-icon">
                <ShoppingBag size={32} />
              </div>
              <h3>Your cart is empty</h3>
              <p>Ask Genie to find something delicious!</p>
            </div>
          ) : (
            <div className="cart-items">
              {cart.items.map((item) => (
  <div className="cart-item" key={item.dish_id}>
    <div className="food-icon">🍛</div>

    <div className="food-details">
      <h3>{item.name ?? item.dish_id}</h3>

      <p>₹{item.subtotal ?? 0}</p>

      <div className="quantity-controls">
        <button
          onClick={() => changeQuantity(item.dish_id, item.quantity - 1)}
          disabled={busy}
        >
          −
        </button>

        <span>{item.quantity}</span>

        <button
          onClick={() => changeQuantity(item.dish_id, item.quantity + 1)}
          disabled={busy}
        >
          +
        </button>

        <button
          className="remove-button"
          onClick={() => removeDish(item.dish_id)}
          disabled={busy}
        >
          Remove
        </button>
      </div>
    </div>
  </div>
))}
            </div>
          )}

<div className="tracking-section">
  <h3>Track Your Order</h3>

  <input
    type="text"
    value={trackingOrderId}
    onChange={(event) => setTrackingOrderId(event.target.value)}
    placeholder="Enter your order ID"
  />

  <button onClick={trackOrder} disabled={busy}>
    {busy ? "Checking..." : "Track Order"}
  </button>
</div>

<div className="tracking-section">
  <h3>Order History</h3>

  <button onClick={loadOrderHistory} disabled={busy}>
    {busy ? "Loading..." : "View My Orders"}
  </button>

  {orderHistory.map((order) => (
    <div className="result-card" key={order.order_id}>
      <p><strong>Order ID:</strong> {order.order_id}</p>
      <p><strong>Status:</strong> {order.status}</p>
      <p><strong>Total:</strong> ₹{order.total}</p>
    </div>
  ))}

  {orderHistory.length === 0 && (
    <p>No order history loaded yet.</p>
  )}
</div>

          <div className="cart-summary">
            {preview ? (
              <>
                <h3>Order preview</h3>
                {preview.order.items.map((item) => (
                  <div className="total-row" key={item.dish_id}>
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <strong>₹{item.subtotal}</strong>
                  </div>
                ))}
                <div className="total-row">
                  <span>Total</span>
                  <strong>₹{preview.order.total.toFixed(2)}</strong>
                </div>
                {preview.requires_extra_confirmation && (
                  <p className="error-message">
                    Additional approval is required because this order exceeds
                    ₹2,000.
                  </p>
                )}
                <button
                  className="checkout-button"
                  onClick={placeOrder}
                  disabled={busy}
                >
                  {busy ? "Processing..." : "Approve & Place Order"}
                </button>
              </>
            ) : (
              <>
                <div className="total-row">
                  <span>Subtotal</span>
                  <strong>₹{cartTotal.toFixed(2)}</strong>
                </div>
                <div className="total-row">
                  <span>Delivery</span>
                  <span>Calculated at checkout</span>
                </div>
                <button
                  className="checkout-button"
                  disabled={!cart || cart.items.length === 0 || busy}
                  onClick={makePreview}
                >
                  Preview Order
                </button>
              </>
            )}

            {orderMessage && (
              <p className="success-message">
                <CheckCircle size={16} /> {orderMessage}
              </p>
            )}

            <p className="secure-note">
              🔒 You'll approve your order before it's placed.
            </p>
          </div>
        </aside>
  </>
) : (
  <section className="auth-panel">
    <div className="auth-card">
      <h2>
        {authMode === "signup"
          ? "Create Your Twiggy Account"
          : "Welcome Back!"}
      </h2>

      <p>
        {authMode === "signup"
          ? "Sign up to order your favorite food."
          : "Log in to continue ordering."}
      </p>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleAuth();
        }}
      >
        <label>Email</label>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Enter your email"
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 8 characters"
          minLength={8}
          required
        />

        <button type="submit" disabled={busy}>
          {busy
            ? "Please wait..."
            : authMode === "signup"
              ? "Create Account"
              : "Log In"}
        </button>
      </form>

      <button
        type="button"
        className="auth-toggle"
        onClick={() =>
          setAuthMode(authMode === "signup" ? "login" : "signup")
        }
      >
        {authMode === "signup"
          ? "Already have an account? Log in"
          : "New to Twiggy? Create an account"}
      </button>

      {error && <p className="error-message">{error}</p>}
    </div>
  </section>
)}
      </main>

      <footer>
        <span>✨ Powered by Twiggy Genie MCP</span>
        <span>Made for AccioJob AI Open 2026</span>
      </footer>
    </div>
  );
}