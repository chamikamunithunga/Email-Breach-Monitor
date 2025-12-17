import { StorageManager } from '../utils/storage.js';

const storageManager = new StorageManager();

// Load settings and data
async function loadSettings() {
  const settings = await storageManager.getSettings();
  const emails = await storageManager.getEmails();
  const breaches = await storageManager.getBreaches();

  // Populate settings
  document.getElementById('notificationsEnabled').checked = settings.notificationsEnabled;
  document.getElementById('emailAlertsEnabled').checked = settings.emailAlertsEnabled;
  document.getElementById('checkInterval').value = settings.checkInterval || 60;

  // Load API key
  const result = await chrome.storage.sync.get('hibp_api_key');
  if (result.hibp_api_key) {
    document.getElementById('hibpApiKey').value = result.hibp_api_key;
  }

  // Display emails
  displayEmails(emails);
  
  // Display breaches
  displayBreaches(breaches);
}

function displayEmails(emails) {
  const list = document.getElementById('emailsList');
  
  if (emails.length === 0) {
    list.innerHTML = '<p class="setting-description">No emails added yet. Use the extension popup to add emails.</p>';
    return;
  }

  list.innerHTML = emails.map(email => `
    <div class="email-item">
      <div class="email-info">
        <div class="email-address">${email.email}</div>
        <div class="breach-count">${email.breachCount || 0} breach(es) found | Added: ${new Date(email.addedDate).toLocaleDateString()}</div>
      </div>
      <button class="remove-btn" data-id="${email.id}">Remove</button>
    </div>
  `).join('');

  // Add event listeners
  list.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      if (confirm('Are you sure you want to remove this email?')) {
        await storageManager.removeEmail(e.target.dataset.id);
        loadSettings();
      }
    });
  });
}

function displayBreaches(breaches) {
  const list = document.getElementById('breachesList');
  
  if (breaches.length === 0) {
    list.innerHTML = '<p class="setting-description">No breaches detected yet. Great job staying safe!</p>';
    return;
  }

  list.innerHTML = breaches
    .sort((a, b) => new Date(b.breachDate) - new Date(a.breachDate))
    .map(breach => `
    <div class="breach-item">
      <div class="breach-info">
        <div class="breach-domain">${breach.domain}</div>
        <div class="breach-date">
          Breach Date: ${new Date(breach.breachDate).toLocaleDateString()} | 
          Detected: ${new Date(breach.detectedDate).toLocaleDateString()}
        </div>
        ${breach.description ? `<p style="margin-top: 5px; font-size: 13px; color: #6c757d;">${breach.description}</p>` : ''}
      </div>
    </div>
  `).join('');
}

// Save settings
document.getElementById('saveBtn').addEventListener('click', async () => {
  const settings = {
    notificationsEnabled: document.getElementById('notificationsEnabled').checked,
    emailAlertsEnabled: document.getElementById('emailAlertsEnabled').checked,
    checkInterval: parseInt(document.getElementById('checkInterval').value)
  };

  await storageManager.updateSettings(settings);

  // Save API key
  const apiKey = document.getElementById('hibpApiKey').value.trim();
  if (apiKey) {
    await chrome.storage.sync.set({ hibp_api_key: apiKey });
  }

  // Show success message
  const btn = document.getElementById('saveBtn');
  const originalText = btn.textContent;
  const originalBg = btn.style.background;
  const originalColor = btn.style.color;
  btn.textContent = 'Saved!';
  btn.style.background = '#00ff41';
  btn.style.color = '#000';
  btn.style.boxShadow = '0 0 25px rgba(0, 255, 65, 1)';
  setTimeout(() => {
    btn.textContent = originalText;
    btn.style.background = originalBg || '';
    btn.style.color = originalColor || '';
    btn.style.boxShadow = '';
  }, 2000);
});

// Clear all data
document.getElementById('clearDataBtn').addEventListener('click', async () => {
  if (confirm('Are you sure you want to clear ALL data? This cannot be undone.')) {
    if (confirm('This will delete all emails, breaches, and settings. Continue?')) {
      await storageManager.clearAll();
      alert('All data cleared. The page will reload.');
      window.location.reload();
    }
  }
});

// Initialize
loadSettings();

