let currentEmailData = {
  subject: '',
  from: '',
  fromEmail: '',
  to: '',
  body: '',
  timestamp: null,
  links: []
};

chrome.runtime.onInstalled.addListener(r => {
  if(r.reason == 'install'){
    chrome.tabs.create({
      url: 'onboarding-page.html'
    });
  }
});

chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
  if (tab.url && tab.url.includes('mail.google.com')) {
    chrome.scripting.executeScript({
      files: ['contentScript.js'],
      target: {tabId: tabId}
    });
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateEmail') {
    currentEmailData = {
      subject: request.data.subject || 'No Subject',
      from: request.data.from || 'Unknown Sender',
      fromEmail: request.data.fromEmail || '',
      to: request.data.to || 'Unknown',
      body: request.data.body || 'No content',
      links: request.data.links || [],
      timestamp: new Date().toLocaleString()
    };

    chrome.storage.local.set({ lastEmail: currentEmailData }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  if (request.action === 'getEmail') {
    sendResponse({ email: currentEmailData });
  }
});
