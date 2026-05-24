# Deploy CalculatorX on Render (5 minutes)

## What you do once

### 1. GitHub repo
1. Open https://github.com/new
2. Repository name: `CalculatorX`
3. **Do not** add README (project already has files)
4. Click **Create repository**

### 2. Push code (PowerShell)
```powershell
cd c:\Projects\Calculator
& "C:\Program Files\Git\bin\git.exe" init
& "C:\Program Files\Git\bin\git.exe" add .
& "C:\Program Files\Git\bin\git.exe" commit -m "CalculatorX - deploy to Render"
& "C:\Program Files\Git\bin\git.exe" branch -M main
& "C:\Program Files\Git\bin\git.exe" remote add origin https://github.com/YOUR_GITHUB_USERNAME/CalculatorX.git
& "C:\Program Files\Git\bin\git.exe" push -u origin main
```
Replace `YOUR_GITHUB_USERNAME` with your GitHub username. Sign in when browser opens.

### 3. Render deploy
1. Open https://dashboard.render.com/register
2. Sign up with **GitHub**
3. Click **New +** → **Blueprint**
4. Connect repo **CalculatorX** (or use **Web Service** manually below)

**Blueprint:** Render reads `render.yaml` automatically — click **Apply**.

**Manual Web Service** (if Blueprint not used):
| Field | Value |
|-------|--------|
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120` |
| Env `FLASK_ENV` | `production` |
| Env `SECRET_KEY` | any long random string |

5. Wait for **Live** status (green).
6. Your URL: `https://calculatorx.onrender.com` (name may vary).

## Done
Share that HTTPS link — CalculatorX is live worldwide.
