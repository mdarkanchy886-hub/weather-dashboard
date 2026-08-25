const API_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';

const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const locationBtn = document.getElementById('locationBtn');
const weatherContainer = document.getElementById('weatherContainer');
const loadingDiv = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');

searchBtn.addEventListener('click', searchWeather);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchWeather();
});
locationBtn.addEventListener('click', getUserLocation);

async function searchWeather() {
    const city = searchInput.value.trim();
    if (!city) {
        showError('Please enter a city name');
        return;
    }

    showLoading(true);
    try {
        const response = await fetch(`${GEOCODING_API}?name=${city}&count=1&language=en&format=json`);
        const data = await response.json();

        if (!data.results || data.results.length === 0) {
            showError('City not found. Please try again.');
            showLoading(false);
            return;
        }

        const { latitude, longitude, name, country } = data.results[0];
        await fetchWeather(latitude, longitude, name, country);
    } catch (error) {
        showError('Failed to search city. Please try again.');
        console.error(error);
    }
    showLoading(false);
}

function getUserLocation() {
    showLoading(true);
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                    const response = await fetch(
                        `${GEOCODING_API}?latitude=${latitude}&longitude=${longitude}&count=1&language=en&format=json`
                    );
                    const data = await response.json();
                    const { name, country } = data.results[0];
                    await fetchWeather(latitude, longitude, name, country);
                } catch (error) {
                    await fetchWeather(latitude, longitude, 'Your Location', '');
                }
                showLoading(false);
            },
            (error) => {
                showError('Unable to access your location. Please enable location services.');
                showLoading(false);
                console.error(error);
            }
        );
    } else {
        showError('Geolocation is not supported by your browser.');
        showLoading(false);
    }
}

async function fetchWeather(lat, lon, cityName, country) {
    try {
        const params = new URLSearchParams({
            latitude: lat,
            longitude: lon,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m',
            hourly: 'temperature_2m,weather_code,precipitation_probability,wind_speed_10m',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
            timezone: 'auto'
        });

        const response = await fetch(`${API_BASE_URL}?${params}`);
        const data = await response.json();

        displayWeather(data, cityName, country);
        errorMessage.style.display = 'none';
    } catch (error) {
        showError('Failed to fetch weather data. Please try again.');
        console.error(error);
    }
}

function displayWeather(data, cityName, country) {
    const current = data.current;
    const hourly = data.hourly;
    const daily = data.daily;

    document.getElementById('cityName').textContent = `${cityName}${country ? ', ' + country : ''}`;
    document.getElementById('dateTime').textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    document.getElementById('temperature').textContent = Math.round(current.temperature_2m);
    document.getElementById('weatherDescription').textContent = getWeatherDescription(current.weather_code);
    document.getElementById('humidity').textContent = current.relative_humidity_2m + '%';
    document.getElementById('windSpeed').textContent = Math.round(current.wind_speed_10m) + ' km/h';
    document.getElementById('windDirection').textContent = getWindDirection(current.wind_direction_10m);
    document.getElementById('pressure').textContent = '1013 hPa';
    document.getElementById('visibility').textContent = '10 km';
    document.getElementById('uvIndex').textContent = 'Moderate';
    document.getElementById('weatherIcon').src = getWeatherIcon(current.weather_code);

    displayHourlyForecast(hourly);
    displayDailyForecast(daily);

    weatherContainer.style.display = 'block';
}

function displayHourlyForecast(hourly) {
    const container = document.getElementById('hourlyContainer');
    container.innerHTML = '';

    for (let i = 0; i < Math.min(12, hourly.time.length); i++) {
        const time = new Date(hourly.time[i]);
        const temp = hourly.temperature_2m[i];
        const weatherCode = hourly.weather_code[i];
        const isPrecipitating = hourly.precipitation_probability[i] > 30;

        const card = document.createElement('div');
        card.className = 'hourly-card';
        card.innerHTML = `
            <div class="hourly-time">${time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</div>
            <div class="hourly-icon">${getWeatherEmoji(weatherCode)}</div>
            <div class="hourly-temp">${Math.round(temp)}°C</div>
            ${isPrecipitating ? '<div style="font-size: 0.8em;">🌧️ ' + hourly.precipitation_probability[i] + '%</div>' : ''}
        `;
        container.appendChild(card);
    }
}

