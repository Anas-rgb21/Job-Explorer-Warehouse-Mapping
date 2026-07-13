import random
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

ROLE_POOL = [
    "Forklift Operator", "Order Picker", "Package Handler",
    "Shipping & Receiving Clerk", "Inventory Associate",
    "Loader / Unloader", "Warehouse Supervisor",
    "Quality Control Inspector", "Logistics Coordinator",
    "Material Handler", "Pallet Jack Operator", "Dock Worker"
]

SHIFTS = ["Day Shift (7am-3pm)", "Night Shift (10pm-6am)",
          "Weekend Shift", "Rotating Shift", "Overnight Shift (11pm-7am)"]

DEMAND_TIERS = [
    {"label": "High Demand",     "class": "high",   "pay_min": 19, "pay_max": 27, "urgency": "Hiring Now"},
    {"label": "Moderate Demand", "class": "mod",     "pay_min": 17, "pay_max": 22, "urgency": "Actively Hiring"},
    {"label": "Seasonal Surge",  "class": "surge",   "pay_min": 20, "pay_max": 30, "urgency": "Urgent"},
    {"label": "Steady Demand",   "class": "steady",  "pay_min": 16, "pay_max": 20, "urgency": "Open Positions"},
    {"label": "Low Demand",      "class": "low",     "pay_min": 15, "pay_max": 18, "urgency": "Limited Openings"},
]


@app.route('/')
def home():
    return jsonify({"message": "WareHunt API is live!"})


@app.route('/explore', methods=['POST'])
def explore():
    try:
        data = request.get_json()
        lat = float(data.get('lat'))
        lon = float(data.get('lon'))

        # Deterministic pseudo-market snapshot seeded by location,
        # so the same coordinates always return the same reading.
        seed = int(abs(lat * 1000) + abs(lon * 1000))
        rng = random.Random(seed)

        tier = DEMAND_TIERS[seed % len(DEMAND_TIERS)]
        num_roles = rng.randint(3, 5)
        top_roles = rng.sample(ROLE_POOL, num_roles)
        open_positions = rng.randint(8, 140)
        avg_pay = round((tier["pay_min"] + tier["pay_max"]) / 2, 2)
        shift_options = rng.sample(SHIFTS, rng.randint(2, 3))
        commute_note = rng.choice([
            "Most listings within 15 km of this point",
            "Cluster of facilities near major highway access",
            "Concentrated around the industrial/logistics zone",
            "Spread across suburban distribution parks"
        ])

        return jsonify({
            "lat": lat,
            "lon": lon,
            "demand_tier": tier["label"],
            "demand_class": tier["class"],
            "urgency": tier["urgency"],
            "open_positions": open_positions,
            "pay_range": f"${tier['pay_min']} - ${tier['pay_max']} / hr",
            "avg_pay": f"${avg_pay} / hr",
            "top_roles": top_roles,
            "shift_options": shift_options,
            "commute_note": commute_note
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 400


if __name__ == '__main__':
    app.run(debug=True)
