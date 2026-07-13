# WareHunt

WareHunt is a location-based warehouse job market explorer. Click anywhere on an interactive map (or search a city) and get a snapshot of warehouse hiring demand for that area — open positions, pay range, top roles in demand, shift options — plus real nearby warehouse/industrial buildings pulled live from OpenStreetMap, each with a generated job posting.

## How it works

- The frontend (`index.html`, `style.css`, `script.js`) renders a dark-themed interactive Leaflet map.
- When you click a point (or search a place), the app sends the coordinates to the backend **and** queries OpenStreetMap's Overpass API for real warehouse/industrial buildings nearby.
- The backend (`app.py`), a Flask API, receives the coordinates at `/explore` and returns a deterministic job-market snapshot for that location:

| Demand tier | Pay range | Urgency |
|---|---|---|
| High Demand | $19 - $27 / hr | Hiring Now |
| Moderate Demand | $17 - $22 / hr | Actively Hiring |
| Seasonal Surge | $20 - $30 / hr | Urgent |
| Steady Demand | $16 - $20 / hr | Open Positions |
| Low Demand | $15 - $18 / hr | Limited Openings |

  The tier is picked deterministically from the coordinates, so the same location always returns the same reading.

- Each nearby warehouse building found via Overpass gets a generated job posting (role, hourly pay, shift, opening count, urgency badge) derived deterministically from its OSM id — so pins stay consistent across reloads.
- Results appear in the animated sidebar panel: market stats, demand badge, top roles, shift pills, and a clickable list of nearby warehouse job cards (opens the facility in Google Maps).

## Tech stack

- **Frontend:** HTML, CSS, JavaScript, Leaflet.js
- **Backend:** Python, Flask, Flask-CORS
- **Data:** OpenStreetMap Overpass API (real warehouse/industrial buildings), Nominatim (place search)

## Project structure

```
warehouse-job-explorer/
├── app.py          # Flask API — /explore endpoint (job market snapshot)
├── index.html      # Map + animated panel UI
├── script.js       # Map click handling, Overpass queries, job generation, rendering
├── style.css       # Dark industrial dashboard styling
└── README.md
```

## Getting started

### Prerequisites

- Python 3.8+
- pip

### Backend setup

```bash
pip install flask flask-cors
python app.py
```

The API starts at `http://127.0.0.1:5000`.

### Frontend setup

Open `index.html` in your browser (or serve it locally):

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000` and click anywhere on the map, or search a city.

## API reference

### `GET /`
Health check — returns confirmation the API is running.

### `POST /explore`

Request body:
```json
{ "lat": 31.5497, "lon": 74.3436 }
```

Response:
```json
{
  "lat": 31.5497,
  "lon": 74.3436,
  "demand_tier": "High Demand",
  "demand_class": "high",
  "urgency": "Hiring Now",
  "open_positions": 87,
  "pay_range": "$19 - $27 / hr",
  "avg_pay": "$23.0 / hr",
  "top_roles": ["Forklift Operator", "Order Picker", "Inventory Associate"],
  "shift_options": ["Day Shift (7am-3pm)", "Night Shift (10pm-6am)"],
  "commute_note": "Cluster of facilities near major highway access"
}
```

## Roadmap

- [ ] Wire up a real job board API (Indeed, LinkedIn, ZipRecruiter) for live listings
- [ ] Add salary comparison against regional cost-of-living data
- [ ] Persist and display a history of searched locations
- [ ] Filters for shift type, pay minimum, and role
- [ ] "Apply now" links per listing

## Author

Muhammad Anas
