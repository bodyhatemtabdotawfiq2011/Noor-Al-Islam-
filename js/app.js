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
  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (capNotif) {
    const res = await capNotif.requestPermissions();
    return res.display === 'granted';
  }
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

async function scheduleNativeReminders() {
  const cfg = AppState.getReminderConfig();
  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (!capNotif) return false;

  const granted = await requestNotificationPermission();
  if (!granted) return false;

  await capNotif.createChannel({
    id: 'noor_dhikr_channel',
    name: 'أذكار وصلاة على النبي',
    importance: 5,
    vibration: true
  });

  const existing = await capNotif.getPending();
  if (existing.notifications?.length) {
    await capNotif.cancel({ notifications: existing.notifications });
  }

  if (!cfg.enabled) return true;

  const mins = Number(cfg.intervalMinutes) || 15;
  const now = Date.now();
  const notifications = Array.from({ length: 24 }, (_, i) => ({
    id: 1000 + i,
    title: 'نور الإسلام',
    body: cfg.message === 'ALL'
      ? REMINDER_MESSAGES[i % REMINDER_MESSAGES.length]
      : cfg.message,
    channelId: 'noor_dhikr_channel',
    schedule: { at: new Date(now + (i + 1) * mins * 60 * 1000), allowWhileIdle: true }
  }));

  await capNotif.schedule({ notifications });
  return true;
}

function showLocalReminder(customText) {
  const cfg = AppState.getReminderConfig();
  const body = customText || (cfg.message === 'ALL'
    ? REMINDER_MESSAGES[Math.floor(Math.random() * REMINDER_MESSAGES.length)]
    : cfg.message);

  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (capNotif) {
    capNotif.schedule({
      notifications: [{
        id: 9999,
        title: 'نور الإسلام',
        body,
        channelId: 'noor_dhikr_channel',
        schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true }
      }]
    }).catch(() => {});
    return;
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then(reg => {
        reg.showNotification('نور الإسلام', {
          body,
          icon: './pho.jpg',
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
