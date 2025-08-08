// Solar Autonomy Calculator JS
// This script implements the calculation logic for both sizing mode and
// autonomy-from-components mode as described in the accompanying
// documentation. It also provides a mechanism to fetch sun hours data
// from the Australian Bureau of Meteorology via the Open‑Meteo API.

document.addEventListener('DOMContentLoaded', () => {
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const sizingSection = document.querySelector('.sizing-only');
  const autonomySection = document.querySelector('.autonomy-only');
  const fetchSunButton = document.getElementById('fetchSunHours');
  const statusEl = document.getElementById('sunHoursStatus');
  const resultsEl = document.getElementById('results');
  const calculateBtn = document.getElementById('calculateButton');

  // Helper to read numeric input safely
  function readNumber(id) {
    const el = document.getElementById(id);
    return el && el.value !== '' ? parseFloat(el.value) : 0;
  }

  // Toggle sections based on selected mode
  function updateMode() {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    if (mode === 'sizing') {
      sizingSection.style.display = '';
      autonomySection.style.display = 'none';
    } else {
      sizingSection.style.display = 'none';
      autonomySection.style.display = '';
    }
    // Clear previous results whenever mode changes
    resultsEl.innerHTML = '';
  }

  modeRadios.forEach(radio => radio.addEventListener('change', updateMode));
  updateMode();

  // Fetch sun hours via Open‑Meteo API
  async function fetchSunHours() {
    const lat = readNumber('latitude');
    const lon = readNumber('longitude');
    if (isNaN(lat) || isNaN(lon)) {
      statusEl.textContent = 'Please enter valid latitude and longitude.';
      return;
    }
    statusEl.textContent = 'Fetching BOM data…';
    try {
      const url = new URL('https://api.open-meteo.com/v1/bom');
      url.searchParams.set('latitude', lat);
      url.searchParams.set('longitude', lon);
      url.searchParams.set('hourly', 'shortwave_radiation');
      url.searchParams.set('forecast_days', '3');
      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      const data = await response.json();
      // Expect data.hourly.shortwave_radiation as array of W/m² values
      const radiation = data.hourly && data.hourly.shortwave_radiation;
      if (!Array.isArray(radiation) || radiation.length === 0) {
        throw new Error('No radiation data returned');
      }
      // group by day: each 24 values correspond to one day (hourly)
      const valuesPerDay = 24;
      const days = Math.floor(radiation.length / valuesPerDay);
      let sunHoursSum = 0;
      for (let d = 0; d < days; d++) {
        const slice = radiation.slice(d * valuesPerDay, (d + 1) * valuesPerDay);
        const dailyTotalKwhM2 = slice.reduce((sum, val) => sum + val, 0) / 1000;
        sunHoursSum += dailyTotalKwhM2;
      }
      const avgSunHours = sunHoursSum / days;
      // update input
      const sunHoursEl = document.getElementById('sunHours');
      sunHoursEl.value = avgSunHours.toFixed(2);
      statusEl.textContent = `Sun hours updated from BOM (avg of ${days} day${days > 1 ? 's' : ''}).`;
    } catch (err) {
      statusEl.textContent = `Error fetching data: ${err.message}`;
    }
  }
  fetchSunButton.addEventListener('click', fetchSunHours);

  // Main calculation handler
  function calculate() {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    // Common inputs
    const P = readNumber('luminairePower'); // luminaire power W
    const hours = readNumber('operatingHours'); // hours per night
    const voltage = readNumber('systemVoltage'); // V
    const dimPerc = readNumber('dimPercentage') / 100; // fraction
    const triggers = readNumber('motionTriggers');
    const fullDurationSec = readNumber('fullBrightnessDuration');
    const panelDeg = readNumber('panelDegradation') / 100; // fraction
    const sysLoss = readNumber('systemLosses') / 100; // fraction
    const sunHours = readNumber('sunHours');
    // Validate common inputs
    if (P <= 0 || hours <= 0 || voltage <= 0 || sunHours <= 0) {
      resultsEl.innerHTML = '<p>Please fill in positive values for power, hours, voltage and sun hours.</p>';
      return;
    }
    // Energy consumption with motion
    const dimWatts = P * dimPerc;
    const totalFullSeconds = triggers * fullDurationSec;
    const totalFullHours = totalFullSeconds / 3600;
    const dimHours = Math.max(hours - totalFullHours, 0);
    const dailyEnergyWh = (dimWatts * dimHours) + (P * totalFullHours);
    const dailyAmps = dailyEnergyWh / voltage;

    let outputHtml = '';
    outputHtml += `<h3>System Summary</h3>`;
    outputHtml += `<p>Daily energy consumption: <strong>${dailyEnergyWh.toFixed(2)} Wh</strong></p>`;
    outputHtml += `<p>Operating hours: ${hours} h (dim for ${dimHours.toFixed(2)} h, full brightness for ${totalFullHours.toFixed(2)} h)</p>`;
    outputHtml += `<p>Daily current required: ${dailyAmps.toFixed(2)} A (at ${voltage} V)</p>`;
    outputHtml += `<p>Available sun hours: ${sunHours} h</p>`;
    outputHtml += `<p>Panel degradation factor: ${(panelDeg * 100).toFixed(0)}%, System losses factor: ${(sysLoss * 100).toFixed(0)}%</p>`;

    if (mode === 'sizing') {
      const autonomyDays = readNumber('autonomyDays');
      if (autonomyDays <= 0) {
        resultsEl.innerHTML = '<p>Please enter a positive number of autonomy days.</p>';
        return;
      }
      // Steps per spec
      const ampsWithSolarDegradation = dailyAmps * (1 + panelDeg);
      const ampsWithSystemLosses = ampsWithSolarDegradation * (1 + sysLoss);
      const requiredSolarPanelAmps = ampsWithSystemLosses / sunHours;
      // Panel sizing: 100W yields ~5.5 A at 12V, scale accordingly
      const estimatedSolarPanelWatts = requiredSolarPanelAmps * (100 / 5.5);
      const batteryCapacityAh = dailyAmps * autonomyDays;
      const batteryCapacityWh = batteryCapacityAh * voltage;
      // Battery type influences backup nights; we display anyway
      const batteryType = document.getElementById('batteryType').value;
      outputHtml += `<h3>Sizing Results</h3>`;
      outputHtml += `<p>Required solar panel current: ${requiredSolarPanelAmps.toFixed(2)} A</p>`;
      outputHtml += `<p><strong>Estimated solar panel size: ${estimatedSolarPanelWatts.toFixed(0)} W</strong></p>`;
      outputHtml += `<p><strong>Battery capacity: ${batteryCapacityAh.toFixed(0)} Ah (${batteryCapacityWh.toFixed(0)} Wh)</strong></p>`;
      outputHtml += `<p>Battery type selected: ${batteryType === 'lithium' ? 'Lithium' : 'GEL/AGM'}</p>`;
      outputHtml += `<p>Autonomy nights: ${autonomyDays}</p>`;
    } else {
      // Autonomy-from-components mode
      const panelWatts = readNumber('providedSolarPanelWatts');
      const batteryWh = readNumber('providedBatteryWh');
      if (panelWatts <= 0 || batteryWh <= 0) {
        resultsEl.innerHTML = '<p>Please enter positive solar panel wattage and battery capacity.</p>';
        return;
      }
      const solarPanelAmps = (panelWatts / 100) * 5.5;
      const solarPanelDailyAmpsAfterLosses = solarPanelAmps * sunHours / ((1 + panelDeg) * (1 + sysLoss));
      const netBatteryAmps = dailyAmps - solarPanelDailyAmpsAfterLosses;
      const batteryCapacityAh = batteryWh / voltage;
      let autonomy;
      if (netBatteryAmps <= 0) {
        autonomy = Infinity;
      } else {
        autonomy = batteryCapacityAh / netBatteryAmps;
      }
      outputHtml += `<h3>Autonomy from Components Results</h3>`;
      outputHtml += `<p>Solar panel amps output: ${solarPanelAmps.toFixed(2)} A</p>`;
      outputHtml += `<p>Solar panel daily amps after losses: ${solarPanelDailyAmpsAfterLosses.toFixed(2)} A</p>`;
      outputHtml += `<p>Net daily amps drawn from battery: ${netBatteryAmps.toFixed(2)} A</p>`;
      outputHtml += `<p>Provided battery capacity: ${batteryCapacityAh.toFixed(2)} Ah (${batteryWh.toFixed(0)} Wh)</p>`;
      if (autonomy === Infinity) {
        outputHtml += `<p><strong>Calculated autonomy: infinite (solar panel covers all load)</strong></p>`;
      } else {
        outputHtml += `<p><strong>Calculated autonomy days: ${autonomy.toFixed(1)} nights</strong></p>`;
      }
    }
    resultsEl.innerHTML = outputHtml;
  }

  calculateBtn.addEventListener('click', calculate);
});