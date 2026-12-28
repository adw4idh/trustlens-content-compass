
import hashlib
import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from itsdangerous import (
    BadSignature,
    SignatureExpired,
    URLSafeTimedSerializer,
)
from pydantic import BaseModel, EmailStr, Field
from pwdlib import PasswordHash


# ---------------------------------------------------------
# CONFIGURATION
# ---------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DATABASE_PATH = BASE_DIR / "trustlens_users.db"
SECRET_KEY = os.getenv("AUTH_SECRET_KEY")

if not SECRET_KEY or len(SECRET_KEY) < 32:
    raise RuntimeError(
        "AUTH_SECRET_KEY is missing or too short. "
        "Add a strong secret key to backend/.env before "
        "starting TrustLens."
    )

TOKEN_MAX_AGE_SECONDS = 60 * 60 * 8
RESET_TOKEN_MAX_AGE_SECONDS = 15 * 60

password_hash = PasswordHash.recommended()

# Normal login/session tokens.
serializer = URLSafeTimedSerializer(
    SECRET_KEY,
    salt="trustlens-auth-v1",
)

# Password-reset tokens use a separate signing key namespace.
reset_serializer = URLSafeTimedSerializer(
    SECRET_KEY,
    salt="trustlens-password-reset-v1",
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer(auto_error=False)


# ---------------------------------------------------------
# DATABASE
# ---------------------------------------------------------

def get_connection():
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                is_active INTEGER NOT NULL DEFAULT 1,
                token_version INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                reset_token_hash TEXT,
                reset_expires_at TEXT
            )
            """
        )


initialize_database()


def user_dict(row):
    if row is None:
        return None

    return {
        "id": row["id"],
        "email": row["email"],
        "role": row["role"],
        "is_active": bool(row["is_active"]),
        "created_at": row["created_at"],
    }


def get_user_by_email(email):
    with get_connection() as connection:
        return connection.execute(
            "SELECT * FROM users WHERE email = ?",
            (email.lower().strip(),),
        ).fetchone()


def get_user_by_id(user_id):
    with get_connection() as connection:
        return connection.execute(
            "SELECT * FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()


# ---------------------------------------------------------
# OPTIONAL INITIAL ADMINISTRATOR
# Configure AUTH_ADMIN_EMAIL and AUTH_ADMIN_PASSWORD in
# backend/.env before the first startup to create an admin.
# ---------------------------------------------------------

def bootstrap_admin():
    email = os.getenv("AUTH_ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("AUTH_ADMIN_PASSWORD", "")

    if not email or not password:
        return

    if len(password) < 12:
        raise RuntimeError(
            "AUTH_ADMIN_PASSWORD must contain at least "
            "12 characters."
        )

    if get_user_by_email(email):
        return

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO users
                (email, password_hash, role, is_active, created_at)
            VALUES (?, ?, 'admin', 1, ?)
            """,
            (
                email,
                password_hash.hash(password),
                datetime.now(timezone.utc).isoformat(),
            ),
        )


bootstrap_admin()


# ---------------------------------------------------------
# REQUEST MODELS
# ---------------------------------------------------------

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


class ResetRequest(BaseModel):
    email: EmailStr


class ResetConfirmRequest(BaseModel):
    token: str = Field(min_length=1, max_length=2048)
    new_password: str = Field(min_length=12, max_length=128)


class AdminPasswordResetRequest(BaseModel):
    new_password: str = Field(min_length=12, max_length=128)


# ---------------------------------------------------------
# AUTHENTICATION HELPERS
# ---------------------------------------------------------

