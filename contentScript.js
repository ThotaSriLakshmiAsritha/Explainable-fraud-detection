// Prevent double injection when script is executed multiple times
if (window.__reader_content_script_installed) {
  console.log('Reader content script already installed');
} else {
  window.__reader_content_script_installed = true;

  console.log('Content Script loaded');

  const SELECTORS = {
  gmail: {
    subject: 'h2[data-subject-threading], h2',
    from: '.hP, .gD, [data-email]',
    body: '.a3s.aiL, .a3s.ajx, .msg, .h7 .mGp, [role="main"] .mGp'
  }
};

function isGmail() { return location.hostname.includes('mail.google.com'); }
function isWhatsApp() { return location.hostname.includes('web.whatsapp.com'); }
function isTelegram() { return location.hostname.includes('web.telegram.org'); }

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
    
    // Gmail subject - prefer the subject inside the main conversation view to avoid picking UI/search text
    let subjectEl = null;
    try {
      const main = document.querySelector('[role="main"]');
      if (main) {
        subjectEl = main.querySelector('h2.hP, h2[role="heading"], [data-subject]');
      }
    } catch (e) {}
    if (!subjectEl) subjectEl = document.querySelector('[data-subject]') || document.querySelector('h2.hP, h2');
    if (subjectEl) {
      emailData.subject = (subjectEl.getAttribute('data-subject') || subjectEl.innerText || subjectEl.textContent || '').trim();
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

    emailData.platform = 'gmail';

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

  function extractWhatsAppData() {
    const data = { subject: '', from: '', fromEmail: '', to: '', body: '', links: [] };

    try {
      // Chat title/header
      const titleSelectors = ['header div[title]', 'header span[title]', 'header ._21nHd', 'header ._2S1VP'];
      for (const sel of titleSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText) { data.subject = el.getAttribute('title') || el.innerText.trim(); break; }
      }

      // Get last few visible messages
      const messageAreaSelectors = ['div[role="region"]', '#main .copyable-area', 'div[data-testid="conversation-panel-messages"]', '#main'];
      let container = null;
      for (const s of messageAreaSelectors) { container = document.querySelector(s); if (container) break; }

      let texts = [];
      if (container) {
        const msgTextEls = container.querySelectorAll('span.selectable-text, div.copyable-text, span._3Whw5');
        msgTextEls.forEach(el => {
          const txt = el.innerText || el.textContent || '';
          if (txt.trim()) texts.push(txt.trim());
        });
        // Try to infer sender from last message's data-pre-plain-text (group chats)
        if (msgTextEls.length > 0) {
          try {
            const lastEl = msgTextEls[msgTextEls.length - 1];
            let pre = null;
            const closestWith = lastEl.closest('[data-pre-plain-text]');
            if (closestWith) pre = closestWith.getAttribute('data-pre-plain-text');
            if (!pre && lastEl.getAttribute) pre = lastEl.getAttribute('data-pre-plain-text');
            if (pre) {
              const m = pre.match(/,\s*([^:]+?):/);
              if (m && m[1]) {
                data.from = m[1].trim();
              }
            }
          } catch (e) {
            // ignore
          }
        }
      } else {
        // fallback: grab any visible selectable-text
        const fallback = document.querySelectorAll('span.selectable-text, div.copyable-text');
        fallback.forEach(el => { if ((el.innerText||el.textContent||'').trim()) texts.push((el.innerText||el.textContent).trim()); });
      }

      // Use last N messages for body
      if (texts.length > 0) {
        const last = texts.slice(-6).join('\n\n');
        data.body = trimAndCleanText(last);
      }

      // links
      const linkSet = new Set();
      if (container) {
        const aels = container.querySelectorAll('a[href]');
        aels.forEach(a => {
          const href = a.getAttribute('href');
          if (href && !href.startsWith('#')) {
            try { const dec = decodeURIComponent(href); linkSet.add(dec); } catch(e){ linkSet.add(href); }
          }
        });
      }
      data.links = Array.from(linkSet).map(u => ({ text: u, href: u }));
      data.platform = 'whatsapp';

      // If no explicit sender found, fall back to chat title
      if (!data.from) {
        try {
          const titleEl = document.querySelector('header div[title], header span[title], header ._21nHd, header ._2S1VP');
          if (titleEl) data.from = titleEl.getAttribute('title') || titleEl.innerText || data.from;
        } catch (e) {}
      }

      return data;
    } catch (e) {
      console.error('WhatsApp extraction error', e);
      return data;
    }
  }

  function extractTelegramData() {
    const data = { subject: '', from: '', fromEmail: '', to: '', body: '', links: [] };
    try {
      // Title / chat name detection (web.telegram.org variations)
      const titleSelectors = [
        'header .peer_title',
        'header .tg_head_peer_title',
        'header h1',
        '.chat-info .title',
        '.chat__title',
        '.chat-title',
        '.tg_head_peer_title'
      ];
      for (const sel of titleSelectors) {
        const el = document.querySelector(sel);
        if (el && (el.innerText || el.textContent)) { data.subject = (el.innerText || el.textContent).trim(); break; }
      }

      // Find the messages container by choosing the element that contains the most message-like children.
      const messageSelectors = [
        '.im_history_messages',
        '.im_history_scrollable_wrap',
        '.messages',
        '.tgme_widget_message_list',
        '.ListView',
        '.message_list',
        '.chat-list',
        '.im_history_messages_wrap'
      ];

      // message element candidates
      const msgSelectors = [
        '.message',
        '.message_wrap',
        '.tgme_widget_message',
        '.tgme_widget_message_text',
        '.im_message',
        '.bubble',
        '.message_text',
        '.text'
      ];

      let bestContainer = null;
      let bestCount = 0;

      // check each message container candidate and pick the one with most message elements
      for (const s of messageSelectors) {
        const cand = document.querySelectorAll(s);
        if (!cand) continue;
        for (const el of cand) {
          let count = 0;
          for (const m of msgSelectors) {
            const found = el.querySelectorAll(m);
            if (found) count += found.length;
          }
          if (count > bestCount) { bestCount = count; bestContainer = el; }
        }
      }

      let container = bestContainer;

      // If we didn't find a strong candidate, fallback to global search for message elements
      let msgEls = [];
      if (container) {
        for (const sel of msgSelectors) {
          const found = container.querySelectorAll(sel);
          if (found && found.length > 0) { msgEls = Array.from(found); break; }
        }
      }

      if (msgEls.length === 0) {
        // global fallback: find the container with most matches across document
        let globalBest = null; let globalBestCount = 0;
        for (const sel of msgSelectors) {
          const found = document.querySelectorAll(sel);
          if (found && found.length > globalBestCount) { globalBestCount = found.length; globalBest = found; }
        }
        if (globalBest) msgEls = Array.from(globalBest);
      }

      const texts = [];
      const linkSet = new Set();
      let lastSender = '';

      // Helper selectors for sender and text inside a message element
      const senderSelectors = ['.from_name', '.tgme_widget_message_author', '.message__sender', '.im_message_peer', '.from'];
      const textSelectors = ['.text', '.message_text', '.tgme_widget_message_text', '.message__text', '.im_message_text'];

      for (const el of msgEls) {
        try {
          // extract sender
          let sender = '';
          for (const s of senderSelectors) {
            const se = el.querySelector(s);
            if (se && (se.innerText || se.textContent)) { sender = (se.innerText || se.textContent).trim(); break; }
          }

          // extract message text
          let messageText = '';
          for (const tsel of textSelectors) {
            const te = el.querySelector(tsel);
            if (te && (te.innerText || te.textContent)) { messageText = (te.innerText || te.textContent).trim(); break; }
          }
          if (!messageText) {
            // fallback to innerText of the element if it looks like text
            const candidate = (el.innerText || el.textContent || '').trim();
            if (candidate && candidate.length < 2000) messageText = candidate;
          }

          if (messageText) {
            // ignore UI rows that look like sidebar items (very short label list like 'Add AccountMy Profile...')
            const trimmed = messageText.trim();
            if (trimmed.length > 2 && !/Add Account|My Profile|Saved Messages|Contacts|Settings|More|New Channel|New Group|New Message|Mark all as read/i.test(trimmed)) {
              if (sender) lastSender = sender;
              const line = sender ? `${sender}: ${messageText}` : messageText;
              texts.push(line);
            }
          }

          // collect links inside this message
          const aels = el.querySelectorAll('a[href]');
          aels.forEach(a => {
            const href = a.getAttribute('href');
            if (href && !href.startsWith('javascript:') && !href.startsWith('#')) {
              try { linkSet.add(decodeURIComponent(href)); } catch (e) { linkSet.add(href); }
            }
          });
        } catch (e) {
          // ignore element errors
        }
      }

      // Use last few messages to build body
      if (texts.length > 0) data.body = trimAndCleanText(texts.slice(-8).join('\n\n'));

      data.links = Array.from(linkSet).map(u => ({ text: u, href: u }));

      // If we detected senders, set the last sender as `from`
      if (lastSender) data.from = lastSender;

      // If no explicit subject/chat name, attempt to read header username/peer
      if (!data.subject) {
        try {
          const hdr = document.querySelector('.im_dialog_peer, .peer_title, .tg_head_peer_title, .chat-info .title');
          if (hdr && (hdr.innerText || hdr.textContent)) data.subject = (hdr.innerText || hdr.textContent).trim();
        } catch (e) {}
      }

      data.platform = 'telegram';
      return data;
    } catch (e) {
      console.error('Telegram extraction error', e);
      return data;
    }
  }

function watchForEmailChanges() {
  const container = document.body;
  if (!container) return;

  let lastSentData = null;
  let debounceTimer = null;
  let lastExtractedEmail = '';

  const sendEmailData = () => {
    let emailData = {};

    if (isGmail()) emailData = extractEmailData();
    else if (isWhatsApp()) emailData = extractWhatsAppData();
    else if (isTelegram()) emailData = extractTelegramData();
    else emailData = {};

    if (emailData && (emailData.body || emailData.subject)) {
      const dataString = JSON.stringify(emailData);
      if (dataString !== lastSentData || (emailData.fromEmail || '') !== lastExtractedEmail) {
        lastSentData = dataString;
        lastExtractedEmail = emailData.fromEmail || '';
        console.log('📨 Sending data - From:', emailData.fromEmail || emailData.from, 'Subject:', emailData.subject);
        chrome.runtime.sendMessage({ action: 'updateEmail', data: emailData }, (response) => {
          if (chrome.runtime.lastError) console.log('⚠️ Background service worker not ready yet');
          else if (response?.success) console.log('✓ Data sent to background');
        });
      }
    } else {
      console.log('⚠️ No content found for this page');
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
    let emailData = {};
    if (isGmail()) emailData = extractEmailData();
    else if (isWhatsApp()) emailData = extractWhatsAppData();
    else if (isTelegram()) emailData = extractTelegramData();

    console.log('Extracted data for popup:', emailData);

    if (emailData.subject || emailData.body) {
      chrome.runtime.sendMessage({ action: 'updateEmail', data: emailData }, (response) => {
        console.log('Data sent to background:', response);
        sendResponse({ success: true });
      });
    } else {
      console.log('No data found');
      sendResponse({ success: false, error: 'No content found' });
    }
  }
});

// Also watch for visibility changes and user interactions that might switch emails
window.addEventListener('focus', () => {
  let emailData = {};
  if (isGmail()) emailData = extractEmailData();
  else if (isWhatsApp()) emailData = extractWhatsAppData();
  else if (isTelegram()) emailData = extractTelegramData();
  if (emailData.body || emailData.subject) {
    chrome.runtime.sendMessage({ action: 'updateEmail', data: emailData }).catch(() => console.log('Background not ready'));
  }
});

let lastUrl = window.location.href;
setInterval(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    console.log('URL changed, extracting new email');
    setTimeout(() => {
      let emailData = {};
      if (isGmail()) emailData = extractEmailData();
      else if (isWhatsApp()) emailData = extractWhatsAppData();
      else if (isTelegram()) emailData = extractTelegramData();
      if (emailData.body || emailData.subject) {
        chrome.runtime.sendMessage({ action: 'updateEmail', data: emailData }).catch(() => console.log('Background not ready'));
      }
    }, 300);
  }
}, 500);

document.addEventListener('keydown', (e) => {
  if ((e.key === 'j' || e.key === 'k') && !e.ctrlKey && !e.metaKey) {
    setTimeout(() => {
      let emailData = {};
      if (isGmail()) emailData = extractEmailData();
      else if (isWhatsApp()) emailData = extractWhatsAppData();
      else if (isTelegram()) emailData = extractTelegramData();
      if (emailData.body || emailData.subject) {
        chrome.runtime.sendMessage({ action: 'updateEmail', data: emailData }).catch(() => console.log('Background not ready'));
      }
    }, 300);
  }
}, true);

}

