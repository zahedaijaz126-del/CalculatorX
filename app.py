"""Flask backend for CalculatorX — multi-mode calculator suite."""

import math
import os
import re
from datetime import datetime, timedelta

from flask import Flask, jsonify, render_template, request

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-calculatorx-change-in-production")
app.config["ENV"] = os.environ.get("FLASK_ENV", "development")
IS_PRODUCTION = app.config["ENV"] == "production"

ALLOWED_NAMES = {
    "pi": math.pi,
    "e": math.e,
    "sqrt": math.sqrt,
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "asin": math.asin,
    "acos": math.acos,
    "atan": math.atan,
    "log": math.log10,
    "ln": math.log,
    "abs": abs,
    "pow": pow,
    "floor": math.floor,
    "ceil": math.ceil,
    "factorial": math.factorial,
    "degrees": math.degrees,
    "radians": math.radians,
}

UNIT_CONVERSIONS = {
    ("celsius", "fahrenheit"): lambda v: v * 9 / 5 + 32,
    ("fahrenheit", "celsius"): lambda v: (v - 32) * 5 / 9,
    ("meters", "feet"): lambda v: v * 3.28084,
    ("feet", "meters"): lambda v: v / 3.28084,
    ("kg", "lbs"): lambda v: v * 2.20462,
    ("lbs", "kg"): lambda v: v / 2.20462,
    ("km", "miles"): lambda v: v * 0.621371,
    ("miles", "km"): lambda v: v / 0.621371,
    ("cm", "inches"): lambda v: v / 2.54,
    ("inches", "cm"): lambda v: v * 2.54,
}


def _num(val, name="value"):
    try:
        n = float(val)
        if not math.isfinite(n):
            raise ValueError
        return n
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Invalid {name}") from exc


def safe_eval(expression: str) -> float:
    expr = expression.strip().replace("^", "**")
    expr = re.sub(r"(\d+)!", r"factorial(\1)", expr)

    stripped = re.sub(r"[a-zA-Z_]+", "", expr)
    if not re.match(r"^[0-9+\-*/().,%\s]*$", stripped.replace("**", "")):
        raise ValueError("Invalid characters in expression")

    for name in ("pi", "e"):
        expr = re.sub(rf"\b{name}\b", str(ALLOWED_NAMES[name]), expr)

    namespace = {"__builtins__": {}}
    namespace.update(ALLOWED_NAMES)

    try:
        result = eval(expr, namespace)  # noqa: S307
    except Exception as exc:
        raise ValueError(f"Cannot evaluate: {exc}") from exc

    if not isinstance(result, (int, float)) or not math.isfinite(result):
        raise ValueError("Result is not a finite number")
    return float(result)


def solve_bmi(params):
    weight = _num(params.get("weight"), "weight")
    height = _num(params.get("height"), "height")
    unit = params.get("unit", "metric")

    if unit == "imperial":
        weight_kg = weight * 0.453592
        height_m = height * 0.0254
    else:
        weight_kg = weight
        height_m = height / 100 if height > 3 else height

    if height_m <= 0:
        raise ValueError("Height must be positive")

    bmi = weight_kg / (height_m ** 2)
    if bmi < 18.5:
        category = "Underweight"
    elif bmi < 25:
        category = "Normal"
    elif bmi < 30:
        category = "Overweight"
    else:
        category = "Obese"

    return {
        "bmi": round(bmi, 2),
        "category": category,
        "healthy_weight_min": round(18.5 * height_m ** 2, 1),
        "healthy_weight_max": round(24.9 * height_m ** 2, 1),
    }


def solve_date(params):
    op = params.get("operation", "diff")
    if op == "diff":
        d1 = datetime.strptime(params.get("date1", ""), "%Y-%m-%d")
        d2 = datetime.strptime(params.get("date2", ""), "%Y-%m-%d")
        diff = abs((d2 - d1).days)
        return {"days": diff, "weeks": round(diff / 7, 2), "months_approx": round(diff / 30.44, 2)}
    if op == "add":
        d = datetime.strptime(params.get("date", ""), "%Y-%m-%d")
        days = int(params.get("days", 0))
        result = d + timedelta(days=days)
        return {"result_date": result.strftime("%Y-%m-%d"), "weekday": result.strftime("%A")}
    raise ValueError("Unknown date operation")


