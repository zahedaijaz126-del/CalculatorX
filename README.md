# CalculatorX

Futuristic multi-mode web calculator — Standard, Scientific, Algebra, Geometry, Units, BMI, Date, Time, Percentage, and Finance.

![CalculatorX](static/favicon.svg)

## Features

- App-style **launch splash** on every open/reload
- **10 calculator modes** with Flask API backend
- **Mobile & desktop** responsive CSS (auto-switches)
- **PWA-ready** (install on phone home screen)
- Calculation **history** (saved in browser)

## Run locally

```bash
cd Calculator
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Mac/Linux
pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5000**

## Publish online (production)

### Option 1 — Render.com (free, recommended)

1. Push this folder to **GitHub**
2. Go to [render.com](https://render.com) → **New → Web Service**
3. Connect your repo
4. Settings:
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
   - **Environment:** add `FLASK_ENV` = `production`
   - **Environment:** add `SECRET_KEY` = (random long string)
5. Deploy — you get a URL like `https://calculatorx.onrender.com`

Or use the included `render.yaml` (Blueprint deploy).

### Option 2 — Railway

1. Push to GitHub
2. [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Railway detects Python; set start command:
   `gunicorn wsgi:app --bind 0.0.0.0:$PORT`
4. Add env vars: `FLASK_ENV=production`, `SECRET_KEY=your-secret`

### Option 3 — PythonAnywhere

1. Upload files or clone from GitHub
2. Create virtualenv, `pip install -r requirements.txt`
3. WSGI file points to `wsgi.py` → variable `app`
4. Map static files: `/static/` → `static/` folder

### Option 4 — VPS (Ubuntu)

```bash
pip install -r requirements.txt
export FLASK_ENV=production
export SECRET_KEY="your-long-secret"
gunicorn wsgi:app --bind 0.0.0.0:8000 --workers 2
```

Use **Nginx** as reverse proxy + **HTTPS** (Let's Encrypt).

## Production checklist

- [ ] Set `FLASK_ENV=production`
- [ ] Set strong `SECRET_KEY` in hosting dashboard
- [ ] Do **not** run `python app.py` with `debug=True` in production — use **Gunicorn**
- [ ] Test on mobile after deploy
- [ ] Optional: custom domain in Render/Railway settings

## Project structure

```
Calculator/
├── app.py              # Flask routes & math engine
├── wsgi.py             # Production entry
├── Procfile            # Heroku/Railway
├── render.yaml         # Render blueprint
├── requirements.txt
├── templates/
│   └── index.html
└── static/
    ├── css/            # base, mobile, desktop, splash
    ├── js/             # splash.js, calculator.js
    ├── favicon.svg
    └── site.webmanifest
```

## License

MIT — free to use and publish.