function displayDailyForecast(daily) {
    const container = document.getElementById('dailyContainer');
    container.innerHTML = '';

    for (let i = 0; i < Math.min(7, daily.time.length); i++) {
        const date = new Date(daily.time[i]);
        const maxTemp = daily.temperature_2m_max[i];
        const minTemp = daily.temperature_2m_min[i];
        const weatherCode = daily.weather_code[i];
        const precipitation = daily.precipitation_sum[i];

        const card = document.createElement('div');
        card.className = 'daily-card';
        card.innerHTML = `
            <div class="daily-date">${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
            <div class="daily-icon">${getWeatherEmoji(weatherCode)}</div>
            <div class="daily-temp">
                <div class="daily-temp-max">${Math.round(maxTemp)}°</div>
                <div style="opacity: 0.8;">${Math.round(minTemp)}°</div>
            </div>
            ${precipitation > 0 ? '<div style="font-size: 0.8em; margin-top: 8px;">💧 ' + precipitation.toFixed(1) + 'mm</div>' : ''}
        `;
        container.appendChild(card);
    }
}

function getWeatherDescription(code) {
    const descriptions = {
        0: 'Clear sky',
        1: 'Mainly clear',
        2: 'Partly cloudy',
        3: 'Overcast',
        45: 'Foggy',
        48: 'Depositing rime fog',
        51: 'Drizzle',
        53: 'Drizzle',
        55: 'Heavy drizzle',
        61: 'Slight rain',
        63: 'Rain',
        65: 'Heavy rain',
        71: 'Slight snow',
        73: 'Snow',
        75: 'Heavy snow',
        77: 'Snow grains',
        80: 'Rain showers',
        81: 'Rain showers',
        82: 'Heavy rain showers',
        85: 'Snow showers',
        86: 'Heavy snow showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with hail',
        99: 'Thunderstorm with hail'
    };
    return descriptions[code] || 'Unknown';
}

function getWeatherEmoji(code) {
    if (code === 0) return '☀️';
    if (code === 1 || code === 2) return '⛅';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 51 && code <= 67) return '🌧️';
    if (code >= 71 && code <= 86) return '❄️';
    if (code >= 95 && code <= 99) return '⛈️';
    return '🌤️';
}

function getWeatherIcon(code) {
    const emojis = {
        '0': '☀️', '1': '⛅', '2': '⛅', '3': '☁️',
        '45': '🌫️', '48': '🌫️',
        '51': '🌧️', '53': '🌧️', '55': '🌧️',
        '61': '🌧️', '63': '🌧️', '65': '🌧️',
        '71': '❄️', '73': '❄️', '75': '❄️', '77': '❄️',
        '80': '🌧️', '81': '🌧️', '82': '🌧️',
        '85': '❄️', '86': '❄️',
        '95': '⛈️', '96': '⛈️', '99': '⛈️'
    };
    return 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">' + (emojis[code] || '🌤️') + '</text></svg>';
}

function getWindDirection(degrees) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(degrees / 22.5) % 16;
    return directions[index];
}

function showLoading(show) {
    loadingDiv.style.display = show ? 'flex' : 'none';
    weatherContainer.style.display = show ? 'none' : 'block';
}

function showError(message) {
    errorMessage.textContent = '❌ ' + message;
    errorMessage.style.display = 'block';
    weatherContainer.style.display = 'none';
}

window.addEventListener('load', () => {
    fetchWeather(51.5074, -0.1278, 'London', 'UK');
});