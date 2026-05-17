function isAIMode(url?: string): boolean {
  if (!url) return false;
  try {
    const urlObj = new URL(url);
    return urlObj.searchParams.get('udm') === '50';
  } catch {
    return false;
  }
}

async function safeUpdateMenu(visible: boolean) {
  try {
    await chrome.contextMenus.update('copyFullConversation', { visible });
  } catch (error) {
    // If update fails, it means the menu item doesn't exist.
    // This can happen during development or due to race conditions.
    // We attempt to create it here as a fallback.
    chrome.contextMenus.create({
      id: 'copyFullConversation',
      title: 'Copy Full Conversation',
      contexts: ['page'],
      documentUrlPatterns: ['https://www.google.com/*', 'https://www.google.*/*', 'https://www.google.com.*/*', 'https://www.google.co.*/*'],
      visible: visible
    }, () => {
      // Ignore "already exists" error in callback
      if (chrome.runtime.lastError) {
        console.debug('Context menu creation fallback status:', chrome.runtime.lastError.message);
      }
    });
  }
}

function updatePluginState(tabId: number, url?: string) {
  const active = isAIMode(url);
  
  if (active) {
    chrome.action.enable(tabId);
    chrome.action.setIcon({
      tabId: tabId,
      path: {
        "16": "icons/icon16.png",
        "32": "icons/icon32.png",
        "48": "icons/icon48.png",
        "128": "icons/icon128.png"
      }
    });
    safeUpdateMenu(true);
  } else {
    chrome.action.disable(tabId);
    chrome.action.setIcon({
      tabId: tabId,
      path: {
        "16": "icons/icon16-gray.png",
        "32": "icons/icon32-gray.png",
        "48": "icons/icon48-gray.png",
        "128": "icons/icon128-gray.png"
      }
    });
    safeUpdateMenu(false);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'copyFullConversation',
    title: 'Copy Full Conversation',
    contexts: ['page'],
    documentUrlPatterns: ['https://www.google.com/*', 'https://www.google.*/*', 'https://www.google.com.*/*', 'https://www.google.co.*/*'],
    visible: false
  });
  
  chrome.action.disable();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.contextMenus.create({
    id: 'copyFullConversation',
    title: 'Copy Full Conversation',
    contexts: ['page'],
    documentUrlPatterns: ['https://www.google.com/*', 'https://www.google.*/*', 'https://www.google.com.*/*', 'https://www.google.co.*/*'],
    visible: false
  }, () => {
    // Ignore error if it already exists
    if (chrome.runtime.lastError) {
      console.debug('Context menu existence check on startup:', chrome.runtime.lastError.message);
    }
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    updatePluginState(tabId, tab.url);
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  updatePluginState(activeInfo.tabId, tab.url);
});

chrome.contextMenus.onClicked.addListener((info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => {
  if (!tab?.id) return;

  if (info.menuItemId === 'copyFullConversation') {
    chrome.tabs.sendMessage(tab.id, {
      action: 'copyFullConversation',
    });
  }
});
