/**
 * CareerForge AI — Dynamic Topic Learning Engine
 *
 * Resolves curated offline topic modules. Unknown topics are requested from the
 * authenticated learning API by LearningHubPage; this module never fabricates
 * generic teaching content for an arbitrary query.
 */

/**
 * Pre-compiled high-yield topic modules for popular specialized search queries
 */
const HIGH_YIELD_TOPIC_REGISTRY = {
  "langgraph": {
    id: "dyn-langgraph",
    title: "LangGraph: Cyclical Multi-Agent StateGraphs",
    slug: "langgraph",
    category: "AI & ML",
    skill: "Generative AI",
    level: "Advanced",
    duration: "30 min",
    prerequisites: ["Python OOP", "LangChain Fundamentals", "State Management"],
    objectives: [
      "Understand why standard linear DAG chains fail on iterative agent loops",
      "Model multi-agent systems using StateGraph, Nodes, and Conditional Edges",
      "Implement persistent checkpointing and human-in-the-loop approval workflows",
    ],
    explanation:
      "Traditional LLM pipelines (like standard LangChain chains) execute as Directed Acyclic Graphs (DAGs) where step A strictly leads to B then C. Real autonomous agents, however, require cycles: an agent writes code, evaluates it against a compiler, inspects the error, and loops back to rewrite until tests pass. LangGraph extends LangChain by introducing cyclical computation graphs modeled around a shared global state schema. Every node is a Python function that reads state and returns partial state updates; conditional edges determine which node to traverse next based on model reasoning.",
    intuition:
      "Think of a game of chess with a coach. A standard linear pipeline is like making 3 moves blindly. LangGraph is playing a move, having the coach inspect the board (state inspection), evaluating options, and looping back until a winning position is reached.",
    syntax: `from langgraph.graph import StateGraph, END
from typing import TypedDict

class AgentState(TypedDict):
    messages: list
    retry_count: int

workflow = StateGraph(AgentState)
workflow.add_node("generator", generate_code)
workflow.add_node("evaluator", evaluate_code)
workflow.add_conditional_edges("evaluator", should_continue, {"loop": "generator", "done": END})`,
    codeExample: {
      title: "Self-Correcting Code Generation Agent with LangGraph",
      code: `from typing import TypedDict

class CodeState(TypedDict):
    task: str
    code: str
    error: str
    attempts: int

def coder_node(state: CodeState):
    print(f"[Coder Node] Generating code (Attempt {state['attempts'] + 1})...")
    # Simulate code generation
    return {"code": "def solve(): return 42", "attempts": state["attempts"] + 1}

def test_runner_node(state: CodeState):
    print("[Tester Node] Executing automated tests...")
    # Simulate test failure on first attempt, success on second
    if state["attempts"] < 2:
        return {"error": "AssertionError: expected 100, got 42"}
    return {"error": ""}

def should_retry(state: CodeState):
    if not state["error"]:
        return "approved"
    if state["attempts"] >= 3:
        return "failed"
    return "retry"`,
      explanation: "StateGraph dynamically loops execution back to the coder node upon test failures.",
    },
    output: `[Coder Node] Generating code (Attempt 1)...
[Tester Node] Executing automated tests...
[Router]: Test failed -> Routing back to Coder with feedback.
[Coder Node] Generating code (Attempt 2)...
[Tester Node] Executing automated tests...
[Router]: All tests passed -> Terminating workflow at END.`,
    howItWorks: [
      "Define global TypedDict defining state variables passed between agents.",
      "Register executable nodes as pure functions that return state deltas.",
      "Configure conditional edge routers inspecting state keys to decide next hop.",
      "Compile graph into a Runnable and execute with initial user input.",
    ],
    practicalUse:
      "Autonomous coding assistants, multi-agent customer support with human escalation, and iterative financial document extraction.",
    commonMistakes: [
      "Failing to define a maximum iteration limit in conditional routers, causing infinite LLM loops that drain API credits.",
      "Mutating global state in-place instead of returning new state dictionaries.",
    ],
    interviewTips:
      "Interviewers often ask: 'What makes LangGraph different from AutoGen or CrewAI?' Answer: LangGraph focuses on deterministic control flow with low-level state persistence and checkpoints, giving engineers exact control over branching logic rather than conversational chaos.",
    hasPractice: true,
    hasCoding: true,
    practiceTopic: "LangGraph Multi-Agent Architecture",
    codingTopic: "python",
    quickCheck: [
      {
        question: "Why does LangGraph use Cyclical Graphs instead of Directed Acyclic Graphs (DAGs)?",
        options: [
          "To allow agents to loop, self-correct, and retry actions based on execution feedback",
          "To run code without Python installed",
          "To speed up hard drive read speeds",
          "To bypass LLM token costs",
        ],
        answer: "To allow agents to loop, self-correct, and retry actions based on execution feedback",
        explanation: "Autonomous workflows inherently require iterative refinement loops where test failures trigger code rewrites.",
      },
    ],
    relatedTopics: ["RAG & Generative AI", "Python AsyncIO Concurrency"],
  },

  "react-usememo": {
    id: "dyn-react-usememo",
    title: "React useMemo & useCallback: Performance Optimization",
    slug: "react-usememo",
    category: "Web Development",
    skill: "React",
    level: "Intermediate",
    duration: "20 min",
    prerequisites: ["React Fundamentals", "useState", "JavaScript Closures"],
    objectives: [
      "Identify unnecessary component re-computations and understand React's render lifecycle",
      "Apply useMemo to cache expensive CPU calculations across renders",
      "Avoid premature optimization and understand the memory overhead of memoization",
    ],
    explanation:
      "In React, whenever a component re-renders, every line of code inside the function body re-executes. If you filter 50,000 table rows or compute complex cryptographic hashes, that calculation blocks the browser UI thread on every unrelated state update. The useMemo hook caches (memoizes) the return value of a calculation between renders, only recalculating when one of its specified dependencies changes. Similarly, useCallback caches a function definition reference to prevent child components wrapped in React.memo from re-rendering.",
    intuition:
      "Imagine doing taxes with a calculator. If your income and expenses haven't changed from yesterday, you don't spend 3 hours re-adding all 500 receipts; you look at yesterday's final total written on the summary sheet.",
    syntax: `// Memoizing an expensive computation:
const cachedResult = useMemo(() => {
  return computeExpensiveValue(a, b);
}, [a, b]);

// Memoizing a function callback:
const cachedFn = useCallback(() => {
  doSomething(a);
}, [a]);`,
    codeExample: {
      title: "Optimizing Large Dataset Filtering with useMemo",
      code: `import React, { useState, useMemo } from 'react';

export function CandidateFilter({ candidates }) {
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState('light');

  // useMemo prevents recalculating this 50,000-item filter when theme changes
  const filteredCandidates = useMemo(() => {
    console.log('[Expensive Filter Running] Filtering candidates...');
    return candidates.filter(c => 
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.skills.some(s => s.toLowerCase().includes(query.toLowerCase()))
    );
  }, [candidates, query]); // Only re-runs when candidates array or query string changes

  return (
    <div className={theme}>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>
        Toggle Theme
      </button>
      <p>Found: {filteredCandidates.length} matches</p>
    </div>
  );
}`,
      explanation: "Toggling theme triggers a re-render, but useMemo reuses the previously computed filtered array instantly.",
    },
    output: `[Render 1]: [Expensive Filter Running] Filtering candidates... (Found 1,240 matches)
[User clicks Toggle Theme]: Re-renders in 0.4ms (Filter skipped, cached array reused!)`,
    howItWorks: [
      "On initial render, React calls the factory function and stores the result and dependencies in fiber memory.",
      "On subsequent renders, React compares dependencies using Object.is shallow equality.",
      "If dependencies are identical, React skips the function and returns the cached reference.",
      "If any dependency changed, React re-runs the calculation and updates the cache.",
    ],
    practicalUse:
      "Interactive data grids, chart calculations, regex parsing, and passing stable callback handlers to optimized memoized children.",
    commonMistakes: [
      "Wrapping cheap arithmetic (like a + b) in useMemo; the overhead of array allocation and dependency comparison is slower than raw addition!",
      "Omitting necessary variables from the dependency array, causing stale closure bugs.",
    ],
    interviewTips:
      "When asked: 'Should you wrap every function in useCallback and every value in useMemo?' Answer: 'No. Premature optimization adds cognitive load and memory overhead. Use useMemo only when profiling proves an expensive calculation (over 10ms), or when reference equality is needed to prevent re-rendering React.memo children.'",
    hasPractice: true,
    hasCoding: true,
    practiceTopic: "React Hooks Optimization",
    codingTopic: "javascript",
    quickCheck: [
      {
        question: "When should you apply useMemo in a React component?",
        options: [
          "When profiling reveals an expensive computation or to maintain reference equality for memoized child props",
          "On every single variable in every component",
          "To replace useState for form inputs",
          "To fetch data from backend REST APIs",
        ],
        answer: "When profiling reveals an expensive computation or to maintain reference equality for memoized child props",
        explanation: "useMemo incurs overhead; it should only be deployed when genuine performance bottlenecks or reference equality constraints exist.",
      },
    ],
    relatedTopics: ["React Complete Course", "JavaScript Closures & Scope"],
  },

  "redis": {
    id: "dyn-redis",
    title: "Redis: In-Memory Data Structures, Caching & Pub/Sub",
    slug: "redis",
    category: "Databases & Storage",
    skill: "Redis",
    level: "Intermediate",
    duration: "25 min",
    prerequisites: ["Client-Server Architecture", "Basic Database Concepts"],
    objectives: [
      "Understand why RAM storage achieves sub-millisecond read/write operations",
      "Master Redis core data structures: Strings, Hashes, Lists, Sets, and Sorted Sets",
      "Implement Cache-Aside pattern, TTL expiration, and Pub/Sub event messaging",
    ],
    explanation:
      "Traditional relational databases write to disk, incurring seek latency. Redis (Remote Dictionary Server) is an open-source, in-memory key-value data store that keeps its entire dataset in RAM, delivering sub-millisecond response times and handling hundreds of thousands of operations per second. Unlike simple key-value stores like Memcached, Redis natively supports rich data structures: Strings, Hashes (objects), Lists (queues), Sets (unique tags), and Sorted Sets (leaderboards with scores). It is universally used for caching, session stores, distributed locks, rate limiting, and real-time Pub/Sub.",
    intuition:
      "Disk storage is like driving to a warehouse on the other side of town to read a book. Redis is like having the open page sitting directly on your desk in front of you.",
    syntax: `# Redis CLI Core Commands:
SET user:100:profile '{"name": "Alice", "role": "Engineer"}' EX 3600
GET user:100:profile
HSET user:100:stats logins 5 points 250
HINCRBY user:100:stats logins 1
ZADD leaderboard 1450 "player_alice"`,
    codeExample: {
      title: "Cache-Aside Pattern with Redis in Python",
      code: `import json
import time

class UserCacheService:
    def __init__(self, redis_client, db_client):
        self.redis = redis_client
        self.db = db_client

    def get_user_profile(self, user_id):
        cache_key = f"user:{user_id}:profile"
        
        # 1. Check Redis Cache
        cached_data = self.redis.get(cache_key)
        if cached_data:
            print(f"[CACHE HIT] Returning profile from Redis RAM (0.3ms)")
            return json.loads(cached_data)
        
        # 2. Cache Miss: Query SQL Database
        print(f"[CACHE MISS] Querying PostgreSQL database (45ms)...")
        profile = self.db.find_one({"id": user_id})
        
        # 3. Populate Redis with TTL expiration (1 hour)
        if profile:
            self.redis.setex(cache_key, 3600, json.dumps(profile))
            
        return profile`,
      explanation: "Subsequent requests read directly from RAM, protecting PostgreSQL from high traffic spikes.",
    },
    output: `[Request 1]: [CACHE MISS] Querying PostgreSQL database (45ms)... Profile loaded.
[Request 2]: [CACHE HIT] Returning profile from Redis RAM (0.3ms)
[Request 3]: [CACHE HIT] Returning profile from Redis RAM (0.2ms)`,
    howItWorks: [
      "Application requests entity by key.",
      "Redis performs O(1) in-memory hash table lookup.",
      "If missing, backend fetches from persistent SQL/NoSQL database.",
      "Backend writes entity to Redis with TTL (Time-To-Live) to prevent stale data.",
    ],
    practicalUse:
      "Session storage, API rate limiting (Sliding Window), high-score leaderboards (ZSET), and distributed messaging.",
    commonMistakes: [
      "Using Redis as a primary permanent database without configuring RDB/AOF persistence; an unexpected server reboot wipes RAM clean!",
      "Failing to set TTLs (expiration) on cache keys, causing Redis to eventually run out of memory (OOM).",
    ],
    interviewTips:
      "How do you handle Cache Stampede (Thundering Herd) when a popular key expires? Answer: 'We use Mutex/Distributed Locking (Redlock) so only one worker queries the database while others wait, or Probabilistic Early Expiration (XFetch algorithm).'",
    hasPractice: true,
    hasCoding: true,
    practiceTopic: "Redis Caching Strategies",
    codingTopic: "python",
    quickCheck: [
      {
        question: "Why should cached keys in Redis always have a TTL (Time-To-Live) configured?",
        options: [
          "To automatically evict stale entries and prevent RAM memory exhaustion",
          "To convert keys into SQL tables",
          "To encrypt the data in transit",
          "Because Redis crashes after 100 entries without TTL",
        ],
        answer: "To automatically evict stale entries and prevent RAM memory exhaustion",
        explanation: "Without TTLs, expired data accumulates indefinitely, eventually triggering out-of-memory errors.",
      },
    ],
    relatedTopics: ["SQL & Relational Databases", "Full-Stack System Design"],
  },

  "docker-compose": {
    id: "dyn-docker-compose",
    title: "Docker Compose: Multi-Service Application Orchestration",
    slug: "docker-compose",
    category: "DevOps & Cloud",
    skill: "Docker",
    level: "Intermediate",
    duration: "25 min",
    prerequisites: ["Docker & Containerization Basics"],
    objectives: [
      "Define multi-container architectures declaratively using docker-compose.yml",
      "Configure internal bridge networks and service discovery by container name",
      "Manage persistent named volumes and environment secret injection",
    ],
    explanation:
      "Running a modern full-stack application requires multiple moving pieces: a React frontend, a Node.js or Python backend, a PostgreSQL database, and a Redis cache. Starting each container manually with complex `docker run` commands with 10 port arguments and volume mounts is error-prone. Docker Compose is an orchestration tool that allows developers to define and run multi-container Docker applications using a single declarative YAML file. With one command (`docker compose up`), all services, networks, and storage volumes are provisioned in the correct dependency order.",
    intuition:
      "Instead of hiring a drummer, guitarist, and vocalist individually and telling each one how to tune their instruments, Docker Compose is the conductor who gives everyone the same sheet music and starts the concert together with one tap of the baton.",
    syntax: `services:
  web:
    build: ./client
    ports:
      - "5173:5173"
    depends_on:
      - api
  api:
    build: ./server
    ports:
      - "5000:5000"
    environment:
      - DB_HOST=postgres_db
    depends_on:
      - postgres_db
  postgres_db:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:`,
    codeExample: {
      title: "Production-Ready Full Stack Docker Compose Specification",
      code: `version: '3.8'

services:
  frontend:
    build:
      context: ./client
      dockerfile: Dockerfile
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped

  backend:
    build:
      context: ./server
    ports:
      - "5000:5000"
    environment:
      NODE_ENV: production
      DATABASE_URL: postgres://app_user:secret@db:5432/careerforge
      REDIS_HOST: redis
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_started

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: careerforge
      POSTGRES_USER: app_user
      POSTGRES_PASSWORD: secret
    volumes:
      - db_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app_user -d careerforge"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

volumes:
  db_data:`,
      explanation: "Services communicate over an internal network using their service names (db, redis) as hostnames.",
    },
    output: `[+] Running 4/4
 ✔ Network app_default         Created
 ✔ Container app-db-1          Healthy
 ✔ Container app-redis-1       Started
 ✔ Container app-backend-1     Started
 ✔ Container app-frontend-1    Started`,
    howItWorks: [
      "Docker Compose reads the docker-compose.yml configuration file.",
      "Creates an isolated user-defined bridge network for inter-container communication.",
      "Builds application images and starts dependency services in order.",
      "Mounts persistent host volumes to safeguard database data between restarts.",
    ],
    practicalUse:
      "Local development environments, CI/CD automated test runners, and single-host staging deployments.",
    commonMistakes: [
      "Using `localhost` inside a container to connect to another container: each container has its own loopback network! Use the service name (e.g., `db`) as the hostname.",
      "Storing persistent database data inside the container filesystem without attaching a named volume, resulting in data loss upon container recreation.",
    ],
    interviewTips:
      "How do containers talk to each other in Docker Compose? Answer: 'Docker Compose automatically provisions a default bridge network. Docker's embedded DNS server resolves service names (e.g. `http://backend:5000`) directly to the private container IP address.'",
    hasPractice: true,
    hasCoding: true,
    practiceTopic: "Docker Multi-Container Orchestration",
    codingTopic: "docker",
    quickCheck: [
      {
        question: "How should a backend container communicate with a database container in Docker Compose?",
        options: [
          "Use the database service name (e.g. 'db:5432') resolved by Docker's internal DNS",
          "Connect to 'localhost:5432'",
          "Hardcode the public Wi-Fi IP address",
          "Containers cannot communicate across networks",
        ],
        answer: "Use the database service name (e.g. 'db:5432') resolved by Docker's internal DNS",
        explanation: "Docker Compose registers container service names in its internal DNS, allowing direct hostname resolution.",
      },
    ],
    relatedTopics: ["Docker Containerization Basics", "Full-Stack System Design"],
  },
};

/**
 * Resolve a curated educational topic module when one matches the query.
 */
export function resolveDynamicTopic(query = "") {
  if (!query || typeof query !== "string") return null;
  const clean = query.trim().toLowerCase();
  const slug = clean
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  // 1. Direct registry lookup
  if (HIGH_YIELD_TOPIC_REGISTRY[slug]) {
    return HIGH_YIELD_TOPIC_REGISTRY[slug];
  }

  // 2. Alias / partial match in high-yield registry
  for (const [key, topic] of Object.entries(HIGH_YIELD_TOPIC_REGISTRY)) {
    if (
      key.includes(slug) ||
      slug.includes(key) ||
      topic.title.toLowerCase().includes(clean)
    ) {
      return topic;
    }
  }

  // Unknown topics are generated by the authenticated learning API. Never present
  // generic placeholder material as if it were a lesson about the requested topic.
  return null;
}

export const DYNAMIC_BLUEPRINTS = HIGH_YIELD_TOPIC_REGISTRY;
export { HIGH_YIELD_TOPIC_REGISTRY };
