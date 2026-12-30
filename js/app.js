const DEFAULT_LOCATION = {
  name: 'نبروه - الدقهلية',
  lat: 31.124,
  lng: 31.301,
  tz: 2
};

const REMINDER_MESSAGES = [
  'صلِّ على النبي ﷺ',
  'اللهم صلِّ وسلم على نبينا محمد',
  'أستغفر الله العظيم وأتوب إليه',
  'سبحان الله وبحمده، سبحان الله العظيم'
];

const AppState = {
  getLocation() {
    try {
      return JSON.parse(localStorage.getItem('noor_loc')) || DEFAULT_LOCATION;
    } catch {
      return DEFAULT_LOCATION;
    }
  },
  setLocation(loc) {
    localStorage.setItem('noor_loc', JSON.stringify(loc));
  },
  getReminderConfig() {
    try {
      return JSON.parse(localStorage.getItem('noor_reminder')) || {
        enabled: true,
        intervalMinutes: 15,
        message: REMINDER_MESSAGES[0]
      };
    } catch {
      return { enabled: true, intervalMinutes: 15, message: REMINDER_MESSAGES[0] };
    }
  },
  setReminderConfig(cfg) {
    localStorage.setItem('noor_reminder', JSON.stringify(cfg));
    startReminderLoop();
  }
};

let reminderTimer = null;

async function requestNotificationPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

function showLocalReminder(customText) {
  const cfg = AppState.getReminderConfig();
  const body = customText || (cfg.message === 'ALL'
    ? REMINDER_MESSAGES[Math.floor(Math.random() * REMINDER_MESSAGES.length)]
    : cfg.message);

  if ('Notification' in window && Notification.permission === 'granted') {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then(reg => {
        reg.showNotification('نور الإسلام', {
          body,
          icon: './manifest.json',
          vibrate: [180, 80, 180],
          tag: 'noor-dhikr'
        });
      });
    } else {
      new Notification('نور الإسلام', { body });
    }
  }
}

function startReminderLoop() {
  if (reminderTimer) clearInterval(reminderTimer);
  const cfg = AppState.getReminderConfig();
  if (!cfg.enabled) return;
  const ms = Number(cfg.intervalMinutes) * 60 * 1000;
  reminderTimer = setInterval(() => showLocalReminder(), ms);
}

function initOfflineSW() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

initOfflineSW();
startReminderLoop();
