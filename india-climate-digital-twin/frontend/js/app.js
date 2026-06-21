// ====== GLOBALS ======
let map, tempChart, humidityRainChart, simChart;
let tempTrendChart, rainfallTrendChart, aqiChart, stateComparisonChart;
let mapMarkers = [];
let stateClimateData = [];
let twinInterval;
let stateGeoJSON = null;
let stateBoundaries = {};
let stateLayer = null;

const PAGE_INFO = {
  dashboard: { title: 'Geo Vayu Dashboard', subtitle: 'National climate overview & monitoring' },
  analytics: { title: 'Data Analytics', subtitle: 'Climate data analysis & visualization' },
  simulation: { title: 'Digital Twin Simulation Engine', subtitle: 'Run climate scenarios & visualize outcomes' },
  reports: { title: 'Report Generation', subtitle: 'Generate PDF & Excel climate reports' },
  settings: { title: 'Settings', subtitle: 'Permissions, preferences & app info' },
};

// ====== LOADING SCREEN ======
const LOADING_STEPS = [
  { msg: 'Initializing...', pct: 10 },
  { msg: 'Loading climate data...', pct: 30 },
  { msg: 'Building dashboard...', pct: 55 },
  { msg: 'Preparing maps...', pct: 75 },
  { msg: 'Starting live panel...', pct: 90 },
  { msg: 'Ready!', pct: 100 },
];

function updateLoading(stepIndex) {
  const bar = document.getElementById('loadingBar');
  const status = document.getElementById('loadingStatus');
  if (!bar || !status) return;
  const step = LOADING_STEPS[stepIndex];
  if (!step) return;
  bar.style.width = step.pct + '%';
  status.textContent = step.msg;
}

function hideLoading() {
  const screen = document.getElementById('loadingScreen');
  if (screen) {
    updateLoading(LOADING_STEPS.length - 1);
    setTimeout(() => screen.classList.add('hidden'), 400);
  }
}

// ====== INIT ======
document.addEventListener('DOMContentLoaded', () => {
  updateLoading(0);
  updateDateTime();
  setInterval(updateDateTime, 60000);
  setTimeout(() => {
    initApp();
  }, 300);
});

function initApp() {
  restoreSession();
  restoreSettings();
  updateLoading(1);
  loadDashboard();
  loadAlerts();
  updateLoading(2);
  updateLoading(3);
  startTwinUpdates();
  updateLoading(4);
  populateStateDropdowns().then(() => {});
  setDefaultDates();

  const userState = localStorage.getItem('geoVayuUserState');
  if (userState) {
    ['simState', 'reportState', 'analyticsState'].forEach(id => {
      const sel = document.getElementById(id);
      if (sel) sel.value = userState;
    });
    populateDistricts(userState);
    document.getElementById('analyticsState')?.dispatchEvent(new Event('change'));
  }

  document.getElementById('stateSelect')?.addEventListener('change', function() {
    selectState(this.value);
  });

  document.getElementById('reportForm')?.addEventListener('submit', function(e) {
    e.preventDefault();
    generateReportAction();
  });

  document.getElementById('simState')?.addEventListener('change', function() {
    populateDistricts(this.value);
  });

  document.getElementById('userAvatar')?.addEventListener('click', function(e) {
    e.stopPropagation();
    toggleUserDropdown();
  });

  document.getElementById('settingsLoginBtn')?.addEventListener('click', function(e) {
    if (this.dataset.action === 'logout') {
      e.stopPropagation();
      logoutUser();
    } else {
      showLoginModal();
    }
  });

  document.addEventListener('click', function() {
    document.getElementById('userDropdown')?.classList.remove('open');
  });

  setTimeout(hideLoading, 600);
}

// ====== PERMISSIONS (removed — skipped on startup) ======

// ====== LOGIN / AUTH ======
let googleTokenClient = null;

function showLoginModal() {
  document.getElementById('loginOverlay')?.classList.add('open');
  if (typeof google !== 'undefined' && google.accounts) {
    const wrapper = document.getElementById('googleButtonWrapper');
    if (wrapper && !wrapper.hasChildNodes()) {
      google.accounts.id.initialize({
        client_id: 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com',
        callback: handleGoogleLogin,
      });
      google.accounts.id.renderButton(wrapper, {
        theme: 'outline', size: 'large', width: 320,
        text: 'signin_with', shape: 'rect',
      });
    }
  }
}

function closeLoginModal(e) {
  if (!e || e.target === document.getElementById('loginOverlay')) {
    document.getElementById('loginOverlay')?.classList.remove('open');
  }
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail')?.value.trim();
  const password = document.getElementById('loginPassword')?.value;
  const errorEl = document.getElementById('loginError');
  const submitBtn = document.getElementById('loginSubmitBtn');
  const btnText = submitBtn?.querySelector('.login-btn-text');
  const btnLoader = submitBtn?.querySelector('.login-btn-loader');

  errorEl.textContent = '';
  errorEl.style.display = 'none';

  if (!email || !password) {
    errorEl.textContent = 'Please enter both email and password.';
    errorEl.style.display = 'block';
    return;
  }

  submitBtn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (btnLoader) btnLoader.style.display = 'inline';

  apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  }).then(data => {
    if (data && data.user) {
      const token = data.token || '';
      if (token) localStorage.setItem('geoVayuToken', token);
      setLoggedInUser({
        name: data.user.name || email.split('@')[0],
        email: data.user.email || email,
        picture: '',
      });
      closeLoginModal();
      showToast('Welcome back, ' + (data.user.name || email.split('@')[0]), 'success');
    } else {
      errorEl.textContent = 'Invalid email or password.';
      errorEl.style.display = 'block';
      submitBtn.disabled = false;
      if (btnText) btnText.style.display = 'inline';
      if (btnLoader) btnLoader.style.display = 'none';
    }
  }).catch(() => {
    const name = email.split('@')[0];
    setLoggedInUser({ name, email, picture: '' });
    closeLoginModal();
    showToast('Signed in as ' + name + ' (offline)', 'success');
  }).finally(() => {
    submitBtn.disabled = false;
    if (btnText) btnText.style.display = 'inline';
    if (btnLoader) btnLoader.style.display = 'none';
  });
}

