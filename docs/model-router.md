# Model router

Every model call in this repo goes through one router (D32). Code asks the router for a model by **role**, and the active **profile** decides which **backend** (wrapper) and which model serve that role.

- Switch backends or models by changing one setting, `LLM_PROFILE`.
- Run several backends side by side, with different roles on different backends in the same run.
- Add a new wrapper later without touching any workflow code.

```
workflow code ──role──▶ ModelRouter ──▶ backend "langchain"    LangChain's integrations through initChatModel (Ollama, OpenAI, Anthropic, ...)
                                   ├──▶ backend "agentrouter"  the user's own wrapper, AgentRouterChatModel
                                   └──▶ backend "<next>"       any future wrapper
```

Every backend returns a LangChain `BaseChatModel`. Whatever LangChain and LangGraph offer therefore works the same on every backend: `invoke`, `stream`, `bindTools`, `withStructuredOutput`, `createAgent`, callbacks and Langfuse tracing.

## Words

- **Role:** what a call is for. Phase 1 roles: `split-ideas`, `quick-check`, `research`, `browse`, `judge` (Langfuse evaluators) and `probe`.
- **Backend:** one wrapper that can build chat models, such as `langchain` or `agentrouter`.
- **Model spec:** a backend plus a model and its options.
- **Profile:** a default model spec, plus optional specs for particular roles.

## Code

The code lives in `libs/ai/src/lib/router/`.

```ts
// model-backend.ts
export interface ModelSpec {
  backend: string;                  // 'langchain' | 'agentrouter' | ...
  model: string;
  provider?: string;                // langchain backend only: 'ollama', 'openai', 'anthropic', ...
  temperature?: number;             // default 0; leave unset for models that refuse it
  maxTokens?: number;
  numCtx?: number;                  // Ollama only
  options?: Record<string, unknown>; // passed to the backend unchanged
}

export interface BackendCapabilities {
  tools: boolean;
  structuredOutput: 'json-schema' | 'forced-tool' | 'none';
  streaming: boolean;
}

export interface ModelBackend {
  readonly name: string;
  capabilities(spec: ModelSpec): BackendCapabilities;
  /** tags and metadata go into the model's constructor fields (see "Tracing"). */
  create(spec: ModelSpec, trace: { tags: string[]; metadata: Record<string, unknown> }): Promise<BaseChatModel>;
}
```

```ts
// model-router.service.ts
export interface RoutedModel {
  model: BaseChatModel;
  role: ModelRole;
  backend: string;
  provider?: string;
  modelName: string;
}

@Injectable()
export class ModelRouter {
  /** Returns the model for a role under the active profile; one cached instance per role. */
  get(role: ModelRole): Promise<RoutedModel>;
}
```

- Backends register through one NestJS multi-provider token, `MODEL_BACKENDS`. Adding a backend means one class in `backends/<name>/` plus one line in that list; any profile can then use it.
- Profiles live in `model-profiles.ts` as one typed map, in the style of health-review-system's central config maps. `LLM_PROFILE` picks one. Keys and URLs stay in `.env`.

```ts
// model-profiles.ts (example; model names are placeholders)
export const MODEL_PROFILES = {
  agentrouter: {
    default: { backend: 'agentrouter', model: '<model>' },
  },
  ollama: {
    default: { backend: 'langchain', provider: 'ollama', model: '<small Gemma 4 tag>', numCtx: 16384 },
  },
  mixed: {
    default: { backend: 'langchain', provider: 'ollama', model: '<tag>', numCtx: 16384 },
    roles: { research: { backend: 'agentrouter', model: '<model>' } },
  },
} as const satisfies Record<string, ModelProfile>;
```

## Rules

- Workflow code asks for a role. It never imports a backend, a provider package or a model class.
- At startup the router checks the active profile and stops with a clear message if anything is wrong: an unknown backend, a missing key or URL, or a role whose backend lacks what the role needs. `research` and `browse` need tools; `split-ideas`, `quick-check` and `judge` need structured output.
- Get structured output with `withStructuredOutput(zodSchema)` through the helper in `libs/ai`, which validates the result and retries once. Each backend picks its own method: Ollama sends a JSON schema as `format`, and the user's wrapper forces a tool call.
- Use only what every backend supports: messages, tool calls and structured output.
- "Side by side" means separate calls on separate backends. To compare backends on the same input, run a Langfuse experiment once per profile (see "Evaluations" in `docs/research.md`).
- Automatic fallback between backends is out of Phase 1. If it's needed later, add it on the final runnable (`withFallbacks`) or with `modelFallbackMiddleware` for agents, not inside the router.

## Tracing

- The router puts the role, backend, provider and model into the model's `tags` and `metadata` constructor fields. Every LangChain chat model accepts them, so Langfuse shows them on every call.
- Don't use `withConfig` for this: it returns a plain `Runnable`, which has no `bindTools` or `withStructuredOutput`.
- The same role, backend, provider and model are saved with every output in MongoDB.

## Backend `langchain`

- Calls `initChatModel(spec.model, { modelProvider: spec.provider, temperature, maxTokens, ... })`. For Ollama it also passes `numCtx` and `OLLAMA_BASE_URL`.
- Each provider needs its LangChain package: `@langchain/ollama` now. Add another, such as `@langchain/openai` or `@langchain/anthropic`, only when a profile uses it, and ask the user first (`CLAUDE.md`).
- Some models refuse sampling settings. For example, the user's other repo notes that Claude Opus 5.5 accepts no temperature. Leave `temperature` out of such specs.

## Backend `agentrouter`: the user's wrapper

- **Source:** on the Windows work PC, which the user will lose access to in early 2027, so copy it over before then: `C:\Users\HarishJ\Desktop\repos\nodejs-ai-agents\server\src\lib\agentrouter\` (`agentrouter-chat-model.ts`, `types.ts`, `index.ts`), written against the same LangChain versions as this repo (`@langchain/core` 1.5, `langchain` 1.6, `@langchain/langgraph` 1.8).
- **Copy it unchanged, with one exception:** remove `IDENTITY_HEADERS`. They present every request as OpenAI's Codex CLI (`Originator: codex_cli_rs` and a Codex User-Agent) to pass AgentRouter's check for known coding-agent clients. This repo doesn't send them, so AgentRouter's own service may refuse its calls. Use AgentRouter's service only if it offers API access for apps like this one; otherwise point the wrapper at another OpenAI-compatible endpoint that accepts direct API calls.
- **What it is:** a hand-written `BaseChatModel` for any OpenAI-compatible `/chat/completions` endpoint. It converts messages, streams over SSE (skipping `data: null` keepalives), supports `bindTools`, and implements `withStructuredOutput` by forcing one tool call. Its capabilities: tools yes, streaming yes, structured output by forced tool, which needs an endpoint that honours `tool_choice`.
- **Settings:** `AGENTROUTER_API_KEY` and `AGENTROUTER_BASE_URL` in `.env`. The model comes from the profile, and `maxTokens` defaults to 16000, as in the user's `model.ts`.
- **Known limit:** it calls `fetch` directly, so LangChain's `maxRetries` and `maxConcurrency` don't apply to it. In Phase 1 the structured-output helper's one retry is the only retry.
- **Tests:** unit tests with recorded responses: a text answer, a tool call, structured output, and a stream with keepalive lines.
