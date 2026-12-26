import { Cart } from "../types";
import { dishes } from "../config/data";
import { db } from "../config/database";

// Preview an order before placing it
export function previewOrder(cart: Cart) {
  const items = cart.items.map((item) => {
    const dish = dishes.find((d) => d.id === item.dish_id);

    if (!dish) {
      throw new Error(`Dish ${item.dish_id} not found`);
    }

    return {
      dish_id: dish.id,
      name: dish.name,
      quantity: item.quantity,
      price: dish.price,
      subtotal: dish.price * item.quantity
    };
  });

  const total = items.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  return {
    user_id: cart.user_id,
    items,
    total,
    requires_extra_confirmation: total > 2000,
    warning: total > 2000
      ? "This order exceeds INR 2,000. Please ask the user for additional confirmation before placing it."
      : null
  };
}

// Place a new order and save it permanently
export function placeOrder(userId: string, cart: Cart) {
  const orderId = crypto.randomUUID();
  const preview = previewOrder(cart);
  const createdAt = new Date().toISOString();

  const order = {
    order_id: orderId,
    user_id: userId,
    items: preview.items,
    total: preview.total,
    status: "PLACED",
    created_at: createdAt
  };

  db.prepare(`
    INSERT INTO orders (
      order_id,
      user_id,
      items,
      total,
      status,
      created_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    order.order_id,
    order.user_id,
    JSON.stringify(order.items),
    order.total,
    order.status,
    order.created_at
  );

  return order;
}

// Convert a database row into an order object
function formatOrder(row: any) {
  if (!row) return null;

  return {
    order_id: row.order_id,
    user_id: row.user_id,
    items: JSON.parse(row.items),
    total: row.total,
    status: row.status,
    created_at: row.created_at
  };
}

// Retrieve an order
export function getOrder(orderId: string) {
  const row = db.prepare(
    "SELECT * FROM orders WHERE order_id = ?"
  ).get(orderId);

  return formatOrder(row);
}

// Retrieve all orders belonging to a user
export function getUserOrders(userId: string) {
  const rows = db.prepare(
    "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC"
  ).all(userId);

  return rows.map(formatOrder);
}

// Cancel an order if preparation has not started
export function cancelOrder(orderId: string) {
  const order = getOrder(orderId);

  if (!order) {
    throw new Error("Order not found.");
  }

  if (order.status !== "PLACED" && order.status !== "ACCEPTED") {
    throw new Error(
      "This order can no longer be cancelled because preparation has started."
    );
  }

  db.prepare(
    "UPDATE orders SET status = ? WHERE order_id = ?"
  ).run("CANCELLED", orderId);

  return getOrder(orderId);
}

// Progress an order through its lifecycle
export function updateOrderStatus(orderId: string) {
  const order = getOrder(orderId);

  if (!order || order.status === "CANCELLED") {
    return order;
  }

  const statuses = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED"
  ];

  const currentIndex = statuses.indexOf(order.status);

  if (currentIndex < statuses.length - 1) {
    const nextStatus = statuses[currentIndex + 1];

    db.prepare(
      "UPDATE orders SET status = ? WHERE order_id = ?"
    ).run(nextStatus, orderId);
  }

  return getOrder(orderId);
}