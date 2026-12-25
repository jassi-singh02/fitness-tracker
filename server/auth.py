# The login. The app has one user, so there's one password and no users table.
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import SQLModel
from config import settings

ALGORITHM = "HS256"
USER = "me"

router = APIRouter()

# Reads the "Authorization: Bearer ..." header. auto_error is off so a missing token gets our own 401.
bearer = HTTPBearer(auto_error=False)

class LoginRequest(SQLModel):
    password: str

class LoginResponse(SQLModel):
    token: str

def password_is_correct(password: str) -> bool:
    encoded = password.encode()
    # bcrypt can't take more than 72 bytes, and make_password.py doesn't allow it either
    if len(encoded) > 72:
        return False
    return bcrypt.checkpw(encoded, settings.app_password_hash.encode())

def create_token() -> str:
    expires = datetime.now(timezone.utc) + timedelta(days=settings.login_days)
    return jwt.encode({"sub": USER, "exp": expires}, settings.jwt_secret, algorithm=ALGORITHM)

# Every data route depends on this, see main.py
def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    not_logged_in = HTTPException(status_code=401, detail="Please log in", headers={"WWW-Authenticate": "Bearer"})
    if credentials is None:
        raise not_logged_in
    try:
        payload = jwt.decode(
            credentials.credentials, settings.jwt_secret, algorithms=[ALGORITHM], options={"require": ["exp", "sub"]}
        )
    except jwt.InvalidTokenError: # covers expired ones too
        raise not_logged_in
    return payload["sub"]

@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest):
    if not password_is_correct(request.password):
        raise HTTPException(status_code=401, detail="Wrong password")
    return LoginResponse(token=create_token())
