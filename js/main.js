// Header scroll
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 20);
});

// Mobile menu
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
hamburger.addEventListener('click', () => {
  hamburger.classList.toggle('active');
  mobileMenu.classList.toggle('active');
});
mobileMenu.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    hamburger.classList.remove('active');
    mobileMenu.classList.remove('active');
  });
});

// Scroll animations
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

// FAQ accordion
document.querySelectorAll('.faq-question').forEach(question => {
  question.addEventListener('click', () => {
    const item = question.parentElement;
    const isActive = item.classList.contains('active');
    document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('active'));
    if (!isActive) item.classList.add('active');
  });
});

const anonForm = document.getElementById('anonForm');
const anonSuccess = document.getElementById('anonSuccess');
const anonError = document.getElementById('anonError');
const anonSubmitBtn = document.getElementById('anonSubmitBtn');
const getLocationBtn = document.getElementById('getLocationBtn');
const pickOnMapBtn = document.getElementById('pickOnMapBtn');
const locationStatus = document.getElementById('locationStatus');
const locationMapWrap = document.getElementById('locationMapWrap');
const latitudeInput = document.getElementById('latitude');
const longitudeInput = document.getElementById('longitude');
const locationAccuracyInput = document.getElementById('locationAccuracy');

const DEFAULT_MAP_CENTER = [41.2995, 69.2401]; // Toshkent
let locationMap = null;
let locationMarker = null;
let geoWatchId = null;
let locationManuallyAdjusted = false;

function stopGeoWatch() {
  if (geoWatchId != null && navigator.geolocation) {
    navigator.geolocation.clearWatch(geoWatchId);
    geoWatchId = null;
  }
}

function formatAccuracy(accuracy) {
  if (accuracy == null || Number.isNaN(accuracy)) return '';
  const rounded = Math.round(accuracy);
  if (rounded >= 1000) return `±${(rounded / 1000).toFixed(1)} km`;
  return `±${rounded} m`;
}

function updateCoords(lat, lng, accuracy = null) {
  latitudeInput.value = lat;
  longitudeInput.value = lng;
  if (locationAccuracyInput) {
    locationAccuracyInput.value = accuracy != null ? accuracy : '';
  }
  if (locationMarker) {
    locationMarker.setLatLng([lat, lng]);
  }
}

