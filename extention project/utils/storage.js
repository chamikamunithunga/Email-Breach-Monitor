// Storage Manager for handling Chrome Storage API

export class StorageManager {
  constructor() {
    this.STORAGE_KEYS = {
      EMAILS: 'emails',
      BREACHES: 'breaches',
      SETTINGS: 'settings'
    };
  }

  // Email Management
  async getEmails() {
    const result = await chrome.storage.sync.get(this.STORAGE_KEYS.EMAILS);
    return result[this.STORAGE_KEYS.EMAILS] || [];
  }

  async addEmail(email) {
    const emails = await this.getEmails();
    
    // Check if email already exists
    if (emails.some(e => e.email === email)) {
      throw new Error('Email already exists');
    }

    const newEmail = {
      id: this.generateId(),
      email: email,
      addedDate: new Date().toISOString(),
      breachCount: 0
    };

    emails.push(newEmail);
    await chrome.storage.sync.set({ [this.STORAGE_KEYS.EMAILS]: emails });
    return newEmail;
  }

  async removeEmail(id) {
    const emails = await this.getEmails();
    const filtered = emails.filter(e => e.id !== id);
    await chrome.storage.sync.set({ [this.STORAGE_KEYS.EMAILS]: filtered });
  }

  async incrementEmailBreachCount(id) {
    const emails = await this.getEmails();
    const email = emails.find(e => e.id === id);
    if (email) {
      email.breachCount = (email.breachCount || 0) + 1;
      await chrome.storage.sync.set({ [this.STORAGE_KEYS.EMAILS]: emails });
    }
  }

  // Breach Management
  async getBreaches() {
    const result = await chrome.storage.local.get(this.STORAGE_KEYS.BREACHES);
    return result[this.STORAGE_KEYS.BREACHES] || [];
  }

  async getBreachesForEmail(email) {
    const breaches = await this.getBreaches();
    return breaches.filter(b => b.email === email);
  }

  async getRecentBreaches(limit = 10) {
    const breaches = await this.getBreaches();
    return breaches
      .sort((a, b) => new Date(b.breachDate) - new Date(a.breachDate))
      .slice(0, limit);
  }

  async addBreach(breach) {
    const breaches = await this.getBreaches();
    
    // Check if breach already exists
    const exists = breaches.some(
      b => b.email === breach.email && 
           b.domain === breach.domain && 
           b.breachDate === breach.breachDate
    );

    if (!exists) {
      breaches.push({
        ...breach,
        id: this.generateId(),
        detectedDate: new Date().toISOString(),
        notificationSent: false
      });
      
      await chrome.storage.local.set({ [this.STORAGE_KEYS.BREACHES]: breaches });
    }
  }

  // Settings Management
  async getSettings() {
    const result = await chrome.storage.sync.get(this.STORAGE_KEYS.SETTINGS);
    return result[this.STORAGE_KEYS.SETTINGS] || this.getDefaultSettings();
  }

  async updateSettings(settings) {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    await chrome.storage.sync.set({ [this.STORAGE_KEYS.SETTINGS]: updated });
  }

  async initializeSettings() {
    const existing = await this.getSettings();
    if (!existing.initialized) {
      await this.updateSettings({ ...this.getDefaultSettings(), initialized: true });
    }
  }

  getDefaultSettings() {
    return {
      notificationsEnabled: true,
      emailAlertsEnabled: false, // Requires backend service
      checkInterval: 60, // minutes
      initialized: false
    };
  }

  // Utility
  generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Clear all data (for testing/reset)
  async clearAll() {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
  }
}

