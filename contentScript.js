console.log(' Content Script loaded on Gmail page');

const SELECTORS = {
  subject: 'h2[data-subject-threading], h2',
  from: '.hP, .gD, [data-email]',
  body: '.a3s.aiL, .a3s.ajx, .msg, .h7 .mGp, [role="main"] .mGp'
};

function trimAndCleanText(text) {
  if (!text) return '';
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n')
    .replace(/\n\n+/g, '\n\n');}

function extractEmailData() {
  let emailData = {
    subject: '',
    from: '',
    fromEmail: '',
    to: '',
    body: '',
    links: []
  };

  try {
    
    const subjectEl = document.querySelector('[data-subject]');
    if (subjectEl) {
      emailData.subject = (subjectEl.getAttribute('data-subject') || subjectEl.innerText).trim();
    } else {
      const headingEl = document.querySelector('h2');
      if (headingEl) {
        emailData.subject = headingEl.innerText.trim();
      }
    }

    const senderNameEl = document.querySelector('.gD');
    if (senderNameEl) {
      emailData.from = senderNameEl.innerText.trim();
    }

    let senderEmail = '';
    
    const gsElements = document.querySelectorAll('.gs');
    if (gsElements.length > 0) {
      for (let gsEl of gsElements) {
        const text = gsEl.innerText || gsEl.textContent;
        const emailMatch = text.match(/[\w\.-]+@[\w\.-]+\.\w+/);
        if (emailMatch) {
          const email = emailMatch[0];
          if (!email.includes('engage@go.explore')) {
            senderEmail = email.trim();
            console.log('Found email in .gs:', senderEmail);
            break;
          }
        }
      }
    }
    
    if (!senderEmail && senderNameEl) {
      const parent = senderNameEl.parentElement;
      if (parent) {
        const emailSpan = parent.querySelector('span[email]');
        if (emailSpan) {
          const email = emailSpan.getAttribute('email');
          if (email && email.includes('@') && !email.includes('engage@go.explore')) {
            senderEmail = email.trim();
            console.log('Found email in span[email]:', senderEmail);
          }
        }
      }
    }
    
    if (!senderEmail) {
      const allEmailSpans = document.querySelectorAll('span[email]');
      if (allEmailSpans.length > 0) {
        for (let span of allEmailSpans) {
          const email = span.getAttribute('email');
          if (email && email.includes('@') && !email.includes('engage@go.explore')) {
            senderEmail = email.trim();
            console.log('Found email in filtered search:', senderEmail);
            break;
          }
        }
      }
    }
    
    if (!senderEmail && senderNameEl) {
      const ariaLabel = senderNameEl.getAttribute('aria-label');
      if (ariaLabel && ariaLabel.includes('@')) {
        const emailMatch = ariaLabel.match(/[\w\.-]+@[\w\.-]+\.\w+/);
        if (emailMatch && !emailMatch[0].includes('engage@go.explore')) {
          senderEmail = emailMatch[0].trim();
          console.log('Found email in aria-label:', senderEmail);
        }
      }
    }

    emailData.fromEmail = senderEmail;

    const toElements = document.querySelectorAll('[data-email]');
    if (toElements.length > 0) {
      emailData.to = (toElements[0].getAttribute('data-email') || toElements[0].innerText || 'You').trim();
    }

    let bodyText = '';
    const bodyElements = document.querySelectorAll('.a3s.aiL, .a3s.ajx, [role="main"] .mGp');
    
    for (const el of bodyElements) {
      const style = window.getComputedStyle(el);
      if (style.display !== 'none' && style.visibility !== 'hidden' && el.offsetHeight > 0) {
        bodyText = el.innerText || el.textContent || '';
        break;
      }
    }

    if (!bodyText) {
      const altBody = document.querySelector('.msg, .h7');
      if (altBody) {
        bodyText = altBody.innerText || altBody.textContent || '';
      }
    }

    emailData.body = trimAndCleanText(bodyText);

    const linkSet = new Set();
    let bodyContainer = null;
    
    const selectors = [
      '.a3s.aiL',
      '.a3s.ajx',
      '[role="main"] .mGp',
      '.msg',
      '.h7',
      '[role="main"]'
    ];
    
    for (const selector of selectors) {
      bodyContainer = document.querySelector(selector);
      if (bodyContainer) break;
    }
    
    if (bodyContainer) {
      const linkElements = bodyContainer.querySelectorAll('a[href]');
      console.log('Found links:', linkElements.length);
      
      linkElements.forEach(link => {
        const href = link.getAttribute('href');
        const text = link.innerText || link.textContent || '';
        
        if (href && !href.startsWith('mailto:') && !href.startsWith('#') && href.trim()) {
          let decodedUrl = href;
          try {
            if (decodedUrl.includes('%')) {
              decodedUrl = decodeURIComponent(href);
            }
          } catch (e) {
          }
          
          if (!linkSet.has(decodedUrl)) {
            linkSet.add(decodedUrl);
            emailData.links.push({
              text: text ? text.trim().substring(0, 100) : decodedUrl.substring(0, 100),
              href: decodedUrl
            });
          }
        }
      });
    } else {
      console.log('No body container found for link extraction');
      const urlRegex = /(https?:\/\/[^\s<>"{}|\\^`\[\]]*)/g;
      const urlMatches = bodyText.match(urlRegex);
      if (urlMatches) {
        urlMatches.forEach(url => {
          if (!linkSet.has(url)) {
            linkSet.add(url);
            emailData.links.push({
              text: url.substring(0, 100),
              href: url
            });
          }
        });
      }
    }

    console.log('=== EMAIL EXTRACTION DEBUG ===');
    console.log('Extracted email data:', {
      subject: emailData.subject,
      from: emailData.from,
      fromEmail: emailData.fromEmail,
      to: emailData.to
    });
    
    const debugGsElements = document.querySelectorAll('.gs');
    console.log(`.gs elements found (${debugGsElements.length}):`);
    debugGsElements.forEach((el, index) => {
      console.log(`  [${index}] "${el.innerText}"`);
    });
    
    const debugEmailSpans = document.querySelectorAll('span[email]');
    console.log(`span[email] elements found (${debugEmailSpans.length}):`);
    debugEmailSpans.forEach((span, index) => {
      console.log(`  [${index}] email="${span.getAttribute('email')}"`);
    });
    
    if (senderNameEl) {
      console.log('Sender name element (.gD):', senderNameEl.innerText);
    }
    
    return emailData;
  } catch (error) {
    console.error('Error extracting email data:', error);
    return emailData;
  }
}

function watchForEmailChanges() {
  const container = document.body;
  if (!container) return;

  let lastSentData = null;
  let debounceTimer = null;
  let lastExtractedEmail = '';

  const sendEmailData = () => {
    const emailData = extractEmailData();
    
    if (emailData.body || emailData.subject) {
      const dataString = JSON.stringify(emailData);
      
      if (dataString !== lastSentData || emailData.fromEmail !== lastExtractedEmail) {
        lastSentData = dataString;
        lastExtractedEmail = emailData.fromEmail;
        
        console.log('📨 Sending email data - From:', emailData.fromEmail || emailData.from, 'Subject:', emailData.subject);
        
        chrome.runtime.sendMessage({
          action: 'updateEmail',
          data: emailData
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.log('⚠️  Background service worker not ready yet');
          } else if (response?.success) {
            console.log('✓ Email data sent to background');
          }
        });
      }
    } else {
      console.log('⚠️  No email content found');
    }
  };

  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(sendEmailData, 500);
  });

  observer.observe(container, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-label', 'data-subject']
  });

  document.addEventListener('click', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(sendEmailData, 300);
  }, true);

  // Initial extraction attempt with delay
  console.log('Starting email watcher...');
  sendEmailData();
  
  setTimeout(sendEmailData, 1000);
  setTimeout(sendEmailData, 2000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', watchForEmailChanges);
} else {
  watchForEmailChanges();
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received message:', request.action);
  
  if (request.action === 'sendCurrentEmail') {
    const emailData = extractEmailData();
    console.log('Extracted email for popup:', emailData);
    
    if (emailData.subject || emailData.body) {
      chrome.runtime.sendMessage({
        action: 'updateEmail',
        data: emailData
      }, (response) => {
        console.log('Email sent to background:', response);
        sendResponse({ success: true });
      });
    } else {
      console.log('No email data found');
      sendResponse({ success: false, error: 'No email data found' });
    }
  }
});

// Also watch for visibility changes and user interactions that might switch emails
window.addEventListener('focus', () => {
  const emailData = extractEmailData();
  if (emailData.body || emailData.subject) {
    chrome.runtime.sendMessage({
      action: 'updateEmail',
      data: emailData
    }).catch(() => console.log('Background not ready'));
  }
});

let lastUrl = window.location.href;
setInterval(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    console.log('URL changed, extracting new email');
    setTimeout(() => {
      const emailData = extractEmailData();
      if (emailData.body || emailData.subject) {
        chrome.runtime.sendMessage({
          action: 'updateEmail',
          data: emailData
        }).catch(() => console.log('Background not ready'));
      }
    }, 300);
  }
}, 500);

document.addEventListener('keydown', (e) => {
  if ((e.key === 'j' || e.key === 'k') && !e.ctrlKey && !e.metaKey) {
    setTimeout(() => {
      const emailData = extractEmailData();
      if (emailData.body || emailData.subject) {
        chrome.runtime.sendMessage({
          action: 'updateEmail',
          data: emailData
        }).catch(() => console.log('Background not ready'));
      }
    }, 300);
  }
}, true);