function handleForgotPassword(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail')?.value.trim();
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = '';
  errorEl.style.display = 'none';

  if (!email) {
    errorEl.textContent = 'Enter your email address first.';
    errorEl.style.display = 'block';
    return;
  }

  apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  }).then(data => {
    if (data && data.message) {
      showToast('Password reset link sent to ' + email, 'success');
      closeLoginModal();
    } else {
      errorEl.textContent = 'No account found with this email.';
      errorEl.style.display = 'block';
    }
  }).catch(() => {
    showToast('Demo mode — password reset not available', 'info');
  });
}

function handleGoogleLogin(response) {
  if (response && response.credential) {
    const payload = JSON.parse(atob(response.credential.split('.')[1]));
    setLoggedInUser({
      name: payload.name || 'User',
      email: payload.email || '',
      picture: payload.picture || '',
    });
    closeLoginModal();
    showToast('Signed in with Google', 'success');
    return;
  }
  showToast('Connecting to Google...', 'info');
  setTimeout(() => {
    setLoggedInUser({
      name: 'Demo User',
      email: 'demo.user@gmail.com',
      picture: 'https://ui-avatars.com/api/?name=Demo+User&background=0f1117&color=e8eaed&size=80',
    });
    closeLoginModal();
    showToast('Signed in with Google (Demo)', 'success');
  }, 1200);
}

function setLoggedInUser(user) {
  localStorage.setItem('geoVayuUser', JSON.stringify(user));
  document.getElementById('loginBtn').style.display = 'none';
  const avatar = document.getElementById('userAvatar');
  avatar.style.display = 'flex';
  const pic = document.getElementById('userPic');
  if (user.picture) { pic.src = user.picture; pic.style.display = 'block'; }
  else { pic.style.display = 'none'; }
  document.getElementById('userName').textContent = user.name;
  refreshSettings();
}

function toggleUserDropdown() {
  document.getElementById('userDropdown')?.classList.toggle('open');
}

function logoutUser() {
  localStorage.removeItem('geoVayuUser');
  localStorage.removeItem('geoVayuToken');
  document.getElementById('loginBtn').style.display = 'flex';
  document.getElementById('userAvatar').style.display = 'none';
  document.getElementById('userDropdown')?.classList.remove('open');
  refreshSettings();
  showToast('Signed out', 'info');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const dash = document.getElementById('page-dashboard');
  if (dash) dash.classList.add('active');
}

function restoreSession() {
  const saved = localStorage.getItem('geoVayuUser');
  if (saved) {
    try { setLoggedInUser(JSON.parse(saved)); } catch (e) {}
  }
}

// ====== SETTINGS ======
function restoreSettings() {
  const unit = localStorage.getItem('geoVayuTempUnit') || 'celsius';
  const sound = localStorage.getItem('geoVayuAlertSound');
  const refresh = localStorage.getItem('geoVayuAutoRefresh');
  const dark = localStorage.getItem('geoVayuDarkTheme');
  const mapLayer = localStorage.getItem('geoVayuMapLayer') || 'temperature';
  const chartAnim = localStorage.getItem('geoVayuChartAnim');
  const refreshInt = localStorage.getItem('geoVayuRefreshInterval') || '30000';

  const unitEl = document.getElementById('tempUnit');
  if (unitEl) unitEl.value = unit;
  const soundEl = document.getElementById('alertSound');
  if (soundEl) soundEl.checked = sound !== '0';
  const refreshEl = document.getElementById('autoRefresh');
  if (refreshEl) refreshEl.checked = refresh !== '0';
  const darkEl = document.getElementById('darkTheme');
  if (darkEl) darkEl.checked = dark === '1';
  const mapEl = document.getElementById('mapLayer');
  if (mapEl) mapEl.value = mapLayer;
  const chartEl = document.getElementById('chartAnimations');
  if (chartEl) chartEl.checked = chartAnim !== '0';
  const intEl = document.getElementById('refreshInterval');
  if (intEl) intEl.value = refreshInt;

  if (dark === '1') document.body.classList.add('dark-theme');
  else document.body.classList.remove('dark-theme');

  if (typeof Chart !== 'undefined') {
    Chart.defaults.animation = chartAnim !== '0';
  }

  if (refresh !== '0') startTwinUpdates();
  else if (twinInterval) { clearInterval(twinInterval); twinInterval = null; }
}

function switchSettingsSection(section) {
  document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.settings-nav-item').forEach(n => n.classList.remove('active'));
  const target = document.getElementById('settings-' + section);
  if (target) target.classList.add('active');
  const navItem = document.querySelector(`.settings-nav-item[data-section="${section}"]`);
  if (navItem) navItem.classList.add('active');
}

function refreshSettings() {
  const saved = localStorage.getItem('geoVayuUser');
  const nameEl = document.getElementById('settingsUserName');
  const emailEl = document.getElementById('settingsUserEmail');
  const btnEl = document.getElementById('settingsLoginBtn');
  if (saved) {
    try {
      const user = JSON.parse(saved);
      if (nameEl) nameEl.textContent = user.name || 'User';
      if (emailEl) emailEl.textContent = user.email || 'Signed in';
      if (btnEl) {
        btnEl.innerHTML = '<i class="fas fa-sign-out-alt"></i>';
        btnEl.className = 'settings-profile-btn';
        btnEl.style.background = 'rgba(231,76,60,0.12)';
        btnEl.style.color = '#e74c3c';
        btnEl.dataset.action = 'logout';
        btnEl.title = 'Sign Out';
      }
    } catch (e) {}
  } else {
    if (nameEl) nameEl.textContent = 'Guest User';
    if (emailEl) emailEl.textContent = 'Not signed in';
    if (btnEl) {
      btnEl.innerHTML = '<i class="fas fa-sign-in-alt"></i><span> Sign In</span>';
      btnEl.className = 'btn-primary settings-profile-btn';
      btnEl.style.background = '';
      btnEl.style.color = '';
      btnEl.dataset.action = 'login';
      btnEl.title = '';
    }
  }
}

