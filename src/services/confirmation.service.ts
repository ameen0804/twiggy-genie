import crypto from "crypto";
import { Cart } from "../types";

// Store confirmation IDs temporarily
const confirmations = new Map<
  string,
  {
    userId: string;
    expiresAt: number;
    requiresExtraConfirmation: boolean;
    extraConfirmed: boolean;
    cartFingerprint: string;
  }
>();

// Create a fingerprint of the cart contents
function getCartFingerprint(cart: Cart): string {
  const cartContents = [...cart.items]
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id));

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(cartContents))
    .digest("hex");
}

// Generate a confirmation ID
export function createConfirmation(
  userId: string,
  cart: Cart,
  requiresExtraConfirmation: boolean = false
): string {
  const confirmationId = crypto.randomUUID();

  confirmations.set(confirmationId, {
    userId,
    expiresAt: Date.now() + 5 * 60 * 1000,
    requiresExtraConfirmation,
    extraConfirmed: false,
    cartFingerprint: getCartFingerprint(cart)
  });

  return confirmationId;
}

// Record the user's additional confirmation
export function confirmHighValueOrder(
  confirmationId: string,
  userId: string,
  cart: Cart
): boolean {
  const confirmation = confirmations.get(confirmationId);

  if (!confirmation) return false;

  if (confirmation.userId !== userId) return false;

  if (Date.now() > confirmation.expiresAt) {
    confirmations.delete(confirmationId);
    return false;
  }

  if (!confirmation.requiresExtraConfirmation) return false;

  if (confirmation.cartFingerprint !== getCartFingerprint(cart)) {
    confirmations.delete(confirmationId);
    return false;
  }

  confirmation.extraConfirmed = true;

  return true;
}

// Verify an order confirmation
export function verifyConfirmation(
  confirmationId: string,
  userId: string,
  cart: Cart
): boolean {
  const confirmation = confirmations.get(confirmationId);

  if (!confirmation) return false;

  if (confirmation.userId !== userId) return false;

  if (Date.now() > confirmation.expiresAt) {
    confirmations.delete(confirmationId);
    return false;
  }

  if (confirmation.cartFingerprint !== getCartFingerprint(cart)) {
    confirmations.delete(confirmationId);
    return false;
  }

  if (
    confirmation.requiresExtraConfirmation &&
    !confirmation.extraConfirmed
  ) {
    return false;
  }

  confirmations.delete(confirmationId);

  return true;
}