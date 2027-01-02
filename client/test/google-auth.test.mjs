import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

import {
  DEFAULT_API_TIMEOUT_MS,
  getApiError,
  shouldTriggerSessionLogout,
} from "../src/services/api.js";
import {
  GIS_SCRIPT_ID,
  clampGisButtonWidth,
  clearGoogleAuthConfigCache,
  dispatchGoogleCredential,
  getGoogleAuthConfig,
  initializeGoogleIdentityClient,
  loadGoogleIdentityServices,
  prepareGoogleAuth,
  registerCredentialHandler,
  releaseCredentialHandler,
  resetGoogleIdentityStateForTests,
} from "../src/services/googleIdentity.js";

function createMockDom({ scriptMode = "load", autoDelayMs = 15 } = {}) {
  const elements = new Map();
  let removed = false;

  const win = { google: null };

  const makeScriptElement = () => {
    const listeners = new Map();
    const el = {
      id: "",
      src: "",
      async: false,
      defer: false,
      dataset: {},
      isConnected: false,
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      remove() {
        removed = true;
        this.isConnected = false;
        elements.delete(this.id);
      },
    };
    el._emit = (type) => {
      for (const fn of [...(listeners.get(type) || [])]) {
        fn();
      }
    };
    return el;
  };

  const doc = {
    head: {
      appendChild(el) {
        el.isConnected = true;
        elements.set(el.id, el);
        if (scriptMode === "load") {
          setTimeout(() => {
            win.google = {
              accounts: {
                id: {
                  initializeCalls: [],
                  renderCalls: [],
                  initialize(cfg) {
                    this.initializeCalls.push(cfg);
                  },
                  renderButton(container, opts) {
                    this.renderCalls.push({ container, opts });
                  },
                },
              },
            };
            el._emit("load");
          }, autoDelayMs);
        } else if (scriptMode === "error") {
          setTimeout(() => el._emit("error"), autoDelayMs);
        }
        // scriptMode === "hang" intentionally never fires load/error
      },
    },
    getElementById(id) {
      return elements.get(id) || null;
    },
    createElement() {
      return makeScriptElement();
    },
  };

  return { doc, win, wasRemoved: () => removed, elementCount: () => elements.size };
}

