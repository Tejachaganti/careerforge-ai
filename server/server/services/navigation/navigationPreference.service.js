"use strict";

const UserNavigationPreference = require("../../models/UserNavigationPreference");

const CANONICAL_NAV_ITEMS = UserNavigationPreference.CANONICAL_NAV_ITEMS;

class NavigationPreferenceService {
  /**
   * Fetch user navigation preferences, returning canonical defaults if none set.
   * @param {string} userId - Target user ID
   * @returns {Promise<Object>} Formatted preferences
   */
  async getPreferences(userId) {
    if (!userId) {
      throw new Error("userId is required to get navigation preferences.");
    }

    const pref = await UserNavigationPreference.findOne({ userId });
    if (!pref) {
      return {
        userId: String(userId),
        hiddenItems: [],
        orderedItems: [...CANONICAL_NAV_ITEMS],
        version: 1,
        isCustomized: false,
      };
    }

    return {
      userId: String(userId),
      hiddenItems: Array.isArray(pref.hiddenItems) ? pref.hiddenItems : [],
      orderedItems: Array.isArray(pref.orderedItems) && pref.orderedItems.length > 0
        ? pref.orderedItems
        : [...CANONICAL_NAV_ITEMS],
      version: pref.version || 1,
      isCustomized: (pref.hiddenItems?.length || 0) > 0 || (pref.version || 1) > 1,
    };
  }

  /**
   * Update navigation preferences, validating item IDs against canonical allowlist.
   * @param {string} userId - Target user ID
   * @param {Object} update - Partial preferences
   * @returns {Promise<Object>} Updated preferences
   */
  async updatePreferences(userId, { hiddenItems, orderedItems } = {}) {
    if (!userId) {
      throw new Error("userId is required to update navigation preferences.");
    }

    if (Array.isArray(hiddenItems)) {
      // Validate each item exists in canonical items
      for (const item of hiddenItems) {
        if (!CANONICAL_NAV_ITEMS.includes(item)) {
          throw new Error(`Invalid navigation item: '${item}'. Must be one of allowlist.`);
        }
      }
      // Cannot hide ALL items
      if (hiddenItems.length >= CANONICAL_NAV_ITEMS.length) {
        throw new Error("Cannot hide all navigation items. At least one must remain visible.");
      }
    }

    if (Array.isArray(orderedItems)) {
      // Validate all items exist in canonical list
      for (const item of orderedItems) {
        if (!CANONICAL_NAV_ITEMS.includes(item)) {
          throw new Error(`Invalid navigation item: '${item}'. Must be one of allowlist.`);
        }
      }
    }

    const existing = await this.getPreferences(userId);

    let newHidden = existing.hiddenItems;
    if (Array.isArray(hiddenItems)) {
      newHidden = [...new Set(hiddenItems)];
    }

    let newOrdered = existing.orderedItems;
    if (Array.isArray(orderedItems)) {
      const uniqueOrdered = [...new Set(orderedItems)];
      // Append any missing canonical items to the end
      for (const item of CANONICAL_NAV_ITEMS) {
        if (!uniqueOrdered.includes(item)) {
          uniqueOrdered.push(item);
        }
      }
      newOrdered = uniqueOrdered;
    }

    const doc = await UserNavigationPreference.findOneAndUpdate(
      { userId },
      {
        $set: {
          hiddenItems: newHidden,
          orderedItems: newOrdered,
        },
        $inc: { version: 1 },
      },
      { new: true, upsert: true }
    );

    return {
      userId: String(userId),
      hiddenItems: doc.hiddenItems,
      orderedItems: doc.orderedItems,
      version: doc.version,
      isCustomized: doc.hiddenItems.length > 0 || doc.version > 1,
    };
  }

  /**
   * Reset navigation preferences to canonical defaults.
   * @param {string} userId - Target user ID
   * @returns {Promise<Object>} Default preferences
   */
  async resetPreferences(userId) {
    if (!userId) {
      throw new Error("userId is required to reset navigation preferences.");
    }

    await UserNavigationPreference.deleteOne({ userId });

    return {
      userId: String(userId),
      hiddenItems: [],
      orderedItems: [...CANONICAL_NAV_ITEMS],
      version: 1,
      isCustomized: false,
    };
  }
}

const navigationPreferenceService = new NavigationPreferenceService();

module.exports = {
  CANONICAL_NAV_ITEMS,
  NavigationPreferenceService,
  navigationPreferenceService,
};

