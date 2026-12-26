# Twiggy Genie — System Architecture

## 1. Overview

Twiggy Genie is an AI-powered food-ordering application that allows users to discover restaurants, explore menus, manage carts, place orders, and track deliveries using natural language.

The system consists of three main components:

- **React Frontend:** Provides the chat interface, restaurant results, menu display, and live cart.
- **Commerce API:** Handles authentication, user profiles, restaurant data, menus, carts, and orders.
- **MCP Server:** Exposes commerce functionality as typed tools that AI assistants can invoke.

## 2. Technology Stack

- Frontend: React, TypeScript, Vite
- Backend: Node.js, Express, TypeScript
- AI: Google Gemini
- Tool Integration: Model Context Protocol (MCP)
- Database: SQLite
- Frontend Hosting: Vercel
- Backend Hosting: Render

## 3. System Flow

1. A user registers or logs in.
2. The backend authenticates the user and associates requests with their profile.
3. The user sends a natural-language request through the React chat interface.
4. Gemini interprets the request and selects appropriate MCP tools.
5. The MCP server validates the user's authorization and executes the requested commerce operation.
6. The Commerce API reads or updates the database.
7. Results are returned to the AI assistant and displayed in the frontend.

## 4. MCP Tools

The MCP server exposes tools for:

- Searching restaurants
- Retrieving restaurant menus
- Adding items to carts
- Viewing carts
- Updating cart items
- Removing cart items
- Previewing orders
- Confirming high-value orders
- Placing orders
- Tracking orders
- Cancelling orders

## 5. Safety and Guardrails

- User authentication protects personalized commerce operations.
- Dietary preferences are checked before adding food items.
- Allergen restrictions are enforced.
- Orders require explicit user confirmation.
- High-value orders require additional confirmation.
- Restaurant descriptions and other external data are treated as untrusted content.
- Closed restaurants cannot accept orders.

## 6. Order Lifecycle

Orders move through the following states:

PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED

Orders can also be cancelled when permitted by the application.

## 7. Deployment

The React frontend is deployed on Vercel. The Node.js backend and MCP server are deployed on Render.

Environment variables are used for configuration and API credentials. Secrets are not committed to the public GitHub repository.

## 8. Evaluation

The project includes an evaluation runner using sample user intents. The evaluation checks task completion, dietary and allergen constraints, clarification behavior, high-value confirmation, and order approval behavior.