def issue_token(user):
    return serializer.dumps(
        {
            "user_id": user["id"],
            "token_version": user["token_version"],
        }
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(
        bearer_scheme
    ),
):
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please log in to continue.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = serializer.loads(
            credentials.credentials,
            max_age=TOKEN_MAX_AGE_SECONDS,
        )
    except (BadSignature, SignatureExpired):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=(
                "Your session is invalid or has expired. "
                "Please log in again."
            ),
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_user_by_id(payload.get("user_id"))

    if (
        user is None
        or not user["is_active"]
        or user["token_version"] != payload.get("token_version")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=(
                "Your account is inactive or your session "
                "has been revoked."
            ),
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def require_admin(user=Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access is required.",
        )

    return user


# ---------------------------------------------------------
# REGISTER
# ---------------------------------------------------------

@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
)
def register(request: RegisterRequest):
    email = str(request.email).lower().strip()

    if get_user_by_email(email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    try:
        with get_connection() as connection:
            cursor = connection.execute(
                """
                INSERT INTO users
                    (email, password_hash, role, is_active, created_at)
                VALUES (?, ?, 'user', 1, ?)
                """,
                (
                    email,
                    password_hash.hash(request.password),
                    datetime.now(timezone.utc).isoformat(),
                ),
            )

            user_id = cursor.lastrowid

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    return {
        "message": "Registration successful. You can now log in.",
        "user_id": user_id,
    }


# ---------------------------------------------------------
# LOGIN
# ---------------------------------------------------------

@router.post("/login")
def login(request: LoginRequest):
    email = str(request.email).lower().strip()
    user = get_user_by_email(email)

    # Use the same response for unknown emails and wrong passwords.
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not password_hash.verify(
        request.password,
        user["password_hash"],
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    return {
        "access_token": issue_token(user),
        "token_type": "bearer",
        "expires_in": TOKEN_MAX_AGE_SECONDS,
        "user": user_dict(user),
    }


# ---------------------------------------------------------
# CURRENT USER / LOGOUT
# ---------------------------------------------------------

@router.get("/me")
def get_me(user=Depends(get_current_user)):
    return {"user": user_dict(user)}


@router.post("/logout")
def logout(user=Depends(get_current_user)):
    # The client must discard its access token.
    # This endpoint does not individually revoke a token.
    return {"message": "Logged out. Discard your access token."}


# ---------------------------------------------------------
# CHANGE PASSWORD
# ---------------------------------------------------------

@router.post("/change-password")
def change_password(
    request: ChangePasswordRequest,
    user=Depends(get_current_user),
):
    if not password_hash.verify(
        request.current_password,
        user["password_hash"],
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if request.current_password == request.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a different new password.",
        )

    with get_connection() as connection:
        connection.execute(
            """
            UPDATE users
            SET password_hash = ?,
                token_version = token_version + 1
            WHERE id = ?
            """,
            (
                password_hash.hash(request.new_password),
                user["id"],
            ),
        )

    return {
        "message": (
            "Password changed. Please log in again on your devices."
        )
    }


# ---------------------------------------------------------
# PASSWORD RESET REQUEST
# ---------------------------------------------------------

@router.post("/password-reset/request")
def request_password_reset(request: ResetRequest):
    email = str(request.email).lower().strip()
    user = get_user_by_email(email)

    # Always return the same public message to avoid revealing
    # whether an account exists.
    if user is not None and user["is_active"]:
        raw_token = reset_serializer.dumps(
            {
                "user_id": user["id"],
                "nonce": secrets.token_urlsafe(32),
            }
        )

        token_hash = hashlib.sha256(
            raw_token.encode("utf-8")
        ).hexdigest()

        expires = (
            datetime.now(timezone.utc)
            + timedelta(seconds=RESET_TOKEN_MAX_AGE_SECONDS)
        ).isoformat()

        with get_connection() as connection:
            connection.execute(
                """
                UPDATE users
                SET reset_token_hash = ?,
                    reset_expires_at = ?
                WHERE id = ?
                """,
                (token_hash, expires, user["id"]),
            )

        # Local development only. Do not enable in production.
        if os.getenv("AUTH_SHOW_RESET_TOKENS", "").lower() == "true":
            return {
                "message": "Development reset token created.",
                "development_only_token": raw_token,
            }

        # Email delivery must be configured before real users
        # can receive reset instructions.
        print(
            "Password reset requested, but email delivery "
            "is not configured."
        )

    return {
        "message": (
            "If an eligible account exists, password-reset "
            "instructions will be sent."
        )
    }


# ---------------------------------------------------------
# CONFIRM PASSWORD RESET
# ---------------------------------------------------------

@router.post("/password-reset/confirm")
def confirm_password_reset(request: ResetConfirmRequest):
    # Verify the reset token using the reset-specific serializer.
    try:
        payload = reset_serializer.loads(
            request.token,
            max_age=RESET_TOKEN_MAX_AGE_SECONDS,
        )
    except (BadSignature, SignatureExpired):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The reset token is invalid or has expired.",
        )

    token_hash = hashlib.sha256(
        request.token.encode("utf-8")
    ).hexdigest()

    now = datetime.now(timezone.utc)

    with get_connection() as connection:
        user = connection.execute(
            """
            SELECT * FROM users
            WHERE reset_token_hash = ?
            """,
            (token_hash,),
        ).fetchone()

        if user is None or not user["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "The reset token is invalid or has already "
                    "been used."
                ),
            )

        # Ensure the signed token belongs to the matching database user.
        if payload.get("user_id") != user["id"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The reset token is invalid.",
            )

        expiry = datetime.fromisoformat(user["reset_expires_at"])

        if expiry < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The reset token has expired.",
            )

        connection.execute(
            """
            UPDATE users
            SET password_hash = ?,
                reset_token_hash = NULL,
                reset_expires_at = NULL,
                token_version = token_version + 1
            WHERE id = ?
            """,
            (
                password_hash.hash(request.new_password),
                user["id"],
            ),
        )

    return {
        "message": (
            "Password reset successful. Please log in again."
        )
    }


