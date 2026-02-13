const popupContent = document.getElementById('popupContent');
const refreshBtn = document.getElementById('refreshBtn');
let lastEmailData = null;

console.log('📧 Popup script loaded');

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatText(text) {
  if (!text) return '';
  let cleaned = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  cleaned = cleaned.replace(/[ \t]+/g, ' ');
  return cleaned;
}

function displayEmail(emailData) {
  if (!emailData || (!emailData.body && !emailData.subject)) {
    console.log('No valid email data to display');
    popupContent.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📬</div>
        <div class="empty-text">No email loaded yet</div>
        <div class="empty-hint">Open an email in Gmail to view it here</div>
        <div style="margin-top: 10px; font-size: 11px; color: #6b7280;">
          <button id="debugBtn" style="padding: 5px 10px; background: #3b82f6; color: white; border: none; border-radius: 4px; cursor: pointer;">Debug</button>
        </div>
      </div>
    `;
    
    setTimeout(() => {
      const debugBtn = document.getElementById('debugBtn');
      if (debugBtn) {
        debugBtn.addEventListener('click', () => {
          chrome.tabs.query({ url: '*://mail.google.com/*', active: true }, (tabs) => {
            if (tabs.length > 0) {
              chrome.tabs.sendMessage(tabs[0].id, { action: 'sendCurrentEmail' }, (response) => {
                console.log('Debug response:', response);
                if (response?.success) {
                  setTimeout(loadEmail, 500);
                } else {
                  alert('Could not extract email. Make sure an email is open in Gmail.');
                }
              }).catch((err) => {
                console.log('Debug error:', err);
                alert('Content script not responding. Reload Gmail and try again.');
              });
            } else {
              alert('Gmail tab not found. Make sure Gmail is open.');
            }
          });
        });
      }
    }, 100);
    
    lastEmailData = null;
    return;
  }

  let linksHtml = '';
  if (emailData.links && emailData.links.length > 0) {
    linksHtml = `
      <div class="email-links">
        <div class="email-links-title">🔗 Links (${emailData.links.length})</div>
        <div class="email-links-list">
          ${emailData.links.map(link => `
            <div class="email-link-item">
              <div class="link-text">${escapeHtml(link.text)}</div>
              <div class="link-url">${escapeHtml(link.href)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  const html = `
    <div class="email-section">
      <div class="email-header">
        <div class="email-subject">${escapeHtml(emailData.subject || 'No Subject')}</div>
        <div class="email-meta">
          <div class="meta-item">
            <span class="meta-label">From:</span>
            <span class="meta-value">
              ${escapeHtml(emailData.from || 'Unknown')}
              ${emailData.fromEmail ? `<br><span style="font-size: 11px; color: #9ca3af;">&lt;${escapeHtml(emailData.fromEmail)}&gt;</span>` : ''}
            </span>
          </div>
          <div class="meta-item">
            <span class="meta-label">To:</span>
            <span class="meta-value">${escapeHtml(emailData.to || 'Unknown')}</span>
          </div>
        </div>
      </div>
      
      <div class="email-body">${formatText(emailData.body || '')}</div>
      
      ${linksHtml}
      
      <div class="email-timestamp">
        ${emailData.timestamp ? `Last updated: ${emailData.timestamp}` : 'Just now'}
      </div>
    </div>
  `;

  popupContent.innerHTML = html;
  lastEmailData = emailData;
}

function loadEmail() {
  // First, try to get from storage (persistent data)
  chrome.storage.local.get(['lastEmail'], (result) => {
    console.log('Checking storage for email:', result);
    if (result.lastEmail && result.lastEmail.subject) {
      console.log('✓ Found email in storage');
      displayEmail(result.lastEmail);
    } else {
      console.log('No email in storage, requesting from background...');
      // If no data in storage, request from background script
      chrome.runtime.sendMessage({ action: 'getEmail' }, (response) => {
        if (chrome.runtime.lastError) {
          console.log('Error communicating with background:', chrome.runtime.lastError);
          displayEmail(null);
        } else if (response?.email && (response.email.subject || response.email.body)) {
          console.log('✓ Got email from background');
          displayEmail(response.email);
        } else {
          console.log('No email data available');
          displayEmail(null);
        }
      });
    }
  });
}

function loadEmailIfChanged() {
  // Only reload if email data actually changed
  chrome.storage.local.get(['lastEmail'], (result) => {
    if (result.lastEmail && (result.lastEmail.subject || result.lastEmail.body)) {
      const newDataStr = JSON.stringify(result.lastEmail);
      const oldDataStr = JSON.stringify(lastEmailData);
      
      // Only update if the data is different
      if (newDataStr !== oldDataStr) {
        console.log('📨 Email data changed, updating display');
        displayEmail(result.lastEmail);
      }
    }
  });
}

function refreshEmail() {
  console.log('🔄 Refreshing email...');
  refreshBtn.style.transform = 'rotate(0deg)';
  refreshBtn.style.opacity = '0.5';
  
  // Query the active Gmail tab and request it to send current email data
  chrome.tabs.query({ url: '*://mail.google.com/*', active: true }, (tabs) => {
    if (tabs.length > 0) {
      console.log('Found Gmail tab, requesting email data...');
      chrome.tabs.sendMessage(tabs[0].id, { action: 'sendCurrentEmail' }, (response) => {
        refreshBtn.style.opacity = '1';
        console.log('Refresh response:', response);
        if (response?.success) {
          // Email data is being sent, wait a moment then reload
          setTimeout(loadEmail, 500);
        } else {
          alert('Could not extract email from Gmail.');
        }
      }).catch((err) => {
        console.log('Refresh error:', err);
        refreshBtn.style.opacity = '1';
        alert('Content script not responding. Please reload Gmail tab.');
        loadEmail();
      });
    } else {
      console.log('No Gmail tab found');
      refreshBtn.style.opacity = '1';
      alert('Gmail tab not found. Please open Gmail first.');
      loadEmail();
    }
  });
}

// Load email when popup opens
document.addEventListener('DOMContentLoaded', () => {
  console.log('Popup DOM loaded, requesting email...');
  loadEmail();
});

// Refresh button click handler
refreshBtn.addEventListener('click', refreshEmail);

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateEmail') {
    loadEmailIfChanged();
  }
});

// Check for updates every 5 seconds, but only reload if data changed
setInterval(loadEmailIfChanged, 5000);