function ensureLocationMap(lat, lng, zoom = 16) {
  if (typeof L === 'undefined') return;

  locationMapWrap.hidden = false;

  if (!locationMap) {
    locationMap = L.map('locationMap', { zoomControl: true }).setView([lat, lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(locationMap);

    locationMarker = L.marker([lat, lng], { draggable: true }).addTo(locationMap);
    locationMarker.on('dragend', () => {
      const pos = locationMarker.getLatLng();
      locationManuallyAdjusted = true;
      updateCoords(pos.lat, pos.lng, null);
      renderLocationStatus(pos.lat, pos.lng, null, true);
    });
  } else {
    locationMap.setView([lat, lng], zoom);
    locationMarker.setLatLng([lat, lng]);
  }

  setTimeout(() => locationMap.invalidateSize(), 150);
}

function renderLocationStatus(lat, lng, accuracy, manual = false) {
  const accText = formatAccuracy(accuracy);
  let statusClass = 'location-status success';
  let extra = '';

  if (manual) {
    extra = '<br><small>Qo\'lda belgilangan joy</small>';
  } else if (accuracy != null && accuracy > 500) {
    statusClass = 'location-status warning';
    extra = `<br><small>Aniqlik past ${accText}. Pinni xaritada to'g'ri joyga suring.</small>`;
  } else if (accuracy != null) {
    extra = `<br><small>Aniqlik: ${accText}</small>`;
  }

  locationStatus.innerHTML = `✅ Joy belgilandi: ${lat.toFixed(6)}, ${lng.toFixed(6)}${extra}`;
  locationStatus.className = statusClass;
  if (!manual) {
    getLocationBtn.textContent = '✅ Joylashuv olindi';
    getLocationBtn.classList.add('captured');
  }
  getLocationBtn.disabled = false;
}

function applyLocation(lat, lng, accuracy = null, manual = false) {
  updateCoords(lat, lng, accuracy);
  ensureLocationMap(lat, lng, accuracy != null && accuracy > 500 ? 14 : 16);
  renderLocationStatus(lat, lng, accuracy, manual);
}

function resetLocationState() {
  stopGeoWatch();
  locationManuallyAdjusted = false;
  if (latitudeInput) latitudeInput.value = '';
  if (longitudeInput) longitudeInput.value = '';
  if (locationAccuracyInput) locationAccuracyInput.value = '';
  if (locationStatus) {
    locationStatus.textContent = 'Joylashuvni oling yoki xaritadan tanlang';
    locationStatus.className = 'location-status';
  }
  if (locationMapWrap) locationMapWrap.hidden = true;
  if (locationMap) {
    locationMap.remove();
    locationMap = null;
    locationMarker = null;
  }
  if (getLocationBtn) {
    getLocationBtn.classList.remove('captured');
    getLocationBtn.textContent = '📍 Joylashuvni oling';
    getLocationBtn.disabled = false;
  }
}

function handleGeoError(err) {
  const messages = {
    1: 'Ruxsat berilmadi. Brauzer sozlamalaridan lokatsiyani yoqing.',
    2: 'Lokatsiya topilmadi. Xaritada qo\'lda belgilashni sinab ko\'ring.',
    3: 'Vaqt tugadi. Qayta urining yoki xaritadan belgilang.'
  };
  locationStatus.textContent = messages[err.code] || 'Lokatsiya olinmadi.';
  locationStatus.className = 'location-status error';
  getLocationBtn.textContent = '📍 Qayta urinish';
  getLocationBtn.disabled = false;
}

function startGpsCapture() {
  if (!navigator.geolocation) return;

  stopGeoWatch();
  locationManuallyAdjusted = false;
  getLocationBtn.disabled = true;
  getLocationBtn.textContent = 'Aniqlanmoqda...';
  locationStatus.textContent = 'GPS signal kutilmoqda... Telefon ishlatilsa aniqroq bo\'ladi.';
  locationStatus.className = 'location-status';

  let best = null;
  const startedAt = Date.now();
  const maxWaitMs = 20000;
  const targetAccuracy = 35;

  geoWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const acc = pos.coords.accuracy;
      if (!best || acc < best.coords.accuracy) {
        best = pos;
        applyLocation(pos.coords.latitude, pos.coords.longitude, acc, false);
        getLocationBtn.textContent = 'Aniqlanmoqda...';
      }

      if (acc <= targetAccuracy || Date.now() - startedAt >= maxWaitMs) {
        stopGeoWatch();
        if (best) {
          applyLocation(
            best.coords.latitude,
            best.coords.longitude,
            best.coords.accuracy,
            false
          );
        }
      }
    },
    (err) => {
      stopGeoWatch();
      handleGeoError(err);
    },
    { enableHighAccuracy: true, timeout: maxWaitMs, maximumAge: 0 }
  );

  setTimeout(() => {
    if (geoWatchId == null) return;
    stopGeoWatch();
    if (best) {
      applyLocation(best.coords.latitude, best.coords.longitude, best.coords.accuracy, false);
    } else {
      handleGeoError({ code: 3 });
    }
  }, maxWaitMs + 500);
}

if (getLocationBtn && navigator.geolocation) {
  getLocationBtn.addEventListener('click', startGpsCapture);
} else if (getLocationBtn) {
  getLocationBtn.disabled = true;
  locationStatus.textContent = 'GPS qo\'llab-quvvatlanmaydi. Xaritadan belgilang.';
  locationStatus.className = 'location-status error';
}

if (pickOnMapBtn) {
  pickOnMapBtn.addEventListener('click', () => {
    stopGeoWatch();
    locationManuallyAdjusted = true;
    const lat = latitudeInput.value ? Number(latitudeInput.value) : DEFAULT_MAP_CENTER[0];
    const lng = longitudeInput.value ? Number(longitudeInput.value) : DEFAULT_MAP_CENTER[1];
    applyLocation(lat, lng, null, true);
    getLocationBtn.classList.remove('captured');
    getLocationBtn.textContent = '📍 Joylashuvni oling';
    getLocationBtn.disabled = false;
  });
}

function getApiBase() {
  if (window.location.protocol === 'file:') return 'http://localhost:3000';
  const host = window.location.hostname;
  const port = window.location.port;
  if ((host === 'localhost' || host === '127.0.0.1') && port && port !== '3000') {
    return 'http://localhost:3000';
  }
  return '';
}