# ---------------------------------------------------------
# ADMIN: LIST USERS
# ---------------------------------------------------------

@router.get("/admin/users")
def list_users(admin=Depends(require_admin)):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, email, role, is_active, created_at
            FROM users
            ORDER BY id
            """
        ).fetchall()

    return {"users": [user_dict(row) for row in rows]}


# ---------------------------------------------------------
# ADMIN: ACTIVATE / DEACTIVATE USER
# ---------------------------------------------------------

@router.patch("/admin/users/{user_id}/activation")
def set_user_activation(
    user_id: int,
    is_active: bool,
    admin=Depends(require_admin),
):
    if user_id == admin["id"] and not is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "You cannot deactivate your own administrator account."
            ),
        )

    with get_connection() as connection:
        target = connection.execute(
            "SELECT id FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

        if target is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )

        connection.execute(
            """
            UPDATE users
            SET is_active = ?,
                token_version = token_version + 1
            WHERE id = ?
            """,
            (int(is_active), user_id),
        )

    return {
        "message": (
            "Account activated."
            if is_active
            else "Account deactivated."
        ),
        "user_id": user_id,
        "is_active": is_active,
    }


# ---------------------------------------------------------
# ADMIN: RESET A USER'S PASSWORD
# ---------------------------------------------------------

@router.post("/admin/users/{user_id}/reset-password")
def admin_reset_password(
    user_id: int,
    request: AdminPasswordResetRequest,
    admin=Depends(require_admin),
):
    with get_connection() as connection:
        target = connection.execute(
            "SELECT id FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

        if target is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found.",
            )

        connection.execute(
            """
            UPDATE users
            SET password_hash = ?,
                token_version = token_version + 1,
                reset_token_hash = NULL,
                reset_expires_at = NULL
            WHERE id = ?
            """,
            (
                password_hash.hash(request.new_password),
                user_id,
            ),
        )

    return {
        "message": (
            "Password reset by administrator. "
            "The user must log in again."
        ),
        "user_id": user_id,
    }
