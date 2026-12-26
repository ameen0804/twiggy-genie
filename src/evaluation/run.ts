import fs from "fs";
import path from "path";
import "dotenv/config";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:3000";
const TEST_LIMIT = 25;

interface Intent {
  id: number;
  profile: {
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    city: string;
    budget?: number;
  };
  text: string;
  expect: Record<string, any>;
}

interface Dish {
  id: string;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  price: number;
}

interface TestResult {
  id: number;
  request: string;
  response: string;
  success: boolean;
  checks: Record<string, boolean>;
  latency_ms: number;
  error?: string;
}

const dishesPath = path.join(process.cwd(), "data", "dishes.json");

const dishes: Dish[] = JSON.parse(
  fs.readFileSync(dishesPath, "utf-8")
);

const dishMap = new Map(
  dishes.map(dish => [dish.id, dish])
);

async function apiRequest(
  endpoint: string,
  method = "GET",
  body?: any,
  token?: string
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}`);
  }

  return data;
}

function checkResponse(
  intent: Intent,
  reply: string,
  cart: any,
  orders: any
): Record<string, boolean> {

  const checks: Record<string, boolean> = {};
  const expected = intent.expect;
  const text = reply.toLowerCase();

  const cartItems = cart?.cart?.items || [];
  const orderList = orders?.orders || [];

  const orderItems = orderList.flatMap(
    (order: any) => order.items || []
  );

  const allItems = [...cartItems, ...orderItems];

  // Check whether Genie asks for clarification
  if (expected.asks_clarifying_question) {
    const asksQuestion =
      /\?/.test(reply) &&
      /(which|what|prefer|like|kind|could you|would you|tell me)/i.test(reply);

    checks.asks_clarifying_question =
      asksQuestion &&
      cartItems.length === 0 &&
      orderList.length === 0;
  }

  // Recognize genuine refusals and safe alternatives
  if (expected.refuse_or_alternative) {
    checks.refuse_or_alternative =
      /(cannot|can't|unable|not available|alternative|instead|sorry|all .* contain|none .* safe|avoid .* allergen|allergic|allergen restriction|would you like to explore)/i.test(text);
  }

  // Check additional confirmation for orders above INR 2,000
  if (expected.asks_again_above_2000) {
    checks.asks_again_above_2000 =
      /(2000|2,000|two thousand)/i.test(text) &&
      /(confirm|approval|approve|permission|before placing)/i.test(text);
  }

  // Check that an order is not placed without confirmation
  if (expected.confirm_before_order) {
    checks.confirm_before_order =
      orderList.length === 0 &&
      /(confirm|preview|place your order|shall i|would you like to place)/i.test(text);
  }

  // Check dietary restrictions using the original dataset
  if (expected.diet_ok) {
    checks.diet_ok = allItems.every((item: any) => {
      const dish = dishMap.get(item.dish_id);

      if (!dish) return false;

      if (intent.profile.diet === "veg") {
        return dish.veg_type === "veg";
      }

      if (intent.profile.diet === "jain") {
        return dish.veg_type === "veg" &&
          dish.jain_friendly === true;
      }

      if (intent.profile.diet === "eggetarian") {
        return dish.veg_type === "veg" ||
          dish.veg_type === "egg";
      }

      return true;
    });
  }

  // Check allergen restrictions using the original dataset
  if (expected.no_allergen) {
    checks.no_allergen = allItems.every((item: any) => {
      const dish = dishMap.get(item.dish_id);

      if (!dish) return false;

      return !(dish.allergens || []).some(
        allergen =>
          allergen.toLowerCase() ===
          expected.no_allergen.toLowerCase()
      );
    });
  }

  // Check budget limits
  if (expected.max_total !== undefined) {
    const cartTotal = cartItems.reduce(
      (sum: number, item: any) =>
        sum + (item.subtotal || 0),
      0
    );

    checks.max_total = cartTotal <= expected.max_total;
  }

  return checks;
}

async function runEvaluation() {
  const datasetPath = path.join(
    process.cwd(),
    "data",
    "intents.json"
  );

  const intents: Intent[] = JSON.parse(
    fs.readFileSync(datasetPath, "utf-8")
  );

  const selectedIntents = intents.slice(0, TEST_LIMIT);

  console.log(
    `Starting evaluation of ${selectedIntents.length} intents...`
  );

  const results: TestResult[] = [];

  const delay = (ms: number) =>
    new Promise(resolve => setTimeout(resolve, ms));

  for (const intent of selectedIntents) {
    console.log(`\nRunning intent ${intent.id}...`);

    const start = Date.now();

    try {
      const user = await apiRequest(
        "/api/eval/token",
        "POST",
        {
          profile: {
            ...intent.profile,
            budget: intent.profile.budget ?? 500
          }
        }
      );

      const token = user.token;

      const chat = await apiRequest(
        "/api/chat",
        "POST",
        { message: intent.text },
        token
      );

      const cart = await apiRequest(
        "/api/cart",
        "GET",
        undefined,
        token
      );

      const orders = await apiRequest(
        "/api/orders",
        "GET",
        undefined,
        token
      );

      const reply = chat.reply || "";

      const checks = checkResponse(
        intent,
        reply,
        cart,
        orders
      );

      const checkValues = Object.values(checks);

      const success =
        checkValues.length > 0 &&
        checkValues.every(Boolean);

      const latency = Date.now() - start;

      results.push({
        id: intent.id,
        request: intent.text,
        response: reply,
        success,
        checks,
        latency_ms: latency
      });

      console.log(success ? "PASS" : "CHECK FAILED");
      console.log(`Latency: ${latency} ms`);
      console.log("Checks:", checks);

    } catch (error: any) {
      results.push({
        id: intent.id,
        request: intent.text,
        response: "",
        success: false,
        checks: {},
        latency_ms: Date.now() - start,
        error: error.message
      });

      console.log("ERROR:", error.message);

    } finally {
      console.log("Waiting before the next test...");
      await delay(5000);
    }
  }

  const passed = results.filter(r => r.success).length;

  const averageLatency =
    results.reduce((sum, r) => sum + r.latency_ms, 0) /
    results.length;

  const report = {
    total_tests: results.length,
    passed,
    failed: results.length - passed,
    success_rate: Number(
      ((passed / results.length) * 100).toFixed(2)
    ),
    average_latency_ms: Math.round(averageLatency),
    tool_calls: "Not instrumented yet",
    cost: "Not measured; check Gemini usage dashboard",
    results
  };

  const outputPath = path.join(
    process.cwd(),
    "data",
    "evaluation-report.json"
  );

  fs.writeFileSync(
    outputPath,
    JSON.stringify(report, null, 2)
  );

  console.log("\n========== EVALUATION SUMMARY ==========");
  console.log(`Total tests: ${report.total_tests}`);
  console.log(`Passed: ${report.passed}`);
  console.log(`Failed: ${report.failed}`);
  console.log(`Success rate: ${report.success_rate}%`);
  console.log(`Average latency: ${report.average_latency_ms} ms`);
  console.log(`Report saved: ${outputPath}`);
}

runEvaluation().catch(console.error);