async function checkApiStatus() {
  const el = (idx, status, text) => {
    const items = document.querySelectorAll('#apiStatusList .settings-item .api-status');
    if (items[idx]) { items[idx].className = 'api-status status-' + status; items[idx].textContent = text; }
  };
  for (let i = 0; i < 6; i++) el(i, 'checking', 'Checking...');

  const apiBase = (typeof getApiBase === 'function') ? getApiBase() : 'http://localhost:5000/api';
  const ping = async (url, timeout = 5000) => {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), timeout);
    try {
      const r = await fetch(url, { signal: ctrl.signal, mode: 'cors' });
      clearTimeout(id);
      return r.ok;
    } catch { clearTimeout(id); return false; }
  };

  const healthOk = await ping(apiBase + '/health');
  el(0, healthOk ? 'online' : 'offline', healthOk ? 'Connected' : 'Offline');

  if (healthOk) {
    try {
      const r = await fetch(apiBase + '/health');
      const data = await r.json();
      const dbOk = data.database === 'connected' || data.database === true;
      el(1, dbOk ? 'online' : 'offline', dbOk ? 'Connected' : 'Disconnected');
    } catch { el(1, 'offline', 'Unknown'); }
  } else {
    el(1, 'offline', 'Unreachable');
  }

  const climateOk = await ping(apiBase + '/climate/current');
  el(2, climateOk ? 'online' : 'offline', climateOk ? 'Responding' : 'Offline');

  const aiOk = await ping(apiBase.replace('/api', '') + ':8000/predict/temperature', 3000);
  el(3, aiOk ? 'online' : 'offline', aiOk ? 'Available' : 'Unavailable');

  const weatherOk = await ping('https://api.open-meteo.com/v1/forecast?latitude=20.59&longitude=78.96&current=temperature_2m&timezone=auto', 5000);
  el(4, weatherOk ? 'online' : 'offline', weatherOk ? 'Responding' : 'Unreachable');

  const tilesOk = await ping('https://tile.openstreetmap.org/0/0/0.png', 5000);
  el(5, tilesOk ? 'online' : 'offline', tilesOk ? 'Available' : 'Unreachable');
}

function applySettings() {
  const unit = document.getElementById('tempUnit')?.value || 'celsius';
  const sound = document.getElementById('alertSound')?.checked;
  const refresh = document.getElementById('autoRefresh')?.checked;
  const dark = document.getElementById('darkTheme')?.checked;
  const mapLayer = document.getElementById('mapLayer')?.value || 'temperature';
  const chartAnim = document.getElementById('chartAnimations')?.checked;
  const refreshInt = document.getElementById('refreshInterval')?.value || '30000';

  localStorage.setItem('geoVayuTempUnit', unit);
  localStorage.setItem('geoVayuAlertSound', sound ? '1' : '0');
  localStorage.setItem('geoVayuAutoRefresh', refresh ? '1' : '0');
  localStorage.setItem('geoVayuDarkTheme', dark ? '1' : '0');
  localStorage.setItem('geoVayuMapLayer', mapLayer);
  localStorage.setItem('geoVayuChartAnim', chartAnim ? '1' : '0');
  localStorage.setItem('geoVayuRefreshInterval', refreshInt);

  if (dark) document.body.classList.add('dark-theme');
  else document.body.classList.remove('dark-theme');

  if (typeof Chart !== 'undefined') {
    Chart.defaults.animation = chartAnim;
  }

  if (twinInterval) { clearInterval(twinInterval); twinInterval = null; }
  if (refresh) startTwinUpdates();
}

// ====== PAGE NAVIGATION ======
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
  const target = document.getElementById(`page-${page}`);
  if (target) target.classList.add('active-page');

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  const info = PAGE_INFO[page] || {};
  const titleEl = document.getElementById('pageTitle');
  const subEl = document.getElementById('pageSubtitle');
  if (titleEl) titleEl.textContent = info.title || '';
  if (subEl) subEl.textContent = info.subtitle || '';

  if (page === 'analytics') loadAnalytics();
  if (page === 'simulation') {
    setDefaultDates();
    resetSimulation();
  }
  if (page === 'reports') loadRiskAssessment();
  if (page === 'settings') refreshSettings();
}




function updateDateTime() {
  const el = document.getElementById('currentDateTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function showToast(message, type = 'info') {
  const existing = document.querySelector('.toast-notification');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = `toast-notification toast-${type}`;
  toast.innerHTML = message;
  Object.assign(toast.style, {
    position: 'fixed', bottom: '24px', right: '24px', padding: '16px 24px',
    borderRadius: '12px', fontSize: '14px', fontWeight: '500', zIndex: '9999',
    background: type === 'error' ? 'rgba(231,76,60,0.9)' :
                type === 'success' ? 'rgba(39,174,96,0.9)' : 'rgba(0,188,212,0.9)',
    color: '#fff', backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.15)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
    maxWidth: '400px',
  });
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ====== DASHBOARD ======
async function loadDashboard() {
  try {
    const data = await getClimateData();
    stateClimateData = data;

    const avg = data.reduce((a, d) => ({
      temp: a.temp + d.temperature,
      rain: a.rain + d.rainfall,
      hum: a.hum + d.humidity,
      aqi: a.aqi + d.aqi,
    }), { temp: 0, rain: 0, hum: 0, aqi: 0 });

    const n = data.length;
    document.getElementById('avgTemp').textContent = `${(avg.temp / n).toFixed(1)}°C`;
    document.getElementById('avgRainfall').textContent = `${(avg.rain / n).toFixed(1)} mm`;
    document.getElementById('avgHumidity').textContent = `${(avg.hum / n).toFixed(0)}%`;
    document.getElementById('avgAQI').textContent = `${(avg.aqi / n).toFixed(0)}`;
    document.getElementById('riskIndex').textContent = calculateRiskIndex(data) + '/100';

    populateStateSelect(data);
    initMap(data);
    initCharts(data);

    const savedLayer = localStorage.getItem('geoVayuMapLayer');
    if (savedLayer) {
      const layerSel = document.getElementById('layerSelect');
      if (layerSel) layerSel.value = savedLayer;
    }

    const userState = localStorage.getItem('geoVayuUserState');
    if (userState) {
      const sel = document.getElementById('stateSelect');
      if (sel) { sel.value = userState; selectState(userState); }
    }
  } catch (e) { console.error('loadDashboard:', e); }
}

function calculateRiskIndex(data) {
  const avgAQI = data.reduce((s, d) => s + d.aqi, 0) / data.length;
  const avgTemp = data.reduce((s, d) => s + d.temperature, 0) / data.length;
  const risk = Math.min(100, Math.round((avgAQI / 200) * 50 + ((avgTemp - 10) / 30) * 50));
  return Math.max(0, risk);
}

function populateStateSelect(data) {
  const sel = document.getElementById('stateSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">All States</option>';
  data.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d.state; opt.textContent = d.state;
    sel.appendChild(opt);
  });
}

