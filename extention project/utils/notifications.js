// Notification Manager for browser and email notifications

export class NotificationManager {
  constructor() {
    this.NOTIFICATION_IDS = {
      BREACH_DETECTED: 'breach_detected'
    };
  }

  // Show browser notification
  async showBreachNotification(email, domain) {
    try {
      const notificationId = `${this.NOTIFICATION_IDS.BREACH_DETECTED}_${Date.now()}`;
      
      await chrome.notifications.create(notificationId, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title: '🚨 Data Breach Detected',
        message: `Your email ${email} was found in a breach from ${domain}`,
        priority: 2,
        buttons: [
          { title: 'View Details' }
        ]
      });
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  // Send email alert (requires backend service)
  async sendEmailAlert(email, domain) {
    try {
      // Option 1: Use a backend service
      // This would require you to set up a server (Firebase Functions, AWS Lambda, etc.)
      // that can send emails via SendGrid, AWS SES, or similar
      
      const backendUrl = await this.getBackendUrl();
      
      if (!backendUrl) {
        console.log('Email alerts disabled - no backend URL configured');
        return;
      }

      const response = await fetch(`${backendUrl}/send-alert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          domain: domain,
          timestamp: new Date().toISOString()
        })
      });

      if (!response.ok) {
        throw new Error('Failed to send email alert');
      }

      console.log('Email alert sent successfully');
    } catch (error) {
      console.error('Error sending email alert:', error);
      // Don't throw - email alerts are non-critical
    }
  }

  // Get backend URL from storage
  async getBackendUrl() {
    const result = await chrome.storage.sync.get('backend_url');
    return result.backend_url || null;
  }

  // Clear notification
  async clearNotification(notificationId) {
    try {
      await chrome.notifications.clear(notificationId);
    } catch (error) {
      console.error('Error clearing notification:', error);
    }
  }
}

