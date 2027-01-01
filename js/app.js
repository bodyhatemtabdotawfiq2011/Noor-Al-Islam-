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
        message: REMINDER_MESSAGES[0],
        adhanEnabled: true
      };
    } catch {
      return { enabled: true, intervalMinutes: 15, message: REMINDER_MESSAGES[0], adhanEnabled: true };
    }
  },
  setReminderConfig(cfg) {
    localStorage.setItem('noor_reminder', JSON.stringify(cfg));
    startReminderLoop();
  }
};

function playChimeSound(durationMs = 450) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, durationMs);
  } catch {}
}

function playAdhanPreview() {
  const status = document.getElementById('rem-status');
  const wav = new Audio('./audio/adhan.wav');
  wav.play().catch(() => {
    const mp3 = new Audio('./audio/adhan.mp3');
    mp3.play().catch(() => {
      playChimeSound(1200);
      if (status) {
        status.textContent = 'تم تشغيل نغمة تنبيه بديلة.';
      }
    });
  });
}

async function requestDeviceLocationOnce() {
  if (!('geolocation' in navigator)) return AppState.getLocation();
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const tzOffset = -new Date().getTimezoneOffset() / 60;
        const loc = {
          name: 'موقعي الحالي',
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          tz: tzOffset || 2
        };
        AppState.setLocation(loc);
        resolve(loc);
      },
      () => resolve(AppState.getLocation()),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 3600000 }
    );
  });
}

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
    vibration: true,
    sound: 'default'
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

async function showLocalReminder(customText) {
  const cfg = AppState.getReminderConfig();
  const body = customText || (cfg.message === 'ALL'
    ? REMINDER_MESSAGES[Math.floor(Math.random() * REMINDER_MESSAGES.length)]
    : cfg.message);

  playChimeSound(450);

  const capNotif = window.Capacitor?.Plugins?.LocalNotifications;
  if (capNotif) {
    await capNotif.createChannel({
      id: 'noor_dhikr_channel',
      name: 'أذكار وصلاة على النبي',
      importance: 5,
      vibration: true,
      sound: 'default'
    }).catch(() => {});

    await capNotif.schedule({
      notifications: [{
        id: Math.floor(Date.now() % 100000),
        title: 'نور الإسلام',
        body,
        channelId: 'noor_dhikr_channel',
        schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true }
      }]
    });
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

let reminderTimer = null;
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
