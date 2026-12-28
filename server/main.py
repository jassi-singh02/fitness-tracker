from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from db import create_db_and_tables
from auth import get_current_user, router as auth_router
from frontend import DIST, Frontend
from routers import exercises, workouts, sets
import time
import logging

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield   # server runs here

app = FastAPI(lifespan=lifespan)
# we have put all our exercise routes in exercises.py that we import from
# the login is the only one that works without a token
app.include_router(auth_router)
for router in (exercises.router, workouts.router, sets.router):
    app.include_router(router, dependencies=[Depends(get_current_user)])

logger = logging.getLogger("uvicorn")

#  defining what the error and status codes look like
@app.middleware("http")
async def log_requests(request, call_next):
    start = time.time()
    try:
        response = await call_next(request)
    except Exception as exc:
        # turning it into a response here means it still passes through CORS below on the way out
        response = await catch_all(request, exc)
    duration_ms = (time.time() - start) * 1000
    logger.info(f"{request.method} {request.url.path} -> {response.status_code} ({duration_ms:.1f}ms)")
    return response

# The last middleware added is the outermost one, so CORS goes after log_requests.
# That way every response gets the CORS headers, even a 500.
app.add_middleware(
    CORSMiddleware,
    # only needed in development. Online, the frontend and the API share one address.
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# our global error handler, so anything without an HTTP exception will be caught by this
@app.exception_handler(Exception)
async def catch_all(request: Request, exc: Exception):
    # .exception will attach the full stack trace to the console too
    logger.exception(f"Unhandled error on {request.method} {request.url.path}")
    # Below is what the client sees
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal Server Error"},
    )

# our global error handler for any 422 Unprocessable Content Errors
# pretty unnecessary now - really depends on how the frontend is designed
@app.exception_handler(RequestValidationError)
async def validation_error_handler(request, exc):
    errors = []
    for e in exc.errors():
        field = ".".join(str(part) for part in e ["loc"][1:]) # drops the body
        message = e["msg"].removeprefix("Value error, ")
        errors.append({"field": field or "request", "message": message})
    return JSONResponse(status_code=422, content={"detail": "Invalid input", "errors": errors})

# Railway calls this to know when a new version is ready
@app.get("/health")
def health():
    return {"status": "ok"}

# Last, because it answers every path the routes above didn't
if DIST.is_dir():
    app.mount("/", Frontend(directory=DIST, html=True), name="frontend")
