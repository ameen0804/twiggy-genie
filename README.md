Twiggy Genie 🧞‍♂️



Order food from any AI assistant using MCP



Twiggy Genie is an AI-powered food ordering application that allows users to discover restaurants, explore menus, manage carts, preview orders, and track deliveries through a conversational AI assistant.



The project was built for AccioJob India AI Open 2026 – Round 2.



✨ Features



 1. User Authentication

- User registration and login.

- Individual user profiles.

- Dietary preferences and allergen restrictions.

- Secure password hashing.

- Bearer-token authentication.



2. Restaurant Discovery

- Search restaurants by city and cuisine.

- View restaurant ratings and details.

- Browse restaurant menus.

- Filter and respect dietary requirements.



3. Cart Management

- Add dishes to the cart.

- Increase or decrease quantities.

- Remove dishes.

- View item prices and subtotals.

- Persistent user-specific carts.



 4. Order Management

- Preview orders before placing them.

- Require user confirmation before purchase.

- Additional approval for orders exceeding INR 2,000.

- Track order status.

- View order history.

- Cancel eligible orders.


5. MCP Integration

The application provides a remote MCP server over Streamable HTTP.



Available MCP tools:



- `search\_restaurants`

- `get\_menu`

- `add\_to\_cart`

- `view\_cart`

- `update\_cart\_item`

- `remove\_from\_cart`

- `preview\_order`

- `confirm\_high\_value\_order`

- `place\_order`

- `track\_order`

- `cancel\_order`



 6. AI Assistant

- Natural-language food discovery.

- Gemini-powered conversational assistance.

- MCP tool integration.

- Multi-turn conversations.

- Cart assistance and order guidance.



 7. Safety and Guardrails

- Prevents dishes that violate dietary preferences.

- Blocks dishes containing declared allergens.

- Requires confirmation before placing orders.

- Requires additional approval above INR 2,000.

- Treats restaurant descriptions as untrusted data.


8. Persistent Storage

SQLite is used to persist:

- User accounts and profiles.

- Shopping carts.

- Orders and order statuses



🛠️ Technology Stack



Frontend

- React

- TypeScript

- Vite

- CSS



Backend

- Node.js

- Express

- TypeScript

- SQLite



AI and Integration

- Google Gemini API

- Model Context Protocol (MCP)

- MCP TypeScript SDK



📁 Project Structure



```text

twiggy-genie/

├── data/

│   ├── restaurants.json

│   ├── restaurants.csv

│   ├── dishes.json

│   ├── dishes.csv

│   ├── intents.json

│   └── README.md

├── src/

│   ├── config/

│   ├── middleware/

│   ├── mcp/

│   ├── routes/

│   ├── services/

│   ├── types/

│   ├── evaluation/

│   └── index.ts

├── web/

│   └── src/

├── .env

├── .gitignore

├── package.json

├── tsconfig.json

└── vite.config.ts

```



🚀 Setup Instructions



 Prerequisites

- Node.js

- npm

- Google Gemini API key



1. Clone the repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd twiggy-genie

```



2. Install dependencies



```bash

npm install

```



3. Configure environment variables



Create a `.env` file in the project root:



```env

GEMINI\_API\_KEY=your\_gemini\_api\_key

GEMINI\_MODEL=gemini-3.5-flash-lite

PORT=3000

```



Never commit your API key or `.env` file.



 4. Start the backend



```bash

npx tsx src/index.ts

```



Backend:



```text

http://localhost:3000

```



 5. Start the frontend



Open another terminal in the project folder:



```bash

npm run dev

```



Frontend:



```text

http://localhost:5173

```



🔌 API Endpoints



| Method | Endpoint | Purpose |

|---|---|---|

| GET | `/health` | Backend health check |

| POST | `/api/auth/register` | Register user |

| POST | `/api/auth/login` | Login |

| POST | `/api/eval/token` | Generate evaluation token |

| GET | `/api/restaurants` | Search restaurants |

| GET | `/api/restaurants/:id/menu` | Get restaurant menu |

| POST | `/api/cart/add` | Add item |

| GET | `/api/cart` | View cart |

| PUT | `/api/cart/update` | Update quantity |

| DELETE | `/api/cart/:dishId` | Remove item |

| POST | `/api/orders/preview` | Preview order |

| POST | `/api/orders/place` | Place order |

| GET | `/api/orders` | Order history |

| GET | `/api/orders/:orderId` | Track order |

| POST | `/mcp` | MCP server endpoint |



🧪 Evaluation



The evaluation runner uses the supplied `intents.json` dataset.



The initial evaluation covers 25 sample user intents.



Latest recorded evaluation:

- Total intents: 25

- Passed: 19

- Failed: 6

- Success rate: 76%

- Average response latency: approximately 11.7 seconds



Some evaluation requests encountered Gemini free-tier API rate limits (`429 RESOURCE\_EXHAUSTED`). These errors affected evaluation reliability and are not necessarily failures of the application's commerce functionality.



Tool-call counts and API cost were not independently measured in this run.



🔐 Important Safety Design



Twiggy Genie separates conversational assistance from purchase authorization.



The AI assistant helps users discover food and manage their carts. Users review the order preview and explicitly authorize the purchase before the backend places the order.



The backend independently enforces dietary, allergen, and high-value order confirmation rules.



🔮 Future Improvements



- More robust evaluation and automated regression testing.

- Improved handling of ambiguous food requests.

- More detailed MCP tool-call analytics.

- Streaming responses and live delivery updates.

- Voice-based and multilingual food ordering.



👨‍💻 Project


Twiggy Genie — AccioJob India AI Open 2026, Round 2

## Evaluation Results

Twiggy Genie includes an evaluation runner that tests sample food-ordering intents and checks task completion and safety behavior.

### Latest Evaluation

- Total test intents: 25
- Passed: 19
- Pass rate: 76%
- Errors: 6

The six errors were caused by Gemini API free-tier rate limits (HTTP 429: RESOURCE_EXHAUSTED), rather than confirmed application logic failures.

### Evaluation Coverage

- Restaurant and menu discovery
- Dietary preference and allergen constraints
- Cart and order operations
- Clarification behavior
- High-value order confirmation
- Explicit approval before order placement

The evaluation results are subject to external AI API availability and rate limits.