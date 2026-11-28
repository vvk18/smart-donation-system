import os
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
import json
import math
import numpy as np
from datetime import datetime
from sentence_transformers import SentenceTransformer

# Lightweight aur fast embedding model (pehli baar run hone par ~80MB download hoga)
model = SentenceTransformer('all-MiniLM-L6-v2', local_files_only=True)

def generate_embedding(text: str) -> str:
    vector = model.encode(text).tolist()
    return json.dumps(vector)

def cosine_similarity(vec1_str: str, vec2_str: str) -> float:
    if not vec1_str or not vec2_str:
        return 0.0
    v1 = np.array(json.loads(vec1_str))
    v2 = np.array(json.loads(vec2_str))
    norm = np.linalg.norm(v1) * np.linalg.norm(v2)
    return float(np.dot(v1, v2) / norm) if norm > 0 else 0.0

def haversine_distance(lat1, lon1, lat2, lon2) -> float:
    if None in (lat1, lon1, lat2, lon2):
        return 10.0 # Default 10km agar location missing ho
    R = 6371.0 # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def calculate_match_score(item, donor, demand, ngo):
    # 1. Semantic Similarity (40% weight)
    sem_score = max(0.0, cosine_similarity(item.item_embedding, demand.demand_embedding))
    
    # 2. Quantity Fit (20% weight)
    qty_score = min(item.quantity, demand.required_quantity) / max(demand.required_quantity, 1)
    
    # 3. Geographic Proximity (20% weight - 50km ke andar full/partial score)
    distance_km = haversine_distance(donor.latitude, donor.longitude, ngo.latitude, ngo.longitude)
    prox_score = max(0.0, 1.0 - (distance_km / 50.0))
    
    # 4. NGO Priority Level (20% weight)
    priority_map = {"High": 1.0, "Normal": 0.6, "Low": 0.3}
    prio_score = priority_map.get(demand.priority_level, 0.6)

    # Final Weighted Score (0 to 100)
    total_score = round((sem_score * 40) + (qty_score * 20) + (prox_score * 20) + (prio_score * 20), 2)

    # Match Transparency Breakdown (Donor ko dikhane ke liye)
    transparency = {
        "ngo_name": ngo.name,
        "demand_category": demand.category,
        "total_score": total_score,
        "breakdown": {
            "semantic_match": f"{round(sem_score * 100, 1)}% AI similarity with '{demand.category}'",
            "quantity_fit": f"Fulfils {min(item.quantity, demand.required_quantity)} of {demand.required_quantity} needed",
            "distance": f"{round(distance_km, 1)} km away",
            "priority": f"{demand.priority_level} urgency"
        }
    }
    return total_score, transparency