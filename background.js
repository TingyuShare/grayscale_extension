// ==================================================================
// Core Logic
// ==================================================================

function applyGrayscaleLogic(tab) {
  if (!tab || !tab.id || !tab.url || !tab.url.startsWith('http')) {
    return;
  }

  const tabId = tab.id;
  const url = new URL(tab.url);
  const domain = url.hostname;

  const settingKeys = ['isEnabled', 'disabledDomains', 'scheduleEnabled', 'startTime', 'endTime'];
  chrome.storage.sync.get(settingKeys, (settings) => {
    // 1. Domain is always the highest priority override
    const disabledDomains = settings.disabledDomains || [];
    if (disabledDomains.some(d => d && domain.includes(d))) {
      removeGrayscale(tabId);
      return;
    }

    // 2. Decide if grayscale should be active based on settings
    let shouldBeGray;
    if (settings.scheduleEnabled) {
      // If schedule is ON, the decision is based ONLY on time
      shouldBeGray = isWithinScheduledTime(settings);
    } else {
      // If schedule is OFF, the decision is based ONLY on the manual toggle
      shouldBeGray = settings.isEnabled;
    }

    // 3. Apply or remove the CSS
    if (shouldBeGray) {
      applyGrayscale(tabId);
    } else {
      removeGrayscale(tabId);
    }
  });
}

function isWithinScheduledTime(settings) {
  if (!settings.scheduleEnabled || typeof settings.startTime !== 'string' || typeof settings.endTime !== 'string' || !settings.startTime.includes(':') || !settings.endTime.includes(':')) {
    return false; // If schedule isn't properly enabled/configured, it's not "within the time"
  }
  
  const now = new Date();
  const [startHour, startMinute] = settings.startTime.split(':').map(Number);
  const [endHour, endMinute] = settings.endTime.split(':').map(Number);
  const startTime = new Date();
  startTime.setHours(startHour, startMinute, 0, 0);
  const endTime = new Date();
  endTime.setHours(endHour, endMinute, 0, 0);
  if (endTime < startTime) {
    return now >= startTime || now < endTime;
  } else {
    return now >= startTime && now < endTime;
  }
}

function updateAllTabs() {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(applyGrayscaleLogic);
  });
}

function applyGrayscale(tabId) {
  chrome.scripting.insertCSS({
    target: { tabId: tabId },
    files: ['content.css']
  }).catch(err => {});
}

function removeGrayscale(tabId) {
  chrome.scripting.removeCSS({
    target: { tabId: tabId },
    files: ['content.css']
  }).catch(err => {});
}

// Helper function to show the "schedule active" notification
function showScheduleActiveNotification() {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icon_on.png',
    title: 'Schedule Active',
    message: 'The daily schedule is active. Please disable it in the popup to use the manual toggle.'
  });
}


// ==================================================================
// Event Listeners
// ==================================================================

chrome.runtime.onInstalled.addListener(initializeSettings);
chrome.runtime.onStartup.addListener(initializeSettings);

function initializeSettings() {
    chrome.storage.sync.get(null, (settings) => {
        chrome.storage.sync.set({
            isEnabled: settings.isEnabled !== false,
            disabledDomains: settings.disabledDomains || [],
            scheduleEnabled: settings.scheduleEnabled || false,
            startTime: settings.startTime || '22:00',
            endTime: settings.endTime || '07:00'
        });
    });
    chrome.alarms.create('schedule-check', { periodInMinutes: 1 });
    updateAllTabs();
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    applyGrayscaleLogic(tab);
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'schedule-check') {
    updateAllTabs();
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-grayscale") {
    chrome.storage.sync.get('scheduleEnabled', (settings) => {
      if (settings.scheduleEnabled) {
        showScheduleActiveNotification();
      } else {
        // Toggle the manual state
        chrome.storage.sync.get('isEnabled', (data) => {
            chrome.storage.sync.set({ isEnabled: !data.isEnabled }, updateAllTabs);
        });
      }
    });
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'settings-updated') {
    updateAllTabs();
  } else if (request.action === 'show-schedule-active-notification') {
    showScheduleActiveNotification();
  }
  return true;
});