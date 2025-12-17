import { StorageManager } from '../utils/storage.js';
import { APIClient } from '../utils/api.js';
import { NotificationManager } from '../utils/notifications.js';

const storageManager = new StorageManager();
const apiClient = new APIClient();
const notificationManager = new NotificationManager();

// Track visited domains to avoid duplicate checks
const checkedDomains = new Set();

// Listen for navigation events
chrome.webNavigation.onCompleted.addListener(
  async (details) => {
    // Only check main frame navigation
    if (details.frameId !== 0) return;

    try {
      const url = new URL(details.url);
      const domain = url.hostname;

      // Skip if already checked recently
      if (checkedDomains.has(domain)) return;

      // Check for breaches
      await checkBreachesForDomain(domain);
      checkedDomains.add(domain);

      // Clear from checked set after 1 hour
      setTimeout(() => {
        checkedDomains.delete(domain);
      }, 60 * 60 * 1000);

    } catch (error) {
      console.error('Error processing navigation:', error);
    }
  },
  { url: [{ schemes: ['http', 'https'] }] }
);

// Periodic check alarm listener
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'periodicBreachCheck') {
    await performPeriodicCheck();
  }
});

// Ensure alarm exists (in case service worker restarts)
chrome.alarms.get('periodicBreachCheck', (alarm) => {
  if (!alarm) {
    chrome.alarms.create('periodicBreachCheck', { periodInMinutes: 60 });
  }
});

// Check breaches for a specific domain
async function checkBreachesForDomain(domain) {
  try {
    const emails = await storageManager.getEmails();
    
    if (emails.length === 0) return;

    // Check each email against breach database
    for (const emailData of emails) {
      const breaches = await apiClient.checkEmailBreaches(emailData.email);
      
      if (breaches && breaches.length > 0) {
        // Check if this is a new breach
        const existingBreaches = await storageManager.getBreachesForEmail(emailData.email);
        
        for (const breach of breaches) {
          // Check if we already know about this breach
          const isNew = !existingBreaches.some(
            eb => eb.domain === breach.domain && eb.breachDate === breach.breachDate
          );

          if (isNew) {
            // Store the breach
            await storageManager.addBreach({
              email: emailData.email,
              domain: breach.domain || domain,
              breachDate: breach.BreachDate || new Date().toISOString(),
              description: breach.Description || '',
              dataClasses: breach.DataClasses || []
            });

            // Update email breach count
            await storageManager.incrementEmailBreachCount(emailData.id);

            // Send notification
            await notificationManager.showBreachNotification(
              emailData.email,
              breach.domain || domain
            );

            // Send email alert (if enabled)
            const settings = await storageManager.getSettings();
            if (settings.emailAlertsEnabled) {
              await notificationManager.sendEmailAlert(
                emailData.email,
                breach.domain || domain
              );
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('Error checking breaches:', error);
  }
}

// Periodic check for all emails (not domain-specific)
async function performPeriodicCheck() {
  try {
    const emails = await storageManager.getEmails();
    
    for (const emailData of emails) {
      const breaches = await apiClient.checkEmailBreaches(emailData.email);
      
      if (breaches && breaches.length > 0) {
        // Process new breaches
        const existingBreaches = await storageManager.getBreachesForEmail(emailData.email);
        
        for (const breach of breaches) {
          const isNew = !existingBreaches.some(
            eb => eb.domain === breach.Name && eb.breachDate === breach.BreachDate
          );

          if (isNew) {
            await storageManager.addBreach({
              email: emailData.email,
              domain: breach.Name,
              breachDate: breach.BreachDate,
              description: breach.Description,
              dataClasses: breach.DataClasses
            });

            await storageManager.incrementEmailBreachCount(emailData.id);
            await notificationManager.showBreachNotification(emailData.email, breach.Name);
            
            const settings = await storageManager.getSettings();
            if (settings.emailAlertsEnabled) {
              await notificationManager.sendEmailAlert(emailData.email, breach.Name);
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('Error in periodic check:', error);
  }
}

// Handle notification clicks
chrome.notifications.onClicked.addListener(async (notificationId) => {
  chrome.notifications.clear(notificationId);
  chrome.runtime.openOptionsPage();
});

// Initialize on extension install
chrome.runtime.onInstalled.addListener(async () => {
  console.log('Email Breach Monitor installed');
  
  // Set default settings
  await storageManager.initializeSettings();
  
  // Create periodic check alarm
  chrome.alarms.create('periodicBreachCheck', { periodInMinutes: 60 });
});

