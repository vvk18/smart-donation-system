import random
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/v2", tags=["Enhanced Features"])


class VerifyNgoRequest(BaseModel):
    ngo_id: int
    status: str  # "Verified" | "Pending"


class DemandStatusRequest(BaseModel):
    demand_id: int
    status: str  # "Active" | "Paused" | "Closed"


class SchedulePickupOtpRequest(BaseModel):
    donation_id: int
    pickup_date: str
    pickup_slot: str
    actor_role: str = "donor"


class VerifyHandoverOtpRequest(BaseModel):
    donation_id: int
    otp: str
    next_status: str = "Collected"


class CartItemInput(BaseModel):
    category: str
    quantity: int = 1
    description: str = ""


class BatchCartMatchRequest(BaseModel):
    items: List[CartItemInput]
    donor_name: Optional[str] = "Donor"


class MarkReadRequest(BaseModel):
    notification_id: Optional[int] = None
    mark_all: bool = False
    role_filter: Optional[str] = None


def ensure_feature_columns_and_tables(db: Session):
    statements = [
        "ALTER TABLE ngos ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) DEFAULT 'Pending'",
        "ALTER TABLE ngo_demands ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'Active'",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_date VARCHAR(40)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_slot VARCHAR(60)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_otp VARCHAR(6)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Matched'",
        """
        CREATE TABLE IF NOT EXISTS notification_logs (
            id SERIAL PRIMARY KEY,
            donation_id INTEGER,
            channel VARCHAR(20) DEFAULT 'App',
            target_role VARCHAR(20) DEFAULT 'all',
            recipient VARCHAR(150),
            message TEXT,
            is_read BOOLEAN DEFAULT FALSE,
            delivery_status VARCHAR(40) DEFAULT 'Delivered',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE",
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS target_role VARCHAR(20) DEFAULT 'all'",
        "ALTER TABLE notification_logs ALTER COLUMN donation_id DROP NOT NULL",
        # Purane notifications ko role-wise separate karein
        "UPDATE notification_logs SET target_role = 'admin' WHERE (target_role IS NULL OR target_role = 'all') AND (recipient ILIKE 'Admin%' OR message ILIKE 'Match created%')",
        "UPDATE notification_logs SET target_role = 'ngo' WHERE (target_role IS NULL OR target_role = 'all') AND (recipient ILIKE 'NGO%' OR message ILIKE 'New match%')",
        "UPDATE notification_logs SET target_role = 'donor' WHERE (target_role IS NULL OR target_role = 'all') AND (recipient ILIKE 'Donor%' OR message ILIKE 'Your %matched with%')",
        "UPDATE notification_logs SET target_role = 'ngo_admin' WHERE target_role = 'ngo' AND message ILIKE '%status updated to%'",
    ]
    for stmt in statements:
        try:
            db.execute(text(stmt))
            db.commit()
        except Exception:
            db.rollback()


def push_single_app_notification(
    db: Session,
    message: str,
    recipient: str = "System",
    target_role: str = "all",
    donation_id: Optional[int] = None,
):
    """Har event ka sirf ek App notification insert karta hai."""
    db.execute(
        text(
            """
            INSERT INTO notification_logs (donation_id, channel, target_role, recipient, message, is_read, delivery_status)
            VALUES (:did, 'App', :role, :rec, :msg, FALSE, 'Delivered')
            """
        ),
        {
            "did": donation_id,
            "role": target_role,
            "rec": recipient,
            "msg": message,
        },
    )


def get_allowed_roles(role: Optional[str]):
    if not role or role.lower() == "all":
        return None
    r = role.lower()
    if r == "ngo":
        return ("ngo", "ngo_admin", "all")
    if r == "admin":
        return ("admin", "ngo_admin", "all")
    if r == "donor":
        return ("donor", "all")
    return (r, "all")


# 1A. Admin: Verify / Pending NGO (NGO + Admin dono ko notification milega)
@router.post("/admin/verify-ngo")
def verify_ngo(req: VerifyNgoRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    if req.status not in {"Verified", "Pending"}:
        raise HTTPException(status_code=400, detail="Status must be 'Verified' or 'Pending'")

    ngo = db.execute(
        text("SELECT id, name FROM ngos WHERE id = :nid"), {"nid": req.ngo_id}
    ).mappings().first()
    if not ngo:
        raise HTTPException(status_code=404, detail="NGO not found")

    db.execute(
        text("UPDATE ngos SET verification_status = :st WHERE id = :nid"),
        {"st": req.status, "nid": req.ngo_id},
    )
    push_single_app_notification(
        db,
        message=f"Admin updated NGO '{ngo['name']}' verification status to {req.status}.",
        recipient=f"NGO: {ngo['name']}",
        target_role="ngo_admin",
    )
    db.commit()
    return {"status": "success", "ngo_id": req.ngo_id, "verification_status": req.status}


# 1B. NGO: Close / Pause / Reopen Demand (NGO + Admin dono ko notification milega)
@router.post("/ngo/demand-status")
def update_demand_status(req: DemandStatusRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    if req.status not in {"Active", "Paused", "Closed"}:
        raise HTTPException(status_code=400, detail="Invalid demand status")

    dem = db.execute(
        text("SELECT id, ngo_id, category FROM ngo_demands WHERE id = :did"),
        {"did": req.demand_id},
    ).mappings().first()
    if not dem:
        raise HTTPException(status_code=404, detail="Demand not found")

    db.execute(
        text("UPDATE ngo_demands SET status = :st WHERE id = :did"),
        {"st": req.status, "did": req.demand_id},
    )
    push_single_app_notification(
        db,
        message=f"NGO need #{dem['id']} ({dem['category']}) marked as {req.status}.",
        recipient=f"NGO #{dem['ngo_id']}",
        target_role="ngo_admin",
    )
    db.commit()
    return {"status": "success", "demand_id": req.demand_id, "demand_status": req.status}


# 2. Read / Unread & Role-Filtered Notifications
@router.get("/notifications")
def list_notifications(role: Optional[str] = None, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    allowed = get_allowed_roles(role)
    if allowed:
        placeholders = ", ".join([f":r{i}" for i in range(len(allowed))])
        params = {f"r{i}": val for i, val in enumerate(allowed)}
        rows = db.execute(
            text(
                f"""
                SELECT * FROM notification_logs
                WHERE LOWER(COALESCE(target_role, 'all')) IN ({placeholders})
                ORDER BY id DESC LIMIT 100
                """
            ),
            params,
        ).mappings().all()
    else:
        rows = db.execute(
            text("SELECT * FROM notification_logs ORDER BY id DESC LIMIT 100")
        ).mappings().all()

    items = [dict(r) for r in rows]
    unread_count = sum(1 for item in items if not item.get("is_read"))
    return {"notifications": items, "unread_count": unread_count}


@router.post("/notifications/read")
def mark_notifications_read(req: MarkReadRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    if req.mark_all:
        allowed = get_allowed_roles(req.role_filter)
        if allowed:
            placeholders = ", ".join([f":r{i}" for i in range(len(allowed))])
            params = {f"r{i}": val for i, val in enumerate(allowed)}
            db.execute(
                text(
                    f"""
                    UPDATE notification_logs
                    SET is_read = TRUE
                    WHERE LOWER(COALESCE(target_role, 'all')) IN ({placeholders})
                    """
                ),
                params,
            )
        else:
            db.execute(text("UPDATE notification_logs SET is_read = TRUE"))
    elif req.notification_id is not None:
        db.execute(
            text("UPDATE notification_logs SET is_read = NOT COALESCE(is_read, FALSE) WHERE id = :nid"),
            {"nid": req.notification_id},
        )
    db.commit()
    return {"status": "success"}


# 3A. Generate 4-digit OTP on Pickup Schedule
@router.post("/pickup/schedule-otp")
def schedule_pickup_with_otp(req: SchedulePickupOtpRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    otp_code = f"{random.randint(1000, 9999)}"
    db.execute(
        text(
            """
            UPDATE donation_items
            SET pickup_date = :pdate,
                pickup_slot = :pslot,
                pickup_otp = :otp,
                otp_verified = FALSE,
                status = 'Pickup Scheduled'
            WHERE id = :did
            """
        ),
        {
            "pdate": req.pickup_date,
            "pslot": req.pickup_slot,
            "otp": otp_code,
            "did": req.donation_id,
        },
    )
    push_single_app_notification(
        db,
        donation_id=req.donation_id,
        target_role="all",
        recipient=f"DON-{req.donation_id}",
        message=f"Pickup scheduled for {req.pickup_date} ({req.pickup_slot}). Handover OTP generated.",
    )
    db.commit()
    return {
        "status": "success",
        "donation_id": req.donation_id,
        "pickup_otp": otp_code,
        "message": "Pickup scheduled with 4-digit handover OTP.",
    }


# 3B. Verify 4-digit OTP at Handover
@router.post("/pickup/verify-otp")
def verify_pickup_otp(req: VerifyHandoverOtpRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    don = db.execute(
        text("SELECT id, pickup_otp FROM donation_items WHERE id = :did"),
        {"did": req.donation_id},
    ).mappings().first()
    if not don:
        raise HTTPException(status_code=404, detail="Donation not found")

    if str(don.get("pickup_otp") or "").strip() != req.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid 4-digit handover OTP.")

    db.execute(
        text(
            """
            UPDATE donation_items
            SET otp_verified = TRUE,
                status = :st
            WHERE id = :did
            """
        ),
        {"st": req.next_status, "did": req.donation_id},
    )
    push_single_app_notification(
        db,
        donation_id=req.donation_id,
        target_role="all",
        recipient=f"DON-{req.donation_id}",
        message=f"Handover OTP verified. Donation DON-{req.donation_id} moved to '{req.next_status}'.",
    )
    db.commit()
    return {"status": "success", "donation_id": req.donation_id, "new_status": req.next_status}


# 4. Batch / Multi-Item Cart Matching
@router.post("/cart/batch-match")
def batch_match_cart(req: BatchCartMatchRequest, db: Session = Depends(get_db)):
    ensure_feature_columns_and_tables(db)
    demands = db.execute(
        text(
            """
            SELECT d.*, n.name AS ngo_name, COALESCE(n.verification_status, 'Pending') AS verification_status
            FROM ngo_demands d
            LEFT JOIN ngos n ON n.id = d.ngo_id
            WHERE COALESCE(d.status, 'Active') = 'Active'
            """
        )
    ).mappings().all()

    allocations = []
    for idx, item in enumerate(req.items):
        icat = item.category.strip().lower()
        idesc = item.description.strip().lower()
        best = None
        best_score = 0.0

        for dem in demands:
            dcat = (dem.get("category") or "").strip().lower()
            ddesc = (dem.get("description") or "").strip().lower()
            score = 0.0
            if icat and dcat and (icat in dcat or dcat in icat):
                score += 0.65
            elif icat and icat in ddesc:
                score += 0.45
            elif idesc and dcat and dcat in idesc:
                score += 0.40

            if (dem.get("urgency") or "").lower() == "high":
                score += 0.15
            if dem.get("verification_status") == "Verified":
                score += 0.10

            score = round(min(score, 0.99), 2)
            if score > best_score:
                best_score = score
                best = dem

        allocations.append(
            {
                "index": idx,
                "item_category": item.category,
                "quantity": item.quantity,
                "matched_ngo_id": best["ngo_id"] if best and best_score >= 0.4 else None,
                "matched_ngo_name": best["ngo_name"] if best and best_score >= 0.4 else "Unassigned (Queued)",
                "match_score": best_score if best_score >= 0.4 else 0.0,
            }
        )

    matched_ngos = sorted({a["matched_ngo_name"] for a in allocations if a["matched_ngo_id"]})
    push_single_app_notification(
        db,
        target_role="donor",
        recipient=f"Donor: {req.donor_name or 'Donor'}",
        message=f"Batch cart matched ({len(allocations)} items) across NGOs: {', '.join(matched_ngos) if matched_ngos else 'Queued'}.",
    )
    db.commit()

    return {
        "total_items": len(allocations),
        "allocations": allocations,
    }