def solve_time(params):
    op = params.get("operation", "diff")

    def parse_time(t):
        parts = t.strip().split(":")
        h, m = int(parts[0]), int(parts[1]) if len(parts) > 1 else 0
        return h * 60 + m

    if op == "diff":
        m1, m2 = parse_time(params["time1"]), parse_time(params["time2"])
        diff = abs(m2 - m1)
        return {"hours": diff // 60, "minutes": diff % 60, "total_minutes": diff}
    if op == "add":
        base = parse_time(params["time"])
        add_h = int(params.get("hours", 0))
        add_m = int(params.get("minutes", 0))
        total = (base + add_h * 60 + add_m) % (24 * 60)
        return {"result_time": f"{total // 60:02d}:{total % 60:02d}"}
    raise ValueError("Unknown time operation")


def solve_geometry(params):
    shape = params.get("shape", "")
    p = params

    if shape == "circle":
        r = _num(p["radius"], "radius")
        return {"area": math.pi * r ** 2, "circumference": 2 * math.pi * r}
    if shape == "rectangle":
        l, w = _num(p["length"], "length"), _num(p["width"], "width")
        return {"area": l * w, "perimeter": 2 * (l + w)}
    if shape == "triangle":
        b, h = _num(p["base"], "base"), _num(p["height"], "height")
        return {"area": 0.5 * b * h}
    if shape == "sphere":
        r = _num(p["radius"], "radius")
        return {"volume": (4 / 3) * math.pi * r ** 3, "surface_area": 4 * math.pi * r ** 2}
    if shape == "cylinder":
        r, h = _num(p["radius"], "radius"), _num(p["height"], "height")
        return {"volume": math.pi * r ** 2 * h, "surface_area": 2 * math.pi * r * (r + h)}
    if shape == "pythagoras":
        def optional(v):
            if v is None or (isinstance(v, str) and not v.strip()):
                return None
            return _num(v)

        va, vb, vc = optional(p.get("a")), optional(p.get("b")), optional(p.get("c"))
        known = sum(x is not None for x in (va, vb, vc))
        if known != 2:
            raise ValueError("Provide exactly two sides")
        if vc is None:
            return {"hypotenuse": math.sqrt(va ** 2 + vb ** 2), "missing": "c"}
        if va is None:
            return {"side_a": math.sqrt(vc ** 2 - vb ** 2), "missing": "a"}
        return {"side_b": math.sqrt(vc ** 2 - va ** 2), "missing": "b"}
    raise ValueError(f"Unknown shape: {shape}")


def solve_algebra(params):
    kind = params.get("kind", "quadratic")

    if kind == "quadratic":
        a, b, c = _num(params["a"]), _num(params["b"]), _num(params["c"])
        if a == 0:
            raise ValueError("a cannot be zero")
        disc = b ** 2 - 4 * a * c
        if disc < 0:
            return {"discriminant": disc, "roots": "No real roots", "nature": "complex"}
        if disc == 0:
            x = -b / (2 * a)
            return {"discriminant": 0, "x1": x, "x2": x, "nature": "equal real roots"}
        x1 = (-b + math.sqrt(disc)) / (2 * a)
        x2 = (-b - math.sqrt(disc)) / (2 * a)
        return {"discriminant": disc, "x1": x1, "x2": x2, "nature": "distinct real roots"}

    if kind == "linear":
        # a1*x + b1*y = c1, a2*x + b2*y = c2
        a1, b1, c1 = _num(params["a1"]), _num(params["b1"]), _num(params["c1"])
        a2, b2, c2 = _num(params["a2"]), _num(params["b2"]), _num(params["c2"])
        det = a1 * b2 - a2 * b1
        if det == 0:
            raise ValueError("No unique solution (lines parallel or coincident)")
        x = (c1 * b2 - c2 * b1) / det
        y = (a1 * c2 - a2 * c1) / det
        return {"x": x, "y": y}

    if kind == "slope":
        x1, y1 = _num(params["x1"]), _num(params["y1"])
        x2, y2 = _num(params["x2"]), _num(params["y2"])
        if x2 == x1:
            return {"slope": "undefined (vertical)", "distance": abs(y2 - y1)}
        m = (y2 - y1) / (x2 - x1)
        dist = math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
        return {"slope": m, "distance": dist, "midpoint": ((x1 + x2) / 2, (y1 + y2) / 2)}

    raise ValueError("Unknown algebra kind")


def solve_percentage(params):
    value = _num(params["value"])
    percent = _num(params["percent"])
    mode = params.get("mode", "of")

    if mode == "of":
        result = value * (percent / 100)
    elif mode == "increase":
        result = value * (1 + percent / 100)
    elif mode == "decrease":
        result = value * (1 - percent / 100)
    elif mode == "change":
        base = _num(params.get("base", value))
        result = ((value - base) / base) * 100 if base else 0
        return {"percent_change": result}
    else:
        raise ValueError("Unknown percentage mode")
    return {"result": result}


def solve_finance(params):
    mode = params.get("mode", "simple_interest")
    p = _num(params["principal"])
    r = _num(params["rate"]) / 100
    t = _num(params["time"])

    if mode == "simple_interest":
        interest = p * r * t
        return {"interest": interest, "total": p + interest}
    if mode == "compound":
        n = int(params.get("n", 1))
        amount = p * (1 + r / n) ** (n * t)
        return {"amount": amount, "interest": amount - p}
    raise ValueError("Unknown finance mode")


SOLVERS = {
    "bmi": solve_bmi,
    "date": solve_date,
    "time": solve_time,
    "geometry": solve_geometry,
    "algebra": solve_algebra,
    "percentage": solve_percentage,
    "finance": solve_finance,
}


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/favicon.ico")
def favicon():
    return app.send_static_file("favicon.svg")


@app.route("/api/calculate", methods=["POST"])
def calculate():
    data = request.get_json(silent=True) or {}
    expression = data.get("expression", "").strip()
    if not expression:
        return jsonify({"error": "No expression provided"}), 400
    try:
        result = safe_eval(expression)
        return jsonify({"expression": expression, "result": result})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/convert", methods=["POST"])
def convert():
    data = request.get_json(silent=True) or {}
    try:
        value = _num(data.get("value"))
        fn = UNIT_CONVERSIONS.get((data.get("from", ""), data.get("to", "")))
        if not fn:
            return jsonify({"error": "Unsupported conversion"}), 400
        return jsonify({"result": fn(value)})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/solve", methods=["POST"])
def solve():
    data = request.get_json(silent=True) or {}
    calc_type = data.get("type", "")
    params = data.get("params", {})

    solver = SOLVERS.get(calc_type)
    if not solver:
        return jsonify({"error": f"Unknown calculator type: {calc_type}"}), 400

    try:
        result = solver(params)
        return jsonify({"type": calc_type, "result": result})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except (KeyError, ValueError) as exc:
        return jsonify({"error": str(exc) or "Invalid input"}), 400


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=not IS_PRODUCTION, host="0.0.0.0", port=port)