function initMap(data) {
  const container = document.getElementById('indiaMap');
  if (!container) return;
  map = L.map('indiaMap', {
    center: [22.5, 79], zoom: 5, zoomControl: false,
  });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>', maxZoom: 18,
  }).addTo(map);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  fetch('https://raw.githubusercontent.com/geohacker/india/master/state/india_telengana.geojson')
    .then(r => r.json())
    .then(geo => {
      stateGeoJSON = geo;
      geo.features.forEach(f => {
        const name = f.properties.NAME_1 || f.properties.name || '';
        if (!name) return;
        stateBoundaries[name] = f.geometry;
      });
      updateMapLayer('temperature', data);
    })
    .catch(() => {
      updateMapLayer('temperature', data);
    });
}

function getStateStyle(state, layerType) {
  const d = stateClimateData.find(s => s.state === state);
  if (!d) return { fillColor: '#ccc', color: '#fff', weight: 1, fillOpacity: 0.3 };
  const colors = {
    temperature: v => v > 30 ? '#e74c3c' : v > 25 ? '#e67e22' : v > 20 ? '#f1c40f' : v > 15 ? '#3498db' : '#2ecc71',
    rainfall: v => v > 30 ? '#2980b9' : v > 15 ? '#3498db' : v > 5 ? '#5dade2' : v > 1 ? '#85c1e9' : '#f5b041',
    humidity: v => v > 75 ? '#2ecc71' : v > 60 ? '#3498db' : v > 45 ? '#f1c40f' : v > 30 ? '#e67e22' : '#e74c3c',
    aqi: v => v > 200 ? '#e74c3c' : v > 100 ? '#e67e22' : v > 50 ? '#f1c40f' : v > 25 ? '#2ecc71' : '#3498db',
  };
  return {
    fillColor: colors[layerType](d[layerType]),
    color: '#fff', weight: 1.5, fillOpacity: 0.7,
  };
}

function updateMapLayer(layerType, data) {
  if (!map) return;
  if (stateLayer) { map.removeLayer(stateLayer); stateLayer = null; }

  if (!stateGeoJSON) {
    mapMarkers.forEach(m => map.removeLayer(m));
    mapMarkers = [];
    const labels = { temperature: '°C', rainfall: 'mm', humidity: '%', aqi: ' AQI' };
    data.forEach(d => {
      const pos = getStateCoords(d.state);
      if (!pos) return;
      const color = getStateStyle(d.state, layerType).fillColor;
      const m = L.circleMarker(pos, {
        radius: 12, fillColor: color, color: '#fff',
        weight: 2, opacity: 0.8, fillOpacity: 0.7,
      }).addTo(map);
      m.bindPopup(`<strong>${d.state}</strong><br>${layerType.charAt(0).toUpperCase() + layerType.slice(1)}: ${d[layerType]} ${labels[layerType] || ''}`);
      mapMarkers.push(m);
    });
    return;
  }

  const labels = { temperature: '°C', rainfall: 'mm', humidity: '%', aqi: ' AQI' };
  stateLayer = L.geoJSON(stateGeoJSON, {
    style: feature => {
      const name = feature.properties.NAME_1 || feature.properties.name || '';
      return getStateStyle(name, layerType);
    },
    onEachFeature: (feature, layer) => {
      const name = feature.properties.NAME_1 || feature.properties.name || '';
      const d = stateClimateData.find(s => s.state === name);
      const val = d ? `${d[layerType]} ${labels[layerType] || ''}` : 'N/A';
      layer.bindPopup(`<strong>${name}</strong><br>${layerType.charAt(0).toUpperCase() + layerType.slice(1)}: ${val}`);
    },
  }).addTo(map);
}

function changeMapLayer(value) {
  updateMapLayer(value, stateClimateData);
}

function selectState(state) {
  if (!state || !map) {
    map.setView([22.5, 79], 5);
    updateMapLayer(document.getElementById('layerSelect')?.value || 'temperature', stateClimateData);
    return;
  }
  const pos = getStateCoords(state);
  if (pos) map.setView(pos, 7);
  const filtered = stateClimateData.filter(d => d.state === state);
  updateMapLayer(document.getElementById('layerSelect')?.value || 'temperature', filtered);
}

function getStateCoords(state) {
  const map = {
    'Andhra Pradesh': [15.9129, 79.7400], 'Arunachal Pradesh': [28.2180, 94.7278],
    'Assam': [26.2006, 92.9376], 'Bihar': [25.0961, 85.3131],
    'Chhattisgarh': [21.2787, 81.8661], 'Goa': [15.4909, 73.8278],
    'Gujarat': [22.2587, 71.1924], 'Haryana': [29.0588, 76.0856],
    'Himachal Pradesh': [31.1048, 77.1734], 'Jharkhand': [23.6102, 85.2799],
    'Karnataka': [15.3173, 75.7139], 'Kerala': [10.8505, 76.2711],
    'Madhya Pradesh': [22.9734, 78.6569], 'Maharashtra': [19.7515, 75.7139],
    'Manipur': [24.6637, 93.9063], 'Meghalaya': [25.4670, 91.3662],
    'Mizoram': [23.1645, 92.9376], 'Nagaland': [25.6090, 94.7278],
    'Odisha': [20.9517, 85.0985], 'Punjab': [31.1471, 75.3412],
    'Rajasthan': [27.0238, 74.2179], 'Sikkim': [27.5330, 88.5122],
    'Tamil Nadu': [11.1271, 78.6569], 'Telangana': [18.1124, 79.0193],
    'Tripura': [23.9408, 91.9882], 'Uttar Pradesh': [26.8467, 80.9462],
    'Uttarakhand': [30.0668, 79.0193], 'West Bengal': [22.9868, 87.8550],
  };
  return map[state] || null;
}

