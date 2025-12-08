document.addEventListener('DOMContentLoaded', () => {
  // UI Elements
  const toggleSwitch = document.getElementById('toggleSwitch');
  const switchLabel = toggleSwitch.parentElement;
  const scheduleEnabledCheckbox = document.getElementById('schedule-enabled-checkbox');
  const startTimeInput = document.getElementById('start-time-input');
  const endTimeInput = document.getElementById('end-time-input');
  const disabledDomainsTextarea = document.getElementById('disabled-domains-textarea');

  const allSettingsKeys = [
    'isEnabled', 
    'disabledDomains', 
    'scheduleEnabled', 
    'startTime', 
    'endTime'
  ];

  // --- Functions ---

  // Reads all values from the UI and saves them to storage
  function saveSettings() {
    const isScheduleEnabled = scheduleEnabledCheckbox.checked;
    const settingsToSave = {
      scheduleEnabled: isScheduleEnabled,
      startTime: startTimeInput.value,
      endTime: endTimeInput.value,
      disabledDomains: disabledDomainsTextarea.value.split('\n').map(d => d.trim()).filter(d => d.length > 0),
      // If schedule is enabled, isEnabled is forced to true
      isEnabled: isScheduleEnabled ? true : toggleSwitch.checked
    };

    browser.storage.sync.set(settingsToSave, () => {
      // After saving, notify the background script to update everything
      browser.runtime.sendMessage({ action: 'settings-updated' });
    });
  }

  // Updates the UI's appearance based on whether the schedule is active
  function updateUIState(isScheduleEnabled, currentIsOn) {
    startTimeInput.disabled = !isScheduleEnabled;
    endTimeInput.disabled = !isScheduleEnabled;
    
    if (isScheduleEnabled) {
      toggleSwitch.checked = true;
      switchLabel.classList.add('switch-locked');
    } else {
      toggleSwitch.checked = currentIsOn;
      switchLabel.classList.remove('switch-locked');
    }
  }

  // --- Initial Load ---

  // Load initial state for all settings from storage
  browser.storage.sync.get(allSettingsKeys, (data) => {
    scheduleEnabledCheckbox.checked = !!data.scheduleEnabled;
    startTimeInput.value = data.startTime || '22:00';
    endTimeInput.value = data.endTime || '07:00';
    
    if (data.disabledDomains) {
      disabledDomainsTextarea.value = data.disabledDomains.join('\n');
    }

    updateUIState(!!data.scheduleEnabled, data.isEnabled !== false);
  });


  // --- Event Listeners for Autosaving ---

  // Handle clicks on the locked toggle
  toggleSwitch.addEventListener('click', (event) => {
    if (switchLabel.classList.contains('switch-locked')) {
      event.preventDefault();
      browser.runtime.sendMessage({ action: 'show-schedule-active-notification' });
    }
  });

  // Handle changes to the manual toggle (will only fire if not locked)
  toggleSwitch.addEventListener('change', saveSettings);

  // Handle schedule checkbox changes
  scheduleEnabledCheckbox.addEventListener('change', () => {
    updateUIState(scheduleEnabledCheckbox.checked, toggleSwitch.checked);
    saveSettings();
  });

  // Handle changes to other inputs
  startTimeInput.addEventListener('change', saveSettings);
  endTimeInput.addEventListener('change', saveSettings);
  disabledDomainsTextarea.addEventListener('blur', saveSettings);
});