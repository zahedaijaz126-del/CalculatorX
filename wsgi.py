"""WSGI entry point for production (Gunicorn, Render, Railway, etc.)."""
from app import app

if __name__ == "__main__":
    app.run()
