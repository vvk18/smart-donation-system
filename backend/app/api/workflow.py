from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from app.api.ngo import run_auto_matching

router = APIRouter(prefix="/api/workflow", tags=["Donation Workflow"])

PIPELINE_STAGES = [
    "Matched",
    "Packaging Notified",
    "Pickup Scheduled",
    "Collected",
    "Delivered",
    "Acknowledged",
]

PACKAGING_CHECKLISTS = {
    "books": [
        "Check that all pages are intact and readable (no water damage).",
        "Stack books flat by size so spines do not bend.",
        "Wrap bundles in newspaper or kraft paper to prevent moisture.",
        "Pack in a sturdy cardboard box and label 'BOOKS - KEEP DRY'.",
    ],
    "clothes": [
        "Wash and completely dry all garments before packing.",
        "Fold neatly and separate by age group (Kids / Adults) and season.",
        "Place inside clean, sealed waterproof plastic or cloth bags.",
        "Label the bag with size range and gender (e.g., 'Winter - Kids').",
    ],
    "food": [
        "Verify expiry dates—items must have at least 7 days of shelf life.",
        "Ensure all packages/cans are factory-sealed and undamaged.",
        "Separate dry grains/pulses from liquids or fragile jars.",
        "Pack in a clean, pest-free carton and mark 'FOOD - HANDLE WITH CARE'.",
    ],
    "medicine": [
        "Strictly verify expiry dates (minimum 3 months remaining).",
        "Keep medicines in original blister packs/boxes with labels visible.",
        "Do NOT mix loose pills or opened syrups.",
        "Store in a cool, dry zip-lock pouch and label 'MEDICAL SUPPLIES'.",
    ],
    "electronics": [
        "Wipe personal data / factory-reset any phones, tablets, or laptops.",
        "Bundle chargers, cables, and accessories with the matching device.",
        "Wrap devices in bubble wrap or thick cloth to prevent shock.",
        "Place in a cushioned box and mark 'FRAGILE - ELECTRONICS'.",
    ],
    "default": [
        "Clean and sanitize the items before packing.",
        "Ensure items are in usable, safe condition with no sharp broken parts.",
        "Pack securely in a sturdy box or sealed bag.",
        "Write the Donation ID clearly on the outside of the package.",
    ],
}