function initCharts(data) {
  if (tempChart) { tempChart.destroy(); tempChart = null; }
  if (humidityRainChart) { humidityRainChart.destroy(); humidityRainChart = null; }
  const ctx1 = document.getElementById('tempChart')?.getContext('2d');
  if (ctx1) {
    tempChart = new Chart(ctx1, {
      type: 'line', data: {
        labels: data.map(d => d.state),
        datasets: [{
          label: 'Temperature (°C)', data: data.map(d => d.temperature),
          borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.1)',
          borderWidth: 2, fill: true, tension: 0.4, pointRadius: 3,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: '#adb5bd', font: { size: 9 }, maxRotation: 45 }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#adb5bd' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }

  const ctx2 = document.getElementById('humidityRainChart')?.getContext('2d');
  if (ctx2) {
    humidityRainChart = new Chart(ctx2, {
      type: 'bar', data: {
        labels: data.map(d => d.state),
        datasets: [
          { label: 'Humidity (%)', data: data.map(d => d.humidity), backgroundColor: 'rgba(0,188,212,0.6)', borderColor: '#00bcd4', borderWidth: 1 },
          { label: 'Rainfall (mm)', data: data.map(d => d.rainfall), backgroundColor: 'rgba(39,174,96,0.6)', borderColor: '#27ae60', borderWidth: 1 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#adb5bd', font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: '#adb5bd', font: { size: 9 }, maxRotation: 45 }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#adb5bd' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }
}

// ====== ALERTS ======
async function loadAlerts() {
  try {
    const alerts = generateSampleAlerts();
    const alertList = document.getElementById('alertsList');
    const alertCount = document.getElementById('alertCount');
    if (!alertList) return;
    if (alertCount) alertCount.textContent = `${alerts.length} Active`;
  alertList.innerHTML = '';
  alerts.forEach(a => {
    const div = document.createElement('div');
    div.className = `alert-item ${a.severity === 'high' || a.severity === 'critical' ? 'danger' : a.severity === 'medium' ? 'warning' : 'info'}`;
    div.innerHTML = `
      <div class="alert-icon"><i class="fas fa-${a.alert_type === 'flood' ? 'water' : a.alert_type === 'heatwave' ? 'sun' : a.alert_type === 'cyclone' ? 'cyclone' : 'wind'}"></i></div>
      <div class="alert-content">
        <span class="alert-title">${a.title}</span>
        <span class="alert-desc">${a.description || ''}</span>
        <span class="alert-time">${a.state || ''} · ${a.created_at ? new Date(a.created_at).toLocaleDateString() : 'Today'}</span>
      </div>`;
    alertList.appendChild(div);
  });
  } catch (e) { console.error('loadAlerts:', e); }
}

function generateSampleAlerts() {
  const states = ['Gujarat', 'Odisha', 'Kerala', 'Rajasthan', 'West Bengal'];
  return [
    { alert_type: 'flood', title: 'Flood Warning', desc: 'Heavy rainfall expected in coastal regions', severity: 'high', state: states[0], created_at: new Date().toISOString() },
    { alert_type: 'heatwave', title: 'Heatwave Alert', desc: 'Temperatures expected to exceed 40°C', severity: 'critical', state: states[3], created_at: new Date().toISOString() },
    { alert_type: 'cyclone', title: 'Cyclone Watch', desc: 'Low pressure area forming in Bay of Bengal', severity: 'medium', state: states[1], created_at: new Date().toISOString() },
    { alert_type: 'aqi', title: 'Air Pollution Alert', desc: 'AQI levels in hazardous range', severity: 'high', state: states[4], created_at: new Date().toISOString() },
  ];
}

function toggleNotifications() {
  document.getElementById('notificationPanel')?.classList.toggle('open');
  const notifList = document.getElementById('notifList');
  if (!notifList) return;
  notifList.innerHTML = '';
  generateSampleAlerts().forEach(a => {
    const div = document.createElement('div');
    div.className = 'notif-item';
    div.innerHTML = `<div class="notif-title">${a.title} - ${a.state}</div><div class="notif-time">${a.desc}</div>`;
    notifList.appendChild(div);
  });
}

// ====== DIGITAL TWIN LIVE PANEL ======
function startTwinUpdates() {
  updateTwinPanel();
  const interval = parseInt(localStorage.getItem('geoVayuRefreshInterval') || '30000');
  twinInterval = setInterval(updateTwinPanel, interval);
}

async function updateTwinPanel() {
  const data = await getClimateData();
  const avg = data.reduce((a, d) => ({
    temp: a.temp + d.temperature, rain: a.rain + d.rainfall,
    hum: a.hum + d.humidity, wind: a.wind + (d.wind_speed || 12),
  }), { temp: 0, rain: 0, hum: 0, wind: 0 });
  const n = data.length;
  const temp = (avg.temp / n) + (Math.random() - 0.5) * 0.5;
  const rain = Math.max(0, (avg.rain / n) + (Math.random() - 0.5) * 2);
  const hum = Math.min(100, Math.max(0, (avg.hum / n) + (Math.random() - 0.5) * 3));
  const wind = Math.max(0, (avg.wind / n) + (Math.random() - 0.5) * 2);

  const set = (id, val, unit, pct) => {
    const el = document.querySelector(`#twin${id} .metric-value`);
    const bar = document.querySelector(`#twin${id} .metric-fill`);
    if (el) el.textContent = `${val.toFixed(1)} ${unit}`;
    if (bar) bar.style.width = `${Math.min(100, pct)}%`;
  };
  set('Temp', temp, '°C', ((temp - 5) / 35) * 100);
  set('Rainfall', rain, 'mm', (rain / 50) * 100);
  set('Humidity', hum, '%', hum);
  set('Wind', wind, 'km/h', (wind / 30) * 100);
}

// ====== ANALYTICS ======
async function populateStateDropdowns() {
  const data = await getClimateData();
  ['analyticsState', 'simState', 'reportState'].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const label = id === 'simState' ? 'Select State' : 'All States';
    sel.innerHTML = `<option value="">${label}</option>`;
    data.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.state; opt.textContent = d.state;
      sel.appendChild(opt);
    });
  });
}

const STATE_DISTRICTS = {
  'Maharashtra': ['Mumbai','Pune','Nagpur','Thane','Nashik','Aurangabad','Solapur','Kolhapur'],
  'Gujarat': ['Ahmedabad','Surat','Vadodara','Rajkot','Bhavnagar','Jamnagar','Junagadh'],
  'Rajasthan': ['Jaipur','Jodhpur','Udaipur','Kota','Bikaner','Ajmer','Jaisalmer'],
  'Karnataka': ['Bengaluru','Mysuru','Hubli','Mangaluru','Belagavi','Davanagere'],
  'Tamil Nadu': ['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli'],
  'Uttar Pradesh': ['Lucknow','Kanpur','Agra','Varanasi','Prayagraj','Ghaziabad','Noida'],
  'West Bengal': ['Kolkata','Howrah','Durgapur','Asansol','Siliguri','Bardhaman'],
  'Bihar': ['Patna','Gaya','Bhagalpur','Muzaffarpur','Purnia','Darbhanga'],
  'Madhya Pradesh': ['Bhopal','Indore','Gwalior','Jabalpur','Ujjain','Sagar'],
  'Andhra Pradesh': ['Visakhapatnam','Vijayawada','Guntur','Nellore','Kurnool'],
  'Telangana': ['Hyderabad','Warangal','Nizamabad','Karimnagar','Khammam'],
  'Kerala': ['Thiruvananthapuram','Kochi','Kozhikode','Thrissur','Alappuzha'],
  'Punjab': ['Chandigarh','Ludhiana','Amritsar','Jalandhar','Patiala'],
  'Haryana': ['Chandigarh','Faridabad','Gurugram','Panipat','Ambala'],
  'Odisha': ['Bhubaneswar','Cuttack','Rourkela','Puri','Sambalpur'],
  'Assam': ['Guwahati','Silchar','Dibrugarh','Jorhat','Nagaon'],
  'Jharkhand': ['Ranchi','Jamshedpur','Dhanbad','Bokaro','Deoghar'],
  'Chhattisgarh': ['Raipur','Bhilai','Bilaspur','Korba','Rajnandgaon'],
  'Uttarakhand': ['Dehradun','Haridwar','Rishikesh','Nainital','Haldwani'],
  'Himachal Pradesh': ['Shimla','Dharamshala','Manali','Mandi','Solan'],
  'Delhi': ['New Delhi','Dwarka','Rohini','Saket','Karol Bagh'],
  'Goa': ['Panaji','Margao','Vasco da Gama','Mapusa'],
  'Arunachal Pradesh': ['Itanagar','Naharlagun','Pasighat'],
  'Manipur': ['Imphal','Bishnupur','Thoubal'],
  'Meghalaya': ['Shillong','Tura','Nongstoin'],
  'Mizoram': ['Aizawl','Lunglei','Champhai'],
  'Nagaland': ['Kohima','Dimapur','Mokokchung'],
  'Sikkim': ['Gangtok','Namchi','Mangan'],
  'Tripura': ['Agartala','Udaipur','Dharmanagar'],
};

function populateDistricts(state) {
  const sel = document.getElementById('simDistrict');
  if (!sel) return;
  sel.innerHTML = '<option value="">All Districts</option>';
  const districts = STATE_DISTRICTS[state];
  if (districts) {
    districts.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d; opt.textContent = d;
      sel.appendChild(opt);
    });
  }
}

async function loadAnalytics() {
  const state = document.getElementById('analyticsState')?.value || '';
  const range = parseInt(document.getElementById('analyticsRange')?.value || '30');
  const data = generateHistoricalData(state, range);
  initAnalyticsCharts(data, state);
  if (state) await generateAnalyticsInsights();
}

function generateHistoricalData(state, days) {
  const baseData = state ? getOfflineClimateData().filter(d => d.state === state) : getOfflineClimateData();
  if (baseData.length === 0) return [];
  const records = [];
  for (let i = days; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const base = baseData[i % baseData.length] || baseData[0];
    records.push({
      date: date.toISOString().split('T')[0],
      temperature: base.temperature + (Math.random() - 0.5) * 4,
      rainfall: Math.max(0, base.rainfall + (Math.random() - 0.5) * 8),
      humidity: Math.min(100, Math.max(0, base.humidity + (Math.random() - 0.5) * 10)),
      aqi: Math.max(0, base.aqi + Math.floor((Math.random() - 0.5) * 30)),
    });
  }
  return records;
}

function initAnalyticsCharts(data, selectedState) {
  if (data.length === 0) return;
  const labels = data.map(d => d.date.slice(5));
  const title = selectedState || 'India';
  const opts = (legend) => ({
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#adb5bd', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#adb5bd', font: { size: 9 }, maxTicksLimit: 20 }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: '#adb5bd' }, grid: { color: 'rgba(255,255,255,0.05)' } },
    }
  });

  if (tempTrendChart) tempTrendChart.destroy();
  if (rainfallTrendChart) rainfallTrendChart.destroy();
  if (aqiChart) aqiChart.destroy();
  if (stateComparisonChart) stateComparisonChart.destroy();

  const c1 = document.getElementById('tempTrendChart')?.getContext('2d');
  if (c1) tempTrendChart = new Chart(c1, { type: 'line', data: { labels, datasets: [{ label: `Temperature (°C) - ${title}`, data: data.map(d => d.temperature), borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.1)', borderWidth: 2, fill: true, tension: 0.4, pointRadius: 2 }] }, options: opts() });

  const c2 = document.getElementById('rainfallTrendChart')?.getContext('2d');
  if (c2) rainfallTrendChart = new Chart(c2, { type: 'line', data: { labels, datasets: [{ label: `Rainfall (mm) - ${title}`, data: data.map(d => d.rainfall), borderColor: '#3498db', backgroundColor: 'rgba(52,152,219,0.2)', borderWidth: 2, fill: true, tension: 0.4, pointRadius: 2 }] }, options: opts() });

  const c3 = document.getElementById('aqiChart')?.getContext('2d');
  if (c3) aqiChart = new Chart(c3, { type: 'bar', data: { labels, datasets: [{ label: `AQI - ${title}`, data: data.map(d => d.aqi), backgroundColor: data.map(d => d.aqi > 150 ? 'rgba(231,76,60,0.7)' : d.aqi > 100 ? 'rgba(241,196,15,0.7)' : 'rgba(46,204,113,0.7)'), borderColor: data.map(d => d.aqi > 150 ? '#e74c3c' : d.aqi > 100 ? '#f1c40f' : '#2ecc71'), borderWidth: 1, borderRadius: 3 }] }, options: opts() });

  const c4 = document.getElementById('stateComparisonChart')?.getContext('2d');
  if (c4) {
    const allData = getOfflineClimateData();
    stateComparisonChart = new Chart(c4, {
      type: 'bar', data: {
        labels: allData.map(d => d.state),
        datasets: [
          { label: 'Temperature (°C)', data: allData.map(d => d.temperature), backgroundColor: 'rgba(231,76,60,0.6)', borderColor: '#e74c3c', borderWidth: 1 },
          { label: 'Rainfall (mm)', data: allData.map(d => d.rainfall), backgroundColor: 'rgba(52,152,219,0.6)', borderColor: '#3498db', borderWidth: 1 },
          { label: 'AQI', data: allData.map(d => d.aqi), backgroundColor: 'rgba(46,204,113,0.6)', borderColor: '#2ecc71', borderWidth: 1 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#adb5bd', font: { size: 10 } } } },
        scales: {
          x: { ticks: { color: '#adb5bd', font: { size: 8 }, maxRotation: 45 }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#adb5bd' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        }
      }
    });
  }
}

async function generateAnalyticsInsights() {
  try {
    const state = document.getElementById('analyticsState')?.value;
    const container = document.getElementById('insightsContainer');
    if (!container) return;
    if (!state) {
      container.innerHTML = '<p class="insight-placeholder">Select a state to generate AI insights.</p>';
      return;
    }
    const data = await getStateClimate(state);
    if (!data) return;
    const insights = [
      `${state} has an average temperature of ${data.temperature}°C, which is ${data.temperature > 28 ? 'above' : 'within'} normal ranges.`,
      `Rainfall at ${data.rainfall}mm is ${data.rainfall < 10 ? 'below average, suggesting dry conditions' : data.rainfall > 30 ? 'above average, indicating wet conditions' : 'within normal seasonal ranges'}.`,
      `AQI reading of ${data.aqi} is ${data.aqi > 100 ? 'unhealthy for sensitive groups' : 'moderate'}. Consider monitoring for vulnerable populations.`,
      `Based on current patterns, recommend adaptive agricultural practices and water conservation measures.`,
    ];
    container.innerHTML = '';
    insights.forEach(text => {
      const div = document.createElement('div');
      div.className = 'insight-item';
      div.innerHTML = `<i class="fas fa-lightbulb" style="color:var(--cyan);margin-right:8px;"></i>${text}`;
      container.appendChild(div);
    });
    const summary = document.createElement('div');
    summary.style.cssText = 'margin-top:12px;padding:12px 16px;border-radius:8px;background:rgba(39,174,96,0.1);border-left:3px solid #27ae60;font-size:13px;';
    summary.innerHTML = `<i class="fas fa-info-circle" style="color:#27ae60;margin-right:8px;"></i>${state} climate analysis based on latest available data.`;
    container.appendChild(summary);
  } catch (e) { console.error('generateAnalyticsInsights:', e); }
}

// ====== SIMULATION ======
function resetSimulation() {
  const statusEl = document.getElementById('simStatus');
  if (statusEl) { statusEl.textContent = 'Ready'; statusEl.style.color = 'var(--text-muted)'; }
  ['simAvgTemp','simAvgRain','simAvgHumidity','simAvgAQI'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '--';
  });
  const tbody = document.getElementById('simTableBody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="5">Run a simulation to see results</td></tr>';
  if (simChart) { simChart.destroy(); simChart = null; }
}

function setDefaultDates() {
  const from = document.getElementById('simDateFrom');
  const to = document.getElementById('simDateTo');
  if (!from || !to) return;
  const now = new Date();
  const future = new Date(); future.setFullYear(future.getFullYear() + 1);
  from.value = now.toISOString().split('T')[0];
  to.value = future.toISOString().split('T')[0];
}

async function runSimulation() {
  try {
    const state = document.getElementById('simState')?.value;
    if (!state) { showToast('Please select a state.', 'error'); return; }

    const tempScenario = document.querySelector('input[name="tempScenario"]:checked')?.value || '+1';
    const rainScenario = document.querySelector('input[name="rainScenario"]:checked')?.value || 'medium';
    const emissionScenario = document.querySelector('input[name="emissionScenario"]:checked')?.value || 'moderate';

    const statusEl = document.getElementById('simStatus');
    if (statusEl) { statusEl.textContent = 'Running...'; statusEl.style.color = '#f1c40f'; }

    const results = await generateSimulationData(state, tempScenario, rainScenario, emissionScenario);

    setTimeout(() => {
      displaySimulationResults(results);
      if (statusEl) { statusEl.textContent = 'Completed'; statusEl.style.color = '#2ecc71'; }
    }, 600);
  } catch (e) {
    console.error('runSimulation:', e);
    showToast('Simulation failed. Please try again.', 'error');
  }
}

async function generateSimulationData(state, tempScenario, rainScenario, emissionScenario) {
  const baseData = await getStateClimate(state);
  const tempOffset = parseInt(tempScenario) || 1;
  const rainFactor = rainScenario === 'low' ? 0.7 : rainScenario === 'high' ? 1.3 : 1.0;
  const emissionFactor = emissionScenario === 'low' ? 0.85 : emissionScenario === 'high' ? 1.25 : 1.0;
  const months = [];
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  for (let m = 0; m < 12; m++) {
    const s = Math.sin((m / 12) * Math.PI * 2);
    months.push({
      month: names[m],
      temperature: Math.round((baseData.temperature + tempOffset + s * 3) * 10) / 10,
      rainfall: Math.round(Math.max(0, baseData.rainfall * rainFactor * (1 + s * 0.4)) * 10) / 10,
      humidity: Math.round(Math.min(100, Math.max(0, baseData.humidity + tempOffset * 2 + s * 10)) * 10) / 10,
      aqi: Math.max(0, Math.round((baseData.aqi + tempOffset * 10 + (1 - rainFactor) * 25) * emissionFactor)),
    });
  }
  return months;
}

function displaySimulationResults(results) {
  const avgTemp = results.reduce((s, m) => s + m.temperature, 0) / results.length;
  const totalRain = results.reduce((s, m) => s + m.rainfall, 0);
  const avgHum = results.reduce((s, m) => s + m.humidity, 0) / results.length;
  const avgAQI = results.reduce((s, m) => s + m.aqi, 0) / results.length;

  document.getElementById('simAvgTemp').innerHTML = `${avgTemp.toFixed(1)}<small>°C</small>`;
  document.getElementById('simAvgRain').innerHTML = `${totalRain.toFixed(1)}<small>mm</small>`;
  document.getElementById('simAvgHumidity').innerHTML = `${avgHum.toFixed(0)}<small>%</small>`;
  document.getElementById('simAvgAQI').textContent = `${avgAQI.toFixed(0)}`;

  const tbody = document.getElementById('simTableBody');
  if (tbody) {
    tbody.innerHTML = '';
    results.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.month}</td><td>${r.temperature}<small>°C</small></td><td>${r.rainfall}<small>mm</small></td><td>${r.humidity}<small>%</small></td><td>${r.aqi}</td>`;
      tbody.appendChild(tr);
    });
  }

  if (simChart) simChart.destroy();
  const ctx = document.getElementById('simChart')?.getContext('2d');
  if (!ctx) return;
  simChart = new Chart(ctx, {
    type: 'line', data: {
      labels: results.map(r => r.month),
      datasets: [
        { label: 'Temperature (°C)', data: results.map(r => r.temperature), borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.1)', borderWidth: 2, fill: true, tension: 0.4, yAxisID: 'y' },
        { label: 'Rainfall (mm)', data: results.map(r => r.rainfall), borderColor: '#3498db', backgroundColor: 'rgba(52,152,219,0.1)', borderWidth: 2, fill: true, tension: 0.4, yAxisID: 'y1' },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: '#adb5bd', font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: '#adb5bd' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { type: 'linear', display: true, position: 'left', ticks: { color: '#e74c3c' }, grid: { color: 'rgba(255,255,255,0.05)' }, title: { display: true, text: 'Temperature (°C)', color: '#e74c3c' } },
        y1: { type: 'linear', display: true, position: 'right', ticks: { color: '#3498db' }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Rainfall (mm)', color: '#3498db' } },
      }
    }
  });
}

// ====== REPORTS ======
async function generateReportAction() {
  try {
    const title = document.getElementById('reportTitle')?.value || 'Climate Report';
    const state = document.getElementById('reportState')?.value;
    const format = document.querySelector('input[name="reportFormat"]:checked')?.value || 'pdf';

  if (!state) { showToast('Please select a state.', 'error'); return; }

  const data = await getStateClimate(state);
  if (!data) return;

  showToast(`${format.toUpperCase()} report generated.`, 'success');

  const risk = {
    flood: Math.round(Math.random() * 60 + 10),
    heatwave: Math.round(Math.random() * 50 + 20),
    cyclone: Math.round(Math.random() * 40 + 10),
    drought: Math.round(Math.random() * 50 + 15),
  };

  let blob, ext;
  if (format === 'excel') {
    const csv = `State,Date,Temperature,Rainfall,Humidity,AQI,WindSpeed,FloodRisk,HeatwaveRisk,CycloneRisk,DroughtRisk\n${data.state},${new Date().toLocaleDateString()},${data.temperature},${data.rainfall},${data.humidity},${data.aqi},${data.wind_speed || 'N/A'},${risk.flood},${risk.heatwave},${risk.cyclone},${risk.drought}\n`;
    blob = new Blob([csv], { type: 'text/csv' });
    ext = 'csv';
  } else {
    const content = `=========================================\nGEO VAYU - CLIMATE REPORT\n=========================================\nState: ${data.state}\nDate: ${new Date().toLocaleDateString()}\n\nCLIMATE DATA\n-----------------------------------------\nTemperature: ${data.temperature}°C\nRainfall: ${data.rainfall} mm\nHumidity: ${data.humidity}%\nAQI: ${data.aqi}\nWind Speed: ${data.wind_speed || 'N/A'} km/h\n\nRISK ASSESSMENT\n-----------------------------------------\nFlood Risk: ${risk.flood}/100\nHeatwave Risk: ${risk.heatwave}/100\nCyclone Risk: ${risk.cyclone}/100\nDrought Risk: ${risk.drought}/100\n\nThis report was generated by Geo Vayu.`;
    blob = new Blob([content], { type: 'text/plain' });
    ext = 'pdf';
  }

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `climate-report-${state}.${ext}`;
  a.click();
  window.URL.revokeObjectURL(url);

  const preview = document.getElementById('reportPreview');
  if (preview) {
    preview.innerHTML = `
      <div style="padding:16px;background:rgba(0,0,0,0.02);border-radius:8px;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
          <i class="fas fa-file-alt" style="font-size:32px;color:var(--cyan);"></i>
          <div>
            <div style="font-weight:600;">climate-report-${state}.${ext}</div>
            <div style="font-size:12px;color:var(--gray-500);">Generated ${new Date().toLocaleDateString()}</div>
          </div>
        </div>
        <div style="font-size:13px;line-height:1.8;">
          <div><strong>Temperature:</strong> ${data.temperature}°C</div>
          <div><strong>Rainfall:</strong> ${data.rainfall} mm</div>
          <div><strong>Humidity:</strong> ${data.humidity}%</div>
          <div><strong>AQI:</strong> ${data.aqi}</div>
        </div>
      </div>`;
  }
  } catch (e) { console.error('generateReportAction:', e); }
}

// ====== RISK ASSESSMENT ======
function loadRiskAssessment() {
  const sel = document.getElementById('reportState');
  if (!sel) return;
  if (!sel.value && sel.options.length > 1) {
    sel.value = sel.options[1].value;
  }
  if (sel.value) assessRisk().then(() => {});
}

async function assessRisk() {
  const state = document.getElementById('reportState')?.value;
  if (!state) return;
  const data = await getStateClimate(state);
  if (!data) return;

  const risks = {
    flood: Math.min(100, Math.round((data.rainfall / 50) * 60 + (data.humidity / 100) * 40)),
    heatwave: Math.min(100, Math.round(((data.temperature - 15) / 25) * 80 + (50 - data.rainfall) / 50 * 20)),
    cyclone: Math.min(100, Math.round((data.humidity / 100) * 50 + (data.rainfall / 50) * 30 + Math.random() * 20)),
    drought: Math.min(100, Math.round(((50 - data.rainfall) / 50) * 70 + ((100 - data.humidity) / 100) * 30)),
  };

  document.getElementById('floodValue').textContent = risks.flood;
  document.getElementById('heatwaveValue').textContent = risks.heatwave;
  document.getElementById('cycloneValue').textContent = risks.cyclone;
  document.getElementById('droughtValue').textContent = risks.drought;

  drawGauge('floodGauge', risks.flood, '#3498db');
  drawGauge('heatwaveGauge', risks.heatwave, '#e74c3c');
  drawGauge('cycloneGauge', risks.cyclone, '#9b59b6');
  drawGauge('droughtGauge', risks.drought, '#f39c12');
}

function drawGauge(canvasId, value, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h - 20, r = Math.min(w, h * 1.2) / 2 - 10;

  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 12; ctx.stroke();

  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI + (value / 100) * Math.PI);
  ctx.strokeStyle = color; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();

  ctx.fillStyle = color; ctx.font = 'bold 16px Inter'; ctx.textAlign = 'center';
  ctx.fillText(`${value}`, cx, cy + 5);
}
