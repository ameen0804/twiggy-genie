import fs from "fs";
import path from "path";
import type { Restaurant, Dish } from "../types";

// Project data folder
const DATA_DIR = path.join(process.cwd(), "data");

// Load restaurant data with proper TypeScript types
export const restaurants: Restaurant[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "restaurants.json"), "utf-8")
);

// Load dish data with proper TypeScript types
export const dishes: Dish[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "dishes.json"), "utf-8")
);

// Load sample user intents
export const intents = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, "intents.json"), "utf-8")
);