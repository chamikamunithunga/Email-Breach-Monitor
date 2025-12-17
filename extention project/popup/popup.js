import { StorageManager } from '../utils/storage.js';

const storageManager = new StorageManager();
const emailForm = document.getElementById('emailForm');
const emailInput = document.getElementById('emailInput');
const emailsList = document.getElementById('emailsList');
const recentBreachesSection = document.getElementById('recentBreachesSection');
const breachesList = document.getElementById('breachesList');
const settingsLink = document.getElementById('settingsLink');
const viewAllLink = document.getElementById('viewAllLink');

// Load and display emails on popup open
async function loadEmails() {
  const emails = await storageManager.getEmails();
  const breaches = await storageManager.getRecentBreaches(5);
  
  displayEmails(emails);
  displayBreaches(breaches);
}

function displayEmails(emails) {
  if (emails.length === 0) {
    emailsList.innerHTML = '<p class="empty-state">No emails added yet</p>';
    return;
  }

  emailsList.innerHTML = emails.map(email => `
    <div class="email-item">
      <div class="email-info">
        <div class="email-address">${email.email}</div>
        <div class="breach-count">${email.breachCount || 0} breach(es) found</div>
      </div>
      <button class="remove-btn" data-id="${email.id}">Remove</button>
    </div>
  `).join('');

  // Add event listeners to remove buttons
  emailsList.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      await storageManager.removeEmail(id);
      loadEmails();
    });
  });
}

function displayBreaches(breaches) {
  if (breaches.length === 0) {
    recentBreachesSection.style.display = 'none';
    return;
  }

  recentBreachesSection.style.display = 'block';
  breachesList.innerHTML = breaches.map(breach => `
    <div class="breach-item">
      <div class="breach-domain">${breach.domain}</div>
      <div class="breach-date">Found: ${new Date(breach.breachDate).toLocaleDateString()}</div>
    </div>
  `).join('');
}

// Handle email form submission
emailForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = emailInput.value.trim().toLowerCase();
  
  if (!email) return;

  try {
    await storageManager.addEmail(email);
    emailInput.value = '';
    await loadEmails();
    
    // Show success feedback
    const btn = document.getElementById('addEmailBtn');
    const originalText = btn.textContent;
    const originalBg = btn.style.background;
    const originalColor = btn.style.color;
    const originalBorder = btn.style.border;
    btn.textContent = 'Added!';
    btn.style.background = '#00ff41';
    btn.style.color = '#000';
    btn.style.border = '2px solid #00ff41';
    btn.style.boxShadow = '0 0 25px rgba(0, 255, 65, 1)';
    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = originalBg || '';
      btn.style.color = originalColor || '';
      btn.style.border = originalBorder || '';
      btn.style.boxShadow = '';
    }, 2000);
  } catch (error) {
    console.error('Error adding email:', error);
    alert('Failed to add email. Please try again.');
  }
});

// Settings link
settingsLink.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// View all breaches link
viewAllLink.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// Initialize
loadEmails();

