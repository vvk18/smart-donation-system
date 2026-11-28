from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/ngo", tags=["NGO"])


class NGORegisterRequest(BaseModel):
    name: str
    registration_number: str
    latitude: float
    longitude: float


class NGODemandRequest(BaseModel):
    ngo_id: int
    category: str
    quantity: int
    urgency: str = "High"
    description: str
    expiry_date: Optional[str] = None


def ensure_ngo_tables(db: Session):
    statements = [
        """
        CREATE TABLE IF NOT EXISTS ngos (
            id SERIAL PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            registration_number VARCHAR(100) UNIQUE NOT NULL,
            latitude DOUBLE PRECISION NOT NULL,
            longitude DOUBLE PRECISION NOT NULL,
            verification_status VARCHAR(30) DEFAULT 'Pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE ngos ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) DEFAULT 'Pending'",
        """
        CREATE TABLE IF NOT EXISTS ngo_demands (
            id SERIAL PRIMARY KEY,
            ngo_id INTEGER NOT NULL,
            category VARCHAR(100) NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 1,
            urgency VARCHAR(50) DEFAULT 'High',
            description TEXT,
            expiry_date VARCHAR(50),
            status VARCHAR(30) DEFAULT 'Active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE ngo_demands ADD COLUMN IF NOT EXISTS expiry_date VARCHAR(50)",
        "ALTER TABLE ngo_demands ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'Active'",
        """
        CREATE TABLE IF NOT EXISTS match_notifications (
            id SERIAL PRIMARY KEY,
            ngo_id INTEGER NOT NULL,
            donation_id INTEGER,
            match_score DOUBLE PRECISION DEFAULT 0.85,
            message TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE match_notifications ADD COLUMN IF NOT EXISTS donation_id INTEGER",
        "ALTER TABLE match_notifications ADD COLUMN IF NOT EXISTS match_score DOUBLE PRECISION DEFAULT 0.85",
        "ALTER TABLE match_notifications ADD COLUMN IF NOT EXISTS message TEXT",
        """
        CREATE TABLE IF NOT EXISTS notification_logs (
            id SERIAL PRIMARY KEY,
            donation_id INTEGER,
            channel VARCHAR(20) DEFAULT 'App',
            target_role VARCHAR(20) DEFAULT 'all',
            recipient VARCHAR(150),
            message TEXT,
            is_read BOOLEAN DEFAULT FALSE,
            delivery_status VARCHAR(50) DEFAULT 'Delivered',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """,
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS target_role VARCHAR(20) DEFAULT 'all'",
        "ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE",
        "ALTER TABLE notification_logs ALTER COLUMN donation_id DROP NOT NULL",
    ]
    for stmt in statements:
        try:
            db.execute(text(stmt))
            db.commit()
        except Exception:
            db.rollback()


def run_auto_matching(db: Session):
    """Active NGO demands aur Donor donations ko match karke role-wise App notifications bhejta hai."""
    ensure_ngo_tables(db)
    try:
        demands = db.execute(
            text("SELECT * FROM ngo_demands WHERE COALESCE(status, 'Active') = 'Active'")
        ).mappings().all()
        donations = db.execute(text("SELECT * FROM donation_items")).mappings().all()
        existing = db.execute(text("SELECT * FROM match_notifications")).mappings().all()
        ngos = db.execute(text("SELECT id, name FROM ngos")).mappings().all()
        users = db.execute(text("SELECT id, name, email, role FROM users")).mappings().all()

        ngo_map = {n["id"]: n["name"] for n in ngos}
        user_map = {u["id"]: dict(u) for u in users}
        admins = [u for u in users if (u.get("role") or "").lower() == "admin"]

        existing_pairs = set()
        for e in existing:
            did = e.get("donation_id") or e.get("donation_item_id")
            if e.get("ngo_id") and did:
                existing_pairs.add((e["ngo_id"], did))

        stop_words = {"", "for", "and", "the", "of", "in", "a", "to", "with", "need", "needed"}

        for don in donations:
            don_cat = (don.get("category") or "").strip().lower()
            don_desc = (don.get("description") or "").strip().lower()
            don_qty = int(don.get("quantity") or 1)

            for dem in demands:
                pair = (dem["ngo_id"], don["id"])
                if pair in existing_pairs:
                    continue

                dem_cat = (dem.get("category") or "").strip().lower()
                dem_desc = (dem.get("description") or "").strip().lower()
                dem_qty = int(dem.get("quantity") or 1)

                score = 0.0
                if don_cat and dem_cat and (don_cat in dem_cat or dem_cat in don_cat):
                    score += 0.60
                else:
                    don_words = set(f"{don_cat} {don_desc}".split()) - stop_words
                    dem_words = set(f"{dem_cat} {dem_desc}".split()) - stop_words
                    common = don_words.intersection(dem_words)
                    if common:
                        score += min(0.55, 0.25 * len(common))

                if score == 0.0:
                    continue

                qty_ratio = min(don_qty, dem_qty) / max(dem_qty, 1)
                score += 0.20 * qty_ratio

                urgency = (dem.get("urgency") or "").lower()
                if urgency == "high":
                    score += 0.15
                elif urgency == "medium":
                    score += 0.08

                score = round(min(score, 0.99), 2)

                if score >= 0.45:
                    ngo_name = ngo_map.get(dem["ngo_id"], f"NGO #{dem['ngo_id']}")
                    pct = int(score * 100)
                    msg = (
                        f"Matched {don.get('category')} (Qty: {don_qty}) "
                        f"with NGO Need: {dem.get('category')} ({dem.get('urgency')} priority)"
                    )
                    db.execute(
                        text(
                            """
                            INSERT INTO match_notifications (ngo_id, donation_id, match_score, message)
                            VALUES (:nid, :did, :score, :msg)
                            """
                        ),
                        {"nid": dem["ngo_id"], "did": don["id"], "score": score, "msg": msg},
                    )

                    # 1. Donor ko sirf Donor ka notification (target_role = 'donor')
                    donor_id = don.get("donor_id") or don.get("user_id")
                    donor_user = user_map.get(donor_id) if donor_id else None
                    donor_label = (
                        f"Donor: {donor_user['name']}"
                        if donor_user
                        else (f"Donor: {don['donor_name']}" if don.get("donor_name") else "Donor")
                    )
                    db.execute(
                        text(
                            """
                            INSERT INTO notification_logs (donation_id, channel, target_role, recipient, message, is_read, delivery_status)
                            VALUES (:did, 'App', 'donor', :rec, :msg, FALSE, 'Delivered')
                            """
                        ),
                        {
                            "did": don["id"],
                            "rec": donor_label,
                            "msg": f"Your {don.get('category')} (Qty: {don_qty}) matched with {ngo_name} ({pct}% match).",
                        },
                    )

                    # 2. NGO ko sirf NGO ka notification (target_role = 'ngo')
                    db.execute(
                        text(
                            """
                            INSERT INTO notification_logs (donation_id, channel, target_role, recipient, message, is_read, delivery_status)
                            VALUES (:did, 'App', 'ngo', :rec, :msg, FALSE, 'Delivered')
                            """
                        ),
                        {
                            "did": don["id"],
                            "rec": f"NGO: {ngo_name}",
                            "msg": f"New match ({pct}%): {don.get('category')} (Qty: {don_qty}) matched for your {dem.get('category')} need.",
                        },
                    )

                    # 3. Admin ko sirf Admin ka notification (target_role = 'admin')
                    admin_label = f"Admin: {admins[0]['name']}" if admins else "Admin"
                    db.execute(
                        text(
                            """
                            INSERT INTO notification_logs (donation_id, channel, target_role, recipient, message, is_read, delivery_status)
                            VALUES (:did, 'App', 'admin', :rec, :msg, FALSE, 'Delivered')
                            """
                        ),
                        {
                            "did": don["id"],
                            "rec": admin_label,
                            "msg": f"Match created ({pct}%): DON-{don['id']} ({don.get('category')}) matched with {ngo_name}.",
                        },
                    )

                    existing_pairs.add(pair)

        db.commit()
    except Exception as e:
        db.rollback()
        print("Auto-matching error:", e)


@router.post("/register")
def register_ngo(req: NGORegisterRequest, db: Session = Depends(get_db)):
    try:
        ensure_ngo_tables(db)
        result = db.execute(
            text(
                """
                INSERT INTO ngos (name, registration_number, latitude, longitude)
                VALUES (:name, :reg_num, :lat, :lng)
                RETURNING id, name, registration_number, latitude, longitude,
                          COALESCE(verification_status, 'Pending') AS verification_status
                """
            ),
            {
                "name": req.name,
                "reg_num": req.registration_number,
                "lat": req.latitude,
                "lng": req.longitude,
            },
        ).mappings().first()
        db.commit()
        return {"status": "success", "id": result["id"], "ngo": dict(result)}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"NGO registration failed: {str(e)}")


@router.post("/demands")
@router.post("/demand")
def post_ngo_demand(req: NGODemandRequest, db: Session = Depends(get_db)):
    try:
        ensure_ngo_tables(db)
        result = db.execute(
            text(
                """
                INSERT INTO ngo_demands (ngo_id, category, quantity, urgency, description, expiry_date, status)
                VALUES (:ngo_id, :category, :quantity, :urgency, :description, :expiry_date, 'Active')
                RETURNING id, ngo_id, category, quantity, urgency, description, expiry_date, status
                """
            ),
            {
                "ngo_id": req.ngo_id,
                "category": req.category,
                "quantity": req.quantity,
                "urgency": req.urgency,
                "description": req.description,
                "expiry_date": req.expiry_date,
            },
        ).mappings().first()
        db.commit()

        run_auto_matching(db)

        return {"status": "success", "demand": dict(result)}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to post demand: {str(e)}")


@router.get("/workspace/{ngo_id}")
def get_ngo_workspace(ngo_id: int, db: Session = Depends(get_db)):
    ensure_ngo_tables(db)
    run_auto_matching(db)

    ngo = db.execute(
        text("SELECT * FROM ngos WHERE id = :nid"), {"nid": ngo_id}
    ).mappings().first()

    try:
        demands = db.execute(
            text("SELECT * FROM ngo_demands WHERE ngo_id = :nid ORDER BY id DESC"),
            {"nid": ngo_id},
        ).mappings().all()
    except Exception:
        demands = []

    try:
        matches = db.execute(
            text("SELECT * FROM match_notifications WHERE ngo_id = :nid ORDER BY id DESC"),
            {"nid": ngo_id},
        ).mappings().all()
    except Exception:
        matches = []

    try:
        donations = db.execute(text("SELECT * FROM donation_items")).mappings().all()
        users = db.execute(text("SELECT id, name, email FROM users")).mappings().all()
    except Exception:
        donations, users = [], []

    donation_map = {d["id"]: dict(d) for d in donations}
    user_map = {u["id"]: dict(u) for u in users}

    enriched_matches = []
    for m in matches:
        m_dict = dict(m)
        don = donation_map.get(m_dict.get("donation_id") or m_dict.get("donation_item_id"))
        donor_info = None
        if don:
            m_dict["item_category"] = don.get("category")
            m_dict["item_quantity"] = don.get("quantity")
            m_dict["item_description"] = don.get("description")
            donor_id = don.get("donor_id") or don.get("user_id")
            if donor_id and donor_id in user_map:
                donor_info = user_map[donor_id]
        m_dict["donor_name"] = (
            donor_info["name"]
            if donor_info
            else (don.get("donor_name") if don and don.get("donor_name") else "Verified Donor")
        )
        m_dict["donor_email"] = donor_info["email"] if donor_info else ""
        enriched_matches.append(m_dict)

    return {
        "ngo": dict(ngo) if ngo else None,
        "demands": [dict(d) for d in demands],
        "matches": enriched_matches,
    }