import os
import sys
import traceback
from pathlib import Path

curr_dir = Path(__file__).resolve().parent
if str(curr_dir) not in sys.path:
    sys.path.insert(0, str(curr_dir))

try:
    from tremorlens.api import app
except Exception as e:
    from fastapi import FastAPI
    app = FastAPI()
    err_msg = str(e)
    err_tb = traceback.format_exc()

    @app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"])
    def error_fallback(full_path: str):
        return {
            "status": "initialization_error",
            "error": err_msg,
            "traceback": err_tb,
            "python_version": sys.version,
            "sys_path": sys.path,
        }

@app.get("/api/ping")
@app.get("/ping")
def ping():
    return {"ping": "pong", "python": sys.version}
