"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  isPrivateIPv4,
  isPrivateIPv6,
  validateUrlForSSRF,
  SSRFSecurityError,
} = require("../services/research/careerResearch.service");
const {
  navigationPreferenceService,
  CANONICAL_NAV_ITEMS,
} = require("../services/navigation/navigationPreference.service");
const UserNavigationPreference = require("../models/UserNavigationPreference");

// In-memory backing store for navigation preferences
const inMemoryPrefs = new Map();

if (mongoose.connection.readyState !== 1) {
  UserNavigationPreference.findOne = async function (filter) {
    const key = filter.userId?.toString();
    const found = inMemoryPrefs.get(key);
    return found ? { ...found } : null;
  };
  UserNavigationPreference.findOneAndUpdate = async function (filter, update) {
    const key = filter.userId?.toString();
    const current = inMemoryPrefs.get(key) || {
      userId: filter.userId,
      hiddenItems: [],
      orderedItems: [...CANONICAL_NAV_ITEMS],
      version: 1,
    };
    if (update.$set?.hiddenItems) current.hiddenItems = update.$set.hiddenItems;
    if (update.$set?.orderedItems) current.orderedItems = update.$set.orderedItems;
    if (update.$inc?.version) current.version = (current.version || 1) + update.$inc.version;
    inMemoryPrefs.set(key, current);
    return { ...current };
  };
}

test("Phase 19 Security: SSRF IPv4 & IPv6 Address Enforcement", () => {
  // Loopback & current network
  assert.equal(isPrivateIPv4("127.0.0.1"), true);
  assert.equal(isPrivateIPv4("127.255.255.254"), true);
  assert.equal(isPrivateIPv4("0.0.0.0"), true);

  // Private subnets
  assert.equal(isPrivateIPv4("10.0.0.1"), true);
  assert.equal(isPrivateIPv4("10.255.255.255"), true);
  assert.equal(isPrivateIPv4("172.16.0.1"), true);
  assert.equal(isPrivateIPv4("172.31.255.255"), true);
  assert.equal(isPrivateIPv4("192.168.0.1"), true);
  assert.equal(isPrivateIPv4("192.168.1.100"), true);

  // Cloud metadata (AWS / GCP / Azure 169.254.169.254)
  assert.equal(isPrivateIPv4("169.254.169.254"), true);
  assert.equal(isPrivateIPv4("169.254.0.1"), true);

  // Valid public IPv4
  assert.equal(isPrivateIPv4("8.8.8.8"), false);
  assert.equal(isPrivateIPv4("93.184.216.34"), false);

  // IPv6 checks
  assert.equal(isPrivateIPv6("::1"), true);
  assert.equal(isPrivateIPv6("::"), true);
  assert.equal(isPrivateIPv6("fc00::1"), true);
  assert.equal(isPrivateIPv6("fd12:3456:789a::1"), true);
  assert.equal(isPrivateIPv6("fe80::1"), true);
  assert.equal(isPrivateIPv6("::ffff:127.0.0.1"), true);
  assert.equal(isPrivateIPv6("::ffff:192.168.1.1"), true);
  assert.equal(isPrivateIPv6("2001:4860:4860::8888"), false);
});

test("Phase 19 Security: validateUrlForSSRF Prohibits Cloud Metadata, Intranet & Credentials", async () => {
  // Prohibited hostnames & Intranet suffixes
  const blockedUrls = [
    "http://localhost:3000/api",
    "http://127.0.0.1/admin",
    "http://0.0.0.0:8080",
    "http://169.254.169.254/latest/meta-data",
    "http://metadata.google.internal/computeMetadata/v1",
    "http://metadata.internal",
    "http://instance-data/latest",
    "http://service.local/secret",
    "http://internal-database.internal:5432",
    "http://corp-server.lan",
    "http://admin.corp",
    "http://router.home",
    "http://user:secretpassword@example.com/careers",
    "file:///etc/passwd",
    "javascript:alert(document.cookie)",
    "data:text/html,<h1>hacked</h1>",
  ];

  for (const targetUrl of blockedUrls) {
    await assert.rejects(
      async () => {
        await validateUrlForSSRF(targetUrl);
      },
      (err) => err instanceof SSRFSecurityError,
      `Should block target URL: ${targetUrl}`
    );
  }
});

test("Phase 19 Security: Navigation Allowlist Tamper Defense", async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  // 1. Injected malicious nav items must be rejected
  await assert.rejects(
    async () => {
      await navigationPreferenceService.updatePreferences(userId, {
        hiddenItems: ["<script>alert(1)</script>", "malicious_tab"],
      });
    },
    /Invalid navigation item/
  );

  // 2. Reject hiding all items
  await assert.rejects(
    async () => {
      await navigationPreferenceService.updatePreferences(userId, {
        hiddenItems: [...CANONICAL_NAV_ITEMS],
      });
    },
    /Cannot hide all navigation items/
  );

  // 3. Valid items pass
  const valid = await navigationPreferenceService.updatePreferences(userId, {
    hiddenItems: ["learning"],
  });
  assert.ok(valid.hiddenItems.includes("learning"));
});

