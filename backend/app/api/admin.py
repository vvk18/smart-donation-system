from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db
from app.api.auth import verify_token

router = APIRouter(prefix="/api/admin", tags=["Admin"])


class VerifyNgoRequest(BaseModel):
    ngo_id: int
    status: str  # "Verified" | "Pending"


class DemandStatusRequest(BaseModel):
    demand_id: int
    status: str  # "Active" | "Paused" | "Closed"


class MarkReadRequest(BaseModel):
    notification_id: Optional[int] = None
    mark_all: bool = False
    role_filter: Optional[str] = None


def require_admin(authorization: Optional[str]):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Admin login required.")
    token = authorization.split(" ")[1]
    payload = verify_token(token)
    if payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied. Admin only.")
    return payload


def ensure_admin_columns(db: Session):
    statements = [
        "ALTER TABLE ngos ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) DEFAULT 'Pending'",
        "ALTER TABLE ngo_demands ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'Active'",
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
    ]
    for stmt in statements:
        try:
            db.execute(text(stmt))
            db.commit()
        except Exception:
            db.rollback()


def push_app_notification(
    db: Session,
    message: str,
    recipient: str = "Admin Action",
    target_role: str = "admin",
    donation_id: Optional[int] = None,
):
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


@router.get("/overview")
def get_admin_overview(db: Session = Depends(get_db)):
    try:
        ensure_admin_columns(db)

        ngos = db.execute(
            text(
                """
                SELECT id, name, registration_number, latitude, longitude,
                       COALESCE(verification_status, 'Pending') AS verification_status
                FROM ngos
                ORDER BY id DESC
                """
            )
        ).mappings().all()

        users = db.execute(
            text("SELECT id, name, email, role, ngo_id, created_at FROM users ORDER BY id DESC")
        ).mappings().all()

        donations = db.execute(
            text("SELECT * FROM donation_items ORDER BY id DESC LIMIT 100")
        ).mappings().all()

        matches = db.execute(
            text("SELECT * FROM match_notifications ORDER BY id DESC LIMIT 100")
        ).mappings().all()

        try:
            demands_raw = db.execute(
                text("SELECT * FROM ngo_demands ORDER BY id DESC LIMIT 100")
            ).mappings().all()
        except Exception:
            demands_raw = []

        try:
            notifications = db.execute(
                text("SELECT * FROM notification_logs ORDER BY id DESC LIMIT 100")
            ).mappings().all()
        except Exception:
            notifications = []

        ngo_map = {n["id"]: n["name"] for n in ngos}
        donations_list = [dict(r) for r in donations]
        users_list = [dict(r) for r in users]
        ngos_list = [dict(r) for r in ngos]
        notifications_list = [dict(r) for r in notifications]

        demands = []
        for d in demands_raw:
            d_dict = dict(d)
            d_dict["ngo_name"] = ngo_map.get(d_dict.get("ngo_id"), f"NGO #{d_dict.get('ngo_id')}")
            d_dict["status"] = d_dict.get("status") or "Active"
            demands.append(d_dict)

        enriched_matches = []
        for m in matches:
            m_dict = dict(m)
            m_dict["ngo_name"] = ngo_map.get(m_dict.get("ngo_id"), f"NGO #{m_dict.get('ngo_id')}")
            enriched_matches.append(m_dict)

        donors = []
        for u in users_list:
            if (u.get("role") or "").lower() == "donor":
                donor_dons = [
                    don
                    for don in donations_list
                    if don.get("donor_id") == u["id"]
                    or don.get("user_id") == u["id"]
                    or (don.get("donor_email") and don.get("donor_email") == u.get("email"))
                    or (don.get("donor_name") and don.get("donor_name") == u.get("name"))
                ]
                total_items = sum(int(don.get("quantity") or 1) for don in donor_dons)
                donors.append(
                    {
                        **u,
                        "donation_count": len(donor_dons),
                        "total_items": total_items,
                        "latest_category": donor_dons[0].get("category") if donor_dons else "—",
                        "latest_status": donor_dons[0].get("status") if donor_dons else "Registered",
                    }
                )

        unread_notifications = sum(1 for n in notifications_list if not n.get("is_read"))
        verified_ngos = sum(1 for n in ngos_list if n.get("verification_status") == "Verified")

        return {
            "stats": {
                "total_ngos": len(ngos_list),
                "verified_ngos": verified_ngos,
                "total_donors": len(donors),
                "total_donations": len(donations_list),
                "total_matches": len(enriched_matches),
                "total_demands": len(demands),
                "total_notifications": len(notifications_list),
                "unread_notifications": unread_notifications,
            },
            "ngos": ngos_list,
            "users": users_list,
            "donors": donors,
            "donations": donations_list,
            "demands": demands,
            "matches": enriched_matches,
            "notifications": notifications_list,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/verify-ngo")
def verify_ngo(
    req: VerifyNgoRequest,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if authorization:
        require_admin(authorization)
    ensure_admin_columns(db)

    if req.status not in {"Verified", "Pending"}:
        raise HTTPException(status_code=400, detail="Status must be 'Verified' or 'Pending'.")

    try:
        ngo = db.execute(
            text("SELECT id, name FROM ngos WHERE id = :nid"),
            {"nid": req.ngo_id},
        ).mappings().first()
        if not ngo:
            raise HTTPException(status_code=404, detail="NGO not found.")

        db.execute(
            text("UPDATE ngos SET verification_status = :st WHERE id = :nid"),
            {"st": req.status, "nid": req.ngo_id},
        )
        push_app_notification(
            db,
            message=f"Admin updated NGO '{ngo['name']}' verification status to {req.status}.",
            recipient=f"NGO: {ngo['name']}",
            target_role="ngo_admin",
        )
        db.commit()
        return {
            "status": "success",
            "ngo_id": req.ngo_id,
            "verification_status": req.status,
            "message": f"NGO '{ngo['name']}' marked as {req.status}.",
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/demand-status")
def update_demand_status(req: DemandStatusRequest, db: Session = Depends(get_db)):
    ensure_admin_columns(db)
    if req.status not in {"Active", "Paused", "Closed"}:
        raise HTTPException(status_code=400, detail="Status must be 'Active', 'Paused', or 'Closed'.")

    try:
        dem = db.execute(
            text("SELECT id, ngo_id, category FROM ngo_demands WHERE id = :did"),
            {"did": req.demand_id},
        ).mappings().first()
        if not dem:
            raise HTTPException(status_code=404, detail="Demand not found.")

        db.execute(
            text("UPDATE ngo_demands SET status = :st WHERE id = :did"),
            {"st": req.status, "did": req.demand_id},
        )
        push_app_notification(
            db,
            message=f"NGO need #{dem['id']} ({dem['category']}) marked as {req.status}.",
            recipient=f"NGO #{dem['ngo_id']}",
            target_role="ngo_admin",
        )
        db.commit()
        return {"status": "success", "demand_id": req.demand_id, "demand_status": req.status}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/notifications")
def list_admin_notifications(role: Optional[str] = None, db: Session = Depends(get_db)):
    ensure_admin_columns(db)
    try:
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/notifications/read")
def mark_admin_notifications_read(req: MarkReadRequest, db: Session = Depends(get_db)):
    ensure_admin_columns(db)
    try:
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
                text(
                    """
                    UPDATE notification_logs
                    SET is_read = NOT COALESCE(is_read, FALSE)
                    WHERE id = :nid
                    """
                ),
                {"nid": req.notification_id},
            )
        db.commit()
        return {"status": "success"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/user/{user_id}")
def delete_user(
    user_id: int,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    payload = require_admin(authorization)
    ensure_admin_columns(db)
    if payload.get("user_id") == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own Admin account.")

    try:
        target = db.execute(
            text("SELECT id, name, role FROM users WHERE id = :uid"),
            {"uid": user_id},
        ).mappings().first()
        if not target:
            raise HTTPException(status_code=404, detail="User not found.")

        db.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": user_id})
        push_app_notification(
            db,
            message=f"Admin deleted user '{target['name']}' (ID: #{target['id']}, Role: {target['role']}).",
            recipient="Admin Action",
            target_role="admin",
        )
        db.commit()
        return {"status": "success", "message": f"User #{user_id} deleted successfully."}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/ngo/{ngo_id}")
def delete_ngo(
    ngo_id: int,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    require_admin(authorization)
    ensure_admin_columns(db)
    try:
        target = db.execute(
            text("SELECT id, name FROM ngos WHERE id = :nid"),
            {"nid": ngo_id},
        ).mappings().first()
        if not target:
            raise HTTPException(status_code=404, detail="NGO not found.")

        db.execute(text("UPDATE users SET ngo_id = NULL WHERE ngo_id = :nid"), {"nid": ngo_id})
        try:
            db.execute(text("DELETE FROM match_notifications WHERE ngo_id = :nid"), {"nid": ngo_id})
        except Exception:
            pass
        try:
            db.execute(text("DELETE FROM ngo_demands WHERE ngo_id = :nid"), {"nid": ngo_id})
        except Exception:
            pass

        db.execute(text("DELETE FROM ngos WHERE id = :nid"), {"nid": ngo_id})
        push_app_notification(
            db,
            message=f"Admin deleted NGO '{target['name']}' (NGO-{target['id']}) from the platform.",
            recipient="Admin Action",
            target_role="ngo_admin",
        )
        db.commit()
        return {"status": "success", "message": f"NGO #{ngo_id} deleted successfully."}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))