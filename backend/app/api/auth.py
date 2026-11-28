import os
import json
import hmac
import base64
import hashlib
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from app.db_models import User

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

SECRET_KEY = os.getenv("SECRET_KEY", "smart-donation-super-secret-key")


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def create_token(payload: dict) -> str:
    data = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("utf-8")
    sig = hmac.new(SECRET_KEY.encode("utf-8"), data.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{data}.{sig}"


def verify_token(token: str) -> dict:
    try:
        data, sig = token.split(".")
        expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), data.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            raise ValueError("Invalid signature")
        return json.loads(base64.urlsafe_b64decode(data.encode("utf-8")).decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "donor"
    ngo_id: Optional[int] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class LinkNGORequest(BaseModel):
    user_id: int
    ngo_id: int


class CreateAdminRequest(BaseModel):
    name: str
    email: str
    password: str


@router.post("/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    role = req.role.lower()
    if role not in ("donor", "ngo", "admin"):
        raise HTTPException(status_code=400, detail="Invalid role.")

    # Public signup se Admin block (agar pehle se 1 Admin exist karta hai)
    if role == "admin":
        admin_count = db.query(User).filter(User.role == "admin").count()
        if admin_count >= 1:
            raise HTTPException(
                status_code=403,
                detail="Only an existing Admin can create a new Admin account.",
            )

    existing = db.query(User).filter(User.email == req.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered.")

    new_user = User(
        name=req.name,
        email=req.email,
        password_hash=hash_password(req.password),
        role=role,
        ngo_id=req.ngo_id if role == "ngo" else None,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Automatically create row in `ngos` table and link `ngo_id` when an NGO registers
    if role == "ngo" and not new_user.ngo_id:
        created_ngo = db.execute(
            text(
                "INSERT INTO ngos (name, registration_number, latitude, longitude) "
                "VALUES (:name, :reg, :lat, :lng) RETURNING id"
            ),
            {
                "name": new_user.name,
                "reg": f"NGO-{new_user.id:03d}",
                "lat": 24.7914,
                "lng": 85.0002,
            },
        ).mappings().first()
        if created_ngo:
            new_user.ngo_id = created_ngo["id"]
            db.commit()
            db.refresh(new_user)

    token = create_token({"user_id": new_user.id, "role": new_user.role, "email": new_user.email})
    return {
        "status": "success",
        "token": token,
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "email": new_user.email,
            "role": new_user.role,
            "ngo_id": new_user.ngo_id,
        },
    }


@router.post("/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user or user.password_hash != hash_password(req.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    # Auto-link existing NGO ya naya NGO row create karein agar ngo_id empty hai
    if user.role == "ngo" and not user.ngo_id:
        existing_ngo = db.execute(
            text("SELECT id FROM ngos ORDER BY id ASC LIMIT 1")
        ).mappings().first()
        if existing_ngo:
            user.ngo_id = existing_ngo["id"]
            db.commit()
            db.refresh(user)
        else:
            created_ngo = db.execute(
                text(
                    "INSERT INTO ngos (name, registration_number, latitude, longitude) "
                    "VALUES (:name, :reg, :lat, :lng) RETURNING id"
                ),
                {
                    "name": user.name,
                    "reg": f"NGO-{user.id:03d}",
                    "lat": 24.7914,
                    "lng": 85.0002,
                },
            ).mappings().first()
            if created_ngo:
                user.ngo_id = created_ngo["id"]
                db.commit()
                db.refresh(user)

    token = create_token({"user_id": user.id, "role": user.role, "email": user.email})
    return {
        "status": "success",
        "token": token,
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "ngo_id": user.ngo_id,
        },
    }


@router.post("/link-ngo")
def link_ngo_to_user(req: LinkNGORequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == req.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.ngo_id = req.ngo_id
    db.commit()
    return {"status": "success", "ngo_id": user.ngo_id}


@router.post("/create-admin")
def create_admin_by_admin(
    req: CreateAdminRequest,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Admin login required.")

    token = authorization.split(" ")[1]
    payload = verify_token(token)
    if payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied. Only Admins can create Admins.")

    existing = db.query(User).filter(User.email == req.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered.")

    new_admin = User(
        name=req.name,
        email=req.email,
        password_hash=hash_password(req.password),
        role="admin",
        ngo_id=None,
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)

    return {
        "status": "success",
        "message": f"Admin '{new_admin.name}' created successfully.",
        "admin": {
            "id": new_admin.id,
            "name": new_admin.name,
            "email": new_admin.email,
            "role": new_admin.role,
        },
    }