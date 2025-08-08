# Solar Autonomy Calculator

This is a simple web-based solar autonomy calculator designed for outdoor public lighting systems. It follows industry‐standard sizing practices and allows you to size a solar panel and battery or calculate autonomy based on provided components. It accounts for motion sensing, location‐based sun hours, and loss factors such as panel degradation and system losses.

## Features

* **Two calculation modes**:
  * **Sizing Mode** – Compute the required solar panel wattage and battery capacity (Ah/Wh) for a desired number of autonomy nights.
  * **Autonomy Mode** – Compute the number of autonomy nights given a solar panel size and battery capacity.
* **Motion sensing model** – Configure dim brightness percentage, motion trigger count, and full brightness duration to estimate daily energy consumption.
* **Location & sun hours** – Specify latitude and longitude and optionally fetch solar irradiance data from the Australian Bureau of Meteorology using the Open‑Meteo API. You can also enter sun hours manually.
* **Loss factors** – Include panel degradation and system loss factors for a realistic system design.
* **Clean, modern user interface** – Built with plain HTML and CSS for quick deployment without a build step.

## Running Locally

No build tools are required. Simply open `index.html` in any modern web browser. To fetch sun hours from the Bureau of Meteorology, internet access is required. Otherwise, manually enter the `Available sun hours`.

## Usage

1. Select **Sizing Mode** or **Autonomy Mode** at the top of the page.
2. Fill in the required fields:
   - **Luminaire & Operation**: luminaire wattage, operating hours, and system voltage.
   - **Motion Sensing**: dim brightness percentage, number of motion triggers per night, and full brightness duration in seconds.
   - **Location & Sun Hours**: latitude, longitude, and available sun hours. Click **Fetch from BOM** to retrieve average sun hours for the next three days (internet required).
   - **Loss Factors**: panel degradation (%) and system losses (%).
3. For **Sizing Mode**, also specify the desired number of autonomy nights and battery type. For **Autonomy Mode**, provide the solar panel wattage and battery capacity in Wh.
4. Click **Calculate** to see a summary of your input and the computed results.

## Calculation Formulas

The calculator follows the methodology described in the accompanying documentation:

1. **Daily Energy Consumption (Wh)**: When using a motion sensor, dim hours and full‑brightness hours are computed from the operating hours, motion trigger count, and full brightness duration. Daily energy is then `DimWatts × DimHours + FullWatts × FullHours`.
2. **Daily Current (A)**: `DailyEnergyWh ÷ SystemVoltage`.
3. **Sizing Mode**:
   - Account for panel degradation and system losses by multiplying the daily current by `(1 + degradation)` and `(1 + systemLosses)`.
   - Required solar panel current is `AmpsWithLosses ÷ AvailableSunHours`.
   - Estimate the solar panel wattage using the heuristic that a 100 W panel produces ~5.5 A at 12 V.
   - Battery capacity is `DailyCurrent × AutonomyDays` (in Ah) and `Ah × SystemVoltage` (in Wh).
4. **Autonomy Mode**:
   - Compute the solar panel’s peak current from its wattage using the same 5.5 A/100 W heuristic.
   - Calculate the solar panel’s daily current contribution after losses.
   - Net daily current drawn from the battery is `DailyCurrent – PanelDailyCurrentAfterLosses`.
   - Autonomy days is `BatteryCapacityAh ÷ NetDailyCurrent`. If the net current is negative (i.e. the panel produces more current than consumed), autonomy is effectively infinite.

## License

This example project is provided for demonstration purposes and is released under the MIT License. You may adapt it to suit your needs.