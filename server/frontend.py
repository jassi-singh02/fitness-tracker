# Serves the built React app, so one service hosts the whole thing and the browser sees one address
from pathlib import Path
from fastapi.staticfiles import StaticFiles

# Created by `npm run build`. It doesn't exist during development, where Vite serves the frontend.
DIST = Path(__file__).parent.parent / "client" / "dist"

class Frontend(StaticFiles):
    def file_response(self, full_path, *args, **kwargs):
        response = super().file_response(full_path, *args, **kwargs)
        # Vite puts a hash in the name of everything in /assets, so those files never change.
        # The rest (index.html, sw.js) is checked every time, so a new version shows up right away.
        in_assets = Path(full_path).parent.name == "assets"
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if in_assets else "no-cache"
        return response
