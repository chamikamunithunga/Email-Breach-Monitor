// API Client for Have I Been Pwned API

export class APIClient {
  constructor() {
    this.BASE_URL = 'https://haveibeenpwned.com/api/v3';
    this.RATE_LIMIT_DELAY = 1500; // 1.5 seconds between requests (HIBP rate limit)
    this.lastRequestTime = 0;
    this.requestQueue = [];
  }

  // SHA-1 hash function (simplified - in production, use crypto.subtle)
  async sha1(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-1', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex.toUpperCase();
  }

  // Rate limiting helper
  async waitForRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.RATE_LIMIT_DELAY) {
      await new Promise(resolve => 
        setTimeout(resolve, this.RATE_LIMIT_DELAY - timeSinceLastRequest)
      );
    }
    
    this.lastRequestTime = Date.now();
  }

  // Check if email has been breached
  async checkEmailBreaches(email) {
    try {
      await this.waitForRateLimit();
      
      // Note: HIBP API v3 requires API key for /breachedaccount endpoint
      // If no API key, fallback to k-anonymity model
      const apiKey = await this.getAPIKey();
      
      if (!apiKey) {
        // No API key - use k-anonymity model directly
        return await this.checkEmailBreachesKAnonymity(email);
      }
      
      const url = `${this.BASE_URL}/breachedaccount/${encodeURIComponent(email)}`;
      
      const headers = {
        'hibp-api-key': apiKey,
        'User-Agent': 'Email-Breach-Monitor-Extension'
      };
      
      const response = await fetch(url, { headers });

      if (response.status === 404) {
        // Email not found in any breaches
        return [];
      }

      if (response.status === 401) {
        // Invalid or missing API key - fallback to k-anonymity
        console.warn('API key invalid or missing, using k-anonymity model');
        return await this.checkEmailBreachesKAnonymity(email);
      }

      if (response.status === 200) {
        const breaches = await response.json();
        return Array.isArray(breaches) ? breaches : [breaches];
      }

      if (response.status === 429) {
        // Rate limited - wait and retry
        await new Promise(resolve => setTimeout(resolve, 2000));
        return this.checkEmailBreaches(email);
      }

      throw new Error(`API returned status ${response.status}`);
    } catch (error) {
      console.error('Error checking email breaches:', error);
      
      // Fallback: Use k-anonymity model (no API key required)
      return await this.checkEmailBreachesKAnonymity(email);
    }
  }

  // Alternative: K-anonymity model (no API key, but less detailed)
  async checkEmailBreachesKAnonymity(email) {
    try {
      const hash = await this.sha1(email);
      const prefix = hash.substring(0, 5);
      const suffix = hash.substring(5);

      const url = `https://api.pwnedpasswords.com/range/${prefix}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        return [];
      }

      const text = await response.text();
      const hashes = text.split('\n').map(line => {
        const [hashSuffix, count] = line.split(':');
        return { hashSuffix: hashSuffix.trim(), count: parseInt(count) };
      });

      const match = hashes.find(h => h.hashSuffix === suffix);
      
      if (match && match.count > 0) {
        // Found a match, but we don't have breach details with this method
        // You could make additional API calls or use a cached breach database
        return [{
          Name: 'Unknown',
          BreachDate: 'Unknown',
          Description: 'Your email was found in a data breach',
          DataClasses: []
        }];
      }

      return [];
    } catch (error) {
      console.error('Error in k-anonymity check:', error);
      return [];
    }
  }

  // Get all breaches (for domain checking)
  async getAllBreaches() {
    try {
      await this.waitForRateLimit();
      
      const url = `${this.BASE_URL}/breaches`;
      const response = await fetch(url);

      if (response.ok) {
        return await response.json();
      }
      
      return [];
    } catch (error) {
      console.error('Error fetching all breaches:', error);
      return [];
    }
  }

  // Check specific domain
  async checkDomainBreaches(domain) {
    try {
      await this.waitForRateLimit();
      
      const url = `${this.BASE_URL}/breaches?domain=${encodeURIComponent(domain)}`;
      const response = await fetch(url);

      if (response.ok) {
        return await response.json();
      }
      
      return [];
    } catch (error) {
      console.error('Error checking domain breaches:', error);
      return [];
    }
  }

  // Get API key from storage (optional)
  async getAPIKey() {
    // Users can optionally add their HIBP API key in settings
    // Get it from: https://haveibeenpwned.com/API/Key
    const result = await chrome.storage.sync.get('hibp_api_key');
    return result.hibp_api_key || null;
  }
}

