from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List
from datetime import datetime
import json

from app.database import get_db
from app.db_models import NGO, Donor, DonationItem, DemandRecord, MatchNotification
from app.services.matching_engine import generate_embedding, calculate_match_score

router = APIRouter()

class ItemSchema(BaseModel):
    id: str
    category: str
    quantity: int
    description: str

class DraftSchema(BaseModel):
    donor_id: str
    items: List[ItemSchema]

@router.post("/save")
def save_donation_draft(draft_data: DraftSchema, db: Session = Depends(get_db)):
    try:
        # 1. Default NGO check/create karein
        default_ngo = db.query(NGO).filter(NGO.name == "Default NGO").first()
        if not default_ngo:
            default_ngo = NGO(name="Default NGO", registration_number="NGO001", latitude=24.7914, longitude=85.0002)
            db.add(default_ngo)
            db.commit()
            db.refresh(default_ngo)

        # 2. Donor check/create karein (default location ke sath)
        donor = db.query(Donor).filter(Donor.name == draft_data.donor_id, Donor.ngo_id == default_ngo.id).first()
        if not donor:
            donor = Donor(name=draft_data.donor_id, ngo_id=default_ngo.id, latitude=24.7914, longitude=85.0002)
            db.add(donor)
            db.commit()
            db.refresh(donor)

        # Active aur non-expired demands fetch karein
        active_demands = db.query(DemandRecord).filter(DemandRecord.is_fulfilled == False).all()
        now = datetime.utcnow()

        all_matches = []

        # 3. Har item ko save karein + AI Embedding banayein + Real-time Match karein
        for item in draft_data.items:
            text_for_ai = f"{item.category} {item.description}".strip()
            embedding = generate_embedding(text_for_ai)

            new_item = DonationItem(
                ngo_id=default_ngo.id,
                donor_id=donor.id,
                category=item.category,
                quantity=item.quantity,
                description=item.description,
                item_embedding=embedding
            )
            db.add(new_item)
            db.commit()
            db.refresh(new_item)

            # Har active NGO demand ke sath score calculate karein
            item_matches = []
            for demand in active_demands:
                if demand.expiry_date and demand.expiry_date < now:
                    continue

                target_ngo = db.query(NGO).filter(NGO.id == demand.ngo_id).first()
                if not target_ngo:
                    continue

                score, transparency = calculate_match_score(new_item, donor, demand, target_ngo)

                # Agar score >= 45% hai toh valid match maanein aur NGO ko notify karein
                if score >= 45.0:
                    item_matches.append(transparency)

                    reason_text = (
                        f"Item: {item.category} (Qty: {item.quantity}) | "
                        f"Semantic: {transparency['breakdown']['semantic_match']} | "
                        f"Qty Fit: {transparency['breakdown']['quantity_fit']} | "
                        f"Distance: {transparency['breakdown']['distance']} | "
                        f"Priority: {transparency['breakdown']['priority']}"
                    )

                    notif = MatchNotification(
                        ngo_id=target_ngo.id,
                        donation_item_id=new_item.id,
                        demand_id=demand.id,
                        match_score=score,
                        transparency_reason=reason_text
                    )
                    db.add(notif)

            # Highest score ko upar rank karein
            item_matches.sort(key=lambda x: x["total_score"], reverse=True)
            all_matches.append({
                "donated_item": item.category,
                "matched_ngos": item_matches
            })

        db.commit()

        return {
            "status": "success",
            "message": "Saved to PostgreSQL & Real-Time Matching completed!",
            "matches": all_matches
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/")
def get_donations(db: Session = Depends(get_db)):
    return {"donations": db.query(DonationItem).all()}

@router.delete("/delete/{item_id}")
def delete_donation_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(DonationItem).filter(DonationItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"status": "success", "message": f"Item {item_id} deleted successfully"}