describe("Frontend Google Authentication & API Resilience", () => {
  afterEach(() => {
    resetGoogleIdentityStateForTests();
  });

  it("sets default request timeout and skips logout redirect on /auth/* 401 errors while preserving protected 401 logout", () => {
    assert.ok(DEFAULT_API_TIMEOUT_MS >= 25000);

    // Unauthenticated / auth-entry endpoints must NOT trigger global logout redirect
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/auth/google" },
      }),
      false
    );
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/auth/login" },
      }),
      false
    );
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/auth/signup" },
      }),
      false
    );

    // Protected routes and change-password MUST trigger session logout
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/notes-tasks/notes" },
      }),
      true
    );
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/practice/history" },
      }),
      true
    );
    assert.equal(
      shouldTriggerSessionLogout({
        response: { status: 401 },
        config: { url: "/auth/change-password" },
      }),
      true
    );

    assert.match(
      getApiError({ code: "ECONNABORTED" }, "Fallback"),
      /timed out/i
    );
  });

  it("loads backend config and GIS script concurrently without sequential waterfall delay", async () => {
    const { doc, win } = createMockDom({ scriptMode: "load", autoDelayMs: 60 });
    let configCalls = 0;

    const start = performance.now();
    const result = await prepareGoogleAuth({
      doc,
      win,
      fetchConfig: () =>
        new Promise((resolve) => {
          configCalls += 1;
          setTimeout(
            () =>
              resolve({
                data: { data: { configured: true, clientId: "parallel-client.apps.googleusercontent.com" } },
              }),
            60
          );
        }),
    });
    const parallelElapsed = performance.now() - start;

    assert.equal(result.configured, true);
    assert.equal(result.clientId, "parallel-client.apps.googleusercontent.com");
    assert.equal(configCalls, 1);
    // Two 60ms operations run in parallel should finish cleanly under 110ms (instead of >=120ms sequential)
    assert.ok(
      parallelElapsed < 110,
      `Expected parallel init < 110ms, measured ${parallelElapsed.toFixed(1)}ms`
    );

    // Subsequent call across Login <-> Signup reuses cache and already-loaded window.google
    const startCached = performance.now();
    const cachedRes = await prepareGoogleAuth({
      doc,
      win,
      fetchConfig: () => {
        configCalls += 1;
        return Promise.resolve({ data: { data: { configured: true, clientId: "other" } } });
      },
    });
    const cachedElapsed = performance.now() - startCached;
    assert.equal(configCalls, 1, "Config cache should avoid duplicate backend fetch");
    assert.equal(cachedRes.clientId, "parallel-client.apps.googleusercontent.com");
    assert.ok(cachedElapsed < 10);
  });

  it("deduplicates concurrent GIS script loads and recovers cleanly on script failure or timeout", async () => {
    // Failure cleans up failed script element so retry works cleanly
    const failingDom = createMockDom({ scriptMode: "error", autoDelayMs: 10 });
    await assert.rejects(
      () => loadGoogleIdentityServices({ doc: failingDom.doc, win: failingDom.win, timeoutMs: 500 }),
      /failed to load/i
    );
    assert.equal(failingDom.wasRemoved(), true);
    assert.equal(failingDom.doc.getElementById(GIS_SCRIPT_ID), null);

    // Timeout cleans up hanging script
    const hangingDom = createMockDom({ scriptMode: "hang" });
    await assert.rejects(
      () => loadGoogleIdentityServices({ doc: hangingDom.doc, win: hangingDom.win, timeoutMs: 30 }),
      /timed out/i
    );
    assert.equal(hangingDom.wasRemoved(), true);

    // Concurrent calls share single script tag
    const okDom = createMockDom({ scriptMode: "load", autoDelayMs: 20 });
    const [api1, api2] = await Promise.all([
      loadGoogleIdentityServices({ doc: okDom.doc, win: okDom.win }),
      loadGoogleIdentityServices({ doc: okDom.doc, win: okDom.win }),
    ]);
    assert.equal(api1, api2);
    assert.equal(okDom.elementCount(), 1);
  });

  it("handles backend configuration failure cleanly without caching failures", async () => {
    let attempts = 0;
    await assert.rejects(
      () =>
        prepareGoogleAuth({
          doc: createMockDom().doc,
          win: createMockDom().win,
          fetchConfig: async () => {
            attempts += 1;
            throw new Error("Network down");
          },
        }),
      (err) => err.phase === "config" && /Network down/.test(err.message)
    );

    const cfg = await getGoogleAuthConfig({
      fetcher: async () => {
        attempts += 1;
        return { data: { data: { configured: true, clientId: "recovered-id" } } };
      },
    });
    assert.equal(attempts, 2);
    assert.equal(cfg.clientId, "recovered-id");
    clearGoogleAuthConfigCache();
  });

  it("initializes GIS once per clientId, routes credentials to active handler, and clamps button widths", () => {
    const { win } = createMockDom();
    win.google = {
      accounts: {
        id: {
          initCount: 0,
          initialize(cfg) {
            this.initCount += 1;
            this.lastCfg = cfg;
          },
        },
      },
    };

    const ownerA = Symbol("ownerA");
    const ownerB = Symbol("ownerB");
    const received = [];

    initializeGoogleIdentityClient("cid-1", (r) => received.push(["A", r.credential]), ownerA, win);
    initializeGoogleIdentityClient("cid-1", (r) => received.push(["B", r.credential]), ownerB, win);
    assert.equal(win.google.accounts.id.initCount, 1);

    dispatchGoogleCredential({ credential: "tok-1" });
    assert.deepEqual(received, [["B", "tok-1"]]);

    releaseCredentialHandler(ownerB);
    registerCredentialHandler(ownerA, (r) => received.push(["A2", r.credential]));
    dispatchGoogleCredential({ credential: "tok-2" });
    assert.deepEqual(received, [
      ["B", "tok-1"],
      ["A2", "tok-2"],
    ]);

    assert.equal(clampGisButtonWidth(120), 200);
    assert.equal(clampGisButtonWidth(360), 360);
    assert.equal(clampGisButtonWidth(640), 400);
    assert.equal(clampGisButtonWidth(undefined), 320);
  });
});
