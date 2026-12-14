const searchInput = document.querySelector('.input_search');
const searchBtn = document.querySelector('.search_btn');
const unitsBtn = document.querySelector('.units_btn');
const errorMsg = document.querySelector('.error_msg');

const cityTitle = document.querySelector('.city h3');
const cityDate = document.querySelector('.city p');
const currentIconEl = document.querySelector('.current_icon');
const currentTempEl = document.querySelector('.current_temp');

const feelsLikeEl = document.querySelector('.feels_like span');
const humidityEl = document.querySelector('.humidity span');
const windEl = document.querySelector('.wind span');
const precipitationEl = document.querySelector('.precipitation span');

const weekDaysGrid = document.querySelector('.week_days_grid');
const daySelect = document.querySelector('.day_select');
const hourlyList = document.querySelector('.hourly_list');

let isMetric = true;
let currentSearchQuery = 'Baku';
let weatherDataCache = null;

function getWeatherIcon(code) {
  if (code === 0) return '☀️';
  if (code === 1 || code === 2) return '⛅';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '❄️';
  if (code >= 80 && code <= 82) return '🌦️';
  if (code >= 85 && code <= 86) return '🌨️';
  if (code >= 95) return '⛈️';
  return '⛅';
}

function formatDate(dateString) {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateString).toLocaleDateString('ru-RU', options);
}

async function getWeather(query) {
  errorMsg.style.display = 'none';
  try {
    // Собираем полный адрес геокодинга Open-Meteo
    const geoHost = 'https://' + 'geocoding-api.' + 'open-meteo.com';
    const geoPath = '/v1/search?name=' + encodeURIComponent(query) + '&count=10&language=en&format=json';
    
    const geoRes = await fetch(geoHost + geoPath);
    if (!geoRes.ok) throw new Error('Ошибка геокодинга');
    const geoData = await geoRes.json();

    // Фильтруем строго по Азербайджану (AZ)
    const azLocations = geoData.results ? geoData.results.filter(item => item.country_code === 'AZ') : [];

    if (azLocations.length === 0) {
      errorMsg.textContent = 'Населённый пункт в Азербайджане не найден. Попробуйте: Baku, Khatai, Mashtaga, Ganja, Sumqayit, Sheki.';
      errorMsg.style.display = 'block';
      return;
    }

    const location = azLocations[0];
    currentSearchQuery = query;

    const tempUnit = isMetric ? 'celsius' : 'fahrenheit';
    const windUnit = isMetric ? 'kmh' : 'mph';

    // Собираем полный адрес прогноза погоды Open-Meteo
    const weatherHost = 'https://' + 'api.' + 'open-meteo.com';
    const weatherPath = `/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBaku&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}`;

    const weatherRes = await fetch(weatherHost + weatherPath);
    if (!weatherRes.ok) throw new Error('Ошибка получения прогноза');
    const data = await weatherRes.json();
    weatherDataCache = data;

    const displayName = location.admin1 && location.admin1 !== location.name 
      ? `${location.name} (${location.admin1}), AZ` 
      : `${location.name}, AZ`;

    updateUI(displayName, data);
  } catch (error) {
    console.error('Детали ошибки:', error);
    errorMsg.textContent = 'Ошибка соединения с сервером погоды. Проверьте интернет или повторите позже.';
    errorMsg.style.display = 'block';
  }
}

function updateUI(displayName, data) {
  const current = data.current;
  const daily = data.daily;

  cityTitle.textContent = displayName;
  cityDate.textContent = formatDate(current.time);
  currentIconEl.textContent = getWeatherIcon(current.weather_code);
  currentTempEl.textContent = `${Math.round(current.temperature_2m)}°`;

  feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°`;
  humidityEl.textContent = `${current.relative_humidity_2m} %`;
  windEl.textContent = `${Math.round(current.wind_speed_10m)} ${isMetric ? 'km/h' : 'mph'}`;
  precipitationEl.textContent = `${current.precipitation} mm`;

  weekDaysGrid.innerHTML = '';
  daySelect.innerHTML = '';

  daily.time.forEach((timeStr, index) => {
    const dateObj = new Date(timeStr);
    const shortDay = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    const fullDay = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
    const maxTemp = Math.round(daily.temperature_2m_max[index]);
    const minTemp = Math.round(daily.temperature_2m_min[index]);
    const icon = getWeatherIcon(daily.weather_code[index]);

    const dayCard = document.createElement('div');
    dayCard.className = 'week_day';
    dayCard.innerHTML = `
      <p>${shortDay}</p>
      <span class="weather_emoji">${icon}</span>
      <div class="day_temps">
        <span>${maxTemp}°</span>
        <span>${minTemp}°</span>
      </div>
    `;
    weekDaysGrid.appendChild(dayCard);

    const option = document.createElement('option');
    option.value = timeStr;
    option.textContent = fullDay;
    daySelect.appendChild(option);
  });

  renderHourlyForecast(daily.time[0]);
}

function renderHourlyForecast(selectedDate) {
  if (!weatherDataCache) return;
  hourlyList.innerHTML = '';

  const hourlyTimes = weatherDataCache.hourly.time;
  const hourlyTemps = weatherDataCache.hourly.temperature_2m;
  const hourlyCodes = weatherDataCache.hourly.weather_code;

  hourlyTimes.forEach((timeStr, i) => {
    if (timeStr.startsWith(selectedDate)) {
      const dateObj = new Date(timeStr);
      const formattedHour = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      const temp = Math.round(hourlyTemps[i]);
      const icon = getWeatherIcon(hourlyCodes[i]);

      const hourItem = document.createElement('div');
      hourItem.className = 'hour_item';
      hourItem.innerHTML = `
        <div class="hour_left">
          <span>${icon}</span>
          <span>${formattedHour}</span>
        </div>
        <span class="hour_temp">${temp}°</span>
      `;
      hourlyList.appendChild(hourItem);
    }
  });
}

searchBtn.addEventListener('click', () => {
  const val = searchInput.value.trim();
  if (val) getWeather(val);
});

searchInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && searchInput.value.trim()) {
    getWeather(searchInput.value.trim());
  }
});

daySelect.addEventListener('change', (e) => {
  renderHourlyForecast(e.target.value);
});

unitsBtn.addEventListener('click', () => {
  isMetric = !isMetric;
  unitsBtn.textContent = isMetric ? '⚙️ Units (°C)' : '⚙️ Units (°F)';
  getWeather(currentSearchQuery);
});

getWeather(currentSearchQuery);