def ensure_workflow_schema(db: Session):
    statements = [
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Matched'",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_date VARCHAR(30)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_slot VARCHAR(50)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS pickup_address TEXT",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS donor_phone VARCHAR(30)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS donor_email VARCHAR(120)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS donor_name VARCHAR(120)",
        "ALTER TABLE donation_items ADD COLUMN IF NOT EXISTS donor_id INTEGER",
        """
        CREATE TABLE IF NOT EXISTS notification_logs (
            id SERIAL PRIMARY KEY,
            donation_id INTEGER,
            channel VARCHAR(30) DEFAULT 'App',
            target_role VARCHAR(20) DEFAULT 'all',
            recipient VARCHAR(150),
            message TEXT NOT NULL,
            is_read BOOLEAN DEFAULT FALSE,
            delivery_status VARCHAR(30) DEFAULT 'Delivered',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS target_role VARCHAR(20) DEFAULT 'all'",
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE",
        "ALTER TABLE notification_logs ALTER COLUMN donation_id DROP NOT NULL",
        # Purane duplicate SMS/WhatsApp demo logs delete karein aur bache hue Email/SMS/WA ko single App notification banayein
        "DELETE FROM notification_logs WHERE channel IN ('SMS', 'WhatsApp') AND (delivery_status ILIKE 'Logged%' OR delivery_status ILIKE 'Fallback%')",
        "UPDATE notification_logs SET channel = 'App', delivery_status = 'Delivered' WHERE channel IN ('Email', 'SMS', 'WhatsApp')",
    ]
    for stmt in statements:
        try:
            db.execute(text(stmt))
            db.commit()
        except Exception:
            db.rollback()


def send_app_notification(
    db: Session,
    donation_id: int,
    message: str,
    recipient: Optional[str] = None,
    target_role: str = "all",
):
    """Har action/stage update ka sirf 1 single App notification log karta hai (no Email/SMS/WhatsApp)."""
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
            "rec": recipient or f"DON-{donation_id}",
            "msg": message,
        },
    )
    db.commit()


# Backward-compatible alias agar koi dusri file is naam se import karti ho
def send_multichannel_notification(
    db: Session,
    donation_id: int,
    message: str,
    email: Optional[str] = None,
    phone: Optional[str] = None,
):
    send_app_notification(
        db=db,
        donation_id=donation_id,
        message=message,
        recipient=email or f"DON-{donation_id}",
        target_role="all",
    )


class SchedulePickupRequest(BaseModel):
    donation_id: int
    pickup_date: str
    pickup_slot: str
    pickup_address: str
    donor_phone: Optional[str] = None
    donor_email: Optional[str] = None


class UpdateStageRequest(BaseModel):
    donation_id: int
    stage: str


class CartItemPayload(BaseModel):
    category: str
    quantity: int = 1
    description: Optional[str] = "Added manually"


class DonateCartRequest(BaseModel):
    donor_id: Optional[int] = None
    donor_name: Optional[str] = None
    donor_email: Optional[str] = None
    items: List[CartItemPayload]


@router.get("/checklist/{category}")
def get_packaging_checklist(category: str):
    key = category.strip().lower()
    for k in PACKAGING_CHECKLISTS:
        if k in key:
            return {"category": category, "steps": PACKAGING_CHECKLISTS[k]}
    return {"category": category, "steps": PACKAGING_CHECKLISTS["default"]}


@router.post("/schedule-pickup")
def schedule_pickup(req: SchedulePickupRequest, db: Session = Depends(get_db)):
    ensure_workflow_schema(db)
    try:
        db.execute(
            text(
                """
                UPDATE donation_items
                SET status = 'Pickup Scheduled',
                    pickup_date = :pdate,
                    pickup_slot = :pslot,
                    pickup_address = :paddr,
                    donor_phone = COALESCE(:phone, donor_phone),
                    donor_email = COALESCE(:email, donor_email)
                WHERE id = :did
                """
            ),
            {
                "pdate": req.pickup_date,
                "pslot": req.pickup_slot,
                "paddr": req.pickup_address,
                "phone": req.donor_phone,
                "email": req.donor_email,
                "did": req.donation_id,
            },
        )
        db.commit()

        msg = (
            f"GiveMatch Update: Pickup scheduled for Donation #{req.donation_id} "
            f"on {req.pickup_date} ({req.pickup_slot}) at {req.pickup_address}."
        )
        send_app_notification(
            db,
            req.donation_id,
            msg,
            recipient=req.donor_email or f"DON-{req.donation_id}",
            target_role="all",
        )

        return {"status": "success", "stage": "Pickup Scheduled", "message": msg}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/update-stage")
def update_donation_stage(req: UpdateStageRequest, db: Session = Depends(get_db)):
    ensure_workflow_schema(db)
    if req.stage not in PIPELINE_STAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid stage. Must be one of: {PIPELINE_STAGES}",
        )

    try:
        don = db.execute(
            text("SELECT id, donor_email, donor_phone FROM donation_items WHERE id = :did"),
            {"did": req.donation_id},
        ).mappings().first()
        if not don:
            raise HTTPException(status_code=404, detail="Donation not found.")

        db.execute(
            text("UPDATE donation_items SET status = :st WHERE id = :did"),
            {"st": req.stage, "did": req.donation_id},
        )
        db.commit()

        msg = f"GiveMatch Status Update: Donation #{req.donation_id} is now '{req.stage}'."
        send_app_notification(
            db,
            req.donation_id,
            msg,
            recipient=don.get("donor_email") or f"DON-{req.donation_id}",
            target_role="all",
        )

        return {"status": "success", "donation_id": req.donation_id, "stage": req.stage}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/details/{donation_id}")
def get_workflow_details(
    donation_id: int,
    role: Optional[str] = None,
    db: Session = Depends(get_db),
):
    ensure_workflow_schema(db)
    don = db.execute(
        text("SELECT * FROM donation_items WHERE id = :did"),
        {"did": donation_id},
    ).mappings().first()
    if not don:
        raise HTTPException(status_code=404, detail="Donation not found.")

    if role and role.lower() in {"donor", "ngo", "admin"}:
        r = role.lower()
        allowed = ("ngo", "ngo_admin", "all") if r == "ngo" else (
            ("admin", "ngo_admin", "all") if r == "admin" else ("donor", "all")
        )
        placeholders = ", ".join([f":r{i}" for i in range(len(allowed))])
        params = {"did": donation_id, **{f"r{i}": val for i, val in enumerate(allowed)}}
        logs = db.execute(
            text(
                f"""
                SELECT * FROM notification_logs
                WHERE donation_id = :did
                  AND LOWER(COALESCE(target_role, 'all')) IN ({placeholders})
                ORDER BY id DESC LIMIT 15
                """
            ),
            params,
        ).mappings().all()
    else:
        logs = db.execute(
            text(
                """
                SELECT * FROM notification_logs
                WHERE donation_id = :did
                  AND LOWER(COALESCE(target_role, 'all')) IN ('all', 'donor')
                ORDER BY id DESC LIMIT 15
                """
            ),
            {"did": donation_id},
        ).mappings().all()

    return {
        "donation": dict(don),
        "stages": PIPELINE_STAGES,
        "notifications": [dict(l) for l in logs],
    }


@router.get("/donor-donations")
def get_donor_donations(db: Session = Depends(get_db)):
    ensure_workflow_schema(db)
    try:
        donations = db.execute(
            text("SELECT * FROM donation_items ORDER BY id DESC LIMIT 50")
        ).mappings().all()
        matches = db.execute(
            text("SELECT * FROM match_notifications ORDER BY id DESC")
        ).mappings().all()
        ngos = db.execute(text("SELECT id, name FROM ngos")).mappings().all()

        ngo_map = {n["id"]: n["name"] for n in ngos}
        match_by_don = {}
        for m in matches:
            did = m.get("donation_id") or m.get("donation_item_id")
            if did and did not in match_by_don:
                match_by_don[did] = {
                    "ngo_name": ngo_map.get(m.get("ngo_id"), f"NGO #{m.get('ngo_id')}"),
                    "match_score": m.get("match_score", 0),
                }

        items = []
        for d in donations:
            d_dict = dict(d)
            m_info = match_by_don.get(d_dict["id"], {})
            d_dict["matched_ngo"] = m_info.get("ngo_name", "Pending Match")
            d_dict["match_score"] = m_info.get("match_score", 0)
            d_dict["status"] = d_dict.get("status") or "Matched"
            items.append(d_dict)

        return {"donations": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/donate-cart")
def donate_cart(req: DonateCartRequest, db: Session = Depends(get_db)):
    ensure_workflow_schema(db)
    try:
        saved_ids = []
        for item in req.items:
            res = db.execute(
                text(
                    """
                    INSERT INTO donation_items (category, quantity, description, status, donor_id, donor_name, donor_email)
                    VALUES (:cat, :qty, :desc, 'Matched', :did, :dname, :email)
                    RETURNING id
                    """
                ),
                {
                    "cat": item.category,
                    "qty": item.quantity,
                    "desc": item.description,
                    "did": req.donor_id,
                    "dname": req.donor_name,
                    "email": req.donor_email,
                },
            ).mappings().first()
            if res:
                saved_ids.append(res["id"])
        db.commit()

        # Turant NGOs ke saath auto-match chala dein
        run_auto_matching(db)

        return {"status": "success", "saved_ids": saved_ids}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to save cart: {str(e)}")