async function parseJsonResponse(response) {
  const text = await response.text();
  if (!text.trim()) {
    if (response.status === 404) {
      throw new Error('API topilmadi. Terminalda npm start ni ishga tushiring va http://localhost:3000 oching.');
    }
    throw new Error('Server javob bermadi. Terminalda npm start ishlatayotganingizni tekshiring.');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Server noto\'g\'ri javob qaytardi. npm start orqali ochilgan saytdan foydalaning.');
  }
}

const serverHint = document.getElementById('serverHint');
if (serverHint) {
  fetch(`${getApiBase()}/api/health`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .catch(() => {
      serverHint.textContent = '⚠️ Server ulanmagan. Terminalda: npm start — keyin http://localhost:3000/#anonim oching.';
      serverHint.style.display = 'block';
    });
}

if (anonForm) {
  anonForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    anonError.classList.remove('show');
    anonSuccess.classList.remove('show');

    const category = anonForm.querySelector('[name="category"]').value;
    const description = anonForm.querySelector('[name="description"]').value.trim();
    const location = anonForm.querySelector('[name="location"]').value.trim();
    const latitude = latitudeInput?.value ? Number(latitudeInput.value) : null;
    const longitude = longitudeInput?.value ? Number(longitudeInput.value) : null;

    if (!category || !description) return;

    if (!location && (latitude == null || longitude == null)) {
      anonError.textContent = 'Kamida bitta lokatsiya kiriting: manzil yoki jonli GPS.';
      anonError.classList.add('show');
      return;
    }

    const originalBtnText = anonSubmitBtn.textContent;
    anonSubmitBtn.disabled = true;
    anonSubmitBtn.textContent = 'Yuborilmoqda...';

    try {
      const payload = { category, description, location };
      if (latitude != null && longitude != null) {
        payload.latitude = latitude;
        payload.longitude = longitude;
        if (locationAccuracyInput?.value) {
          payload.locationAccuracy = Number(locationAccuracyInput.value);
        }
        payload.locationAdjusted = locationManuallyAdjusted;
      }

      const response = await fetch(`${getApiBase()}/api/anonymous-tip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await parseJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Xabar yuborilmadi');
      }

      anonForm.style.display = 'none';
      anonSuccess.innerHTML = `✅ Xabaringiz qabul qilindi va operatorga yuborildi!<br><strong>Kuzatuv kodi: ${data.trackCode}</strong><br><small style="opacity:0.8">Bu kodni saqlab qo'ying.</small>`;
      anonSuccess.classList.add('show');

      setTimeout(() => {
        anonForm.reset();
        resetLocationState();
        anonForm.style.display = 'block';
        anonSuccess.classList.remove('show');
      }, 12000);
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
        anonError.textContent = 'Serverga ulanib bo\'lmadi. Terminalda npm start ni ishga tushiring va http://localhost:3000 oching.';
      } else {
        anonError.textContent = msg || 'Xatolik yuz berdi. Server ishlayotganini tekshiring.';
      }
      anonError.classList.add('show');
    } finally {
      anonSubmitBtn.disabled = false;
      anonSubmitBtn.textContent = originalBtnText;
    }
  });
}

// Counter animation
function animateCounter(el, target, suffix = '') {
  const duration = 2000;
  const startTime = performance.now();
  function update(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target) + suffix;
    if (progress < 1) requestAnimationFrame(update);
    else el.textContent = target + suffix;
  }
  requestAnimationFrame(update);
}

const statsObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const el = entry.target;
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      if (!el.dataset.animated) {
        el.dataset.animated = 'true';
        if (target % 1 !== 0) {
          let start = 0;
          const startTime = performance.now();
          function update(t) {
            const p = Math.min((t - startTime) / 2000, 1);
            el.textContent = (p * target).toFixed(1) + suffix;
            if (p < 1) requestAnimationFrame(update);
          }
          requestAnimationFrame(update);
        } else {
          animateCounter(el, target, suffix);
        }
      }
      statsObserver.unobserve(el);
    }
  });
}, { threshold: 0.5 });
document.querySelectorAll('[data-count]').forEach(el => statsObserver.observe(el));
