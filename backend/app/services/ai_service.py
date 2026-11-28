import cv2
import numpy as np
import os
import base64
from ultralytics import YOLO

class AIService:
    def __init__(self):
        model_path = "best.pt" 
        if not os.path.exists(model_path):
            print(f"Warning: Model file not found at {model_path}. Please check the path.")
        self.model = YOLO(model_path)

    def predict(self, image_contents: bytes, conf_threshold: float = 0.10):
        strict_conf = 0.10  
        
        nparr = np.frombuffer(image_contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            return {"status": "error", "message": "Could not read the image file"}

        # Inference run karein
        results = self.model.predict(img, conf=strict_conf)[0]
        
        # --- NAYA FEATURE: Annotated (Drawn) Image Generate Karna ---
        annotated_img = results.plot() # YOLO apne aap dabbe draw kar dega
        _, buffer = cv2.imencode('.jpg', annotated_img)
        img_base64 = base64.b64encode(buffer).decode('utf-8')
        # ------------------------------------------------------------
        
        detected_items = []
        quantities = {}
        
        for box in results.boxes:
            confidence = float(box.conf[0])
            if confidence >= strict_conf:
                class_id = int(box.cls[0])
                category = self.model.names[class_id].capitalize()
                conf_percent = round(confidence * 100, 1)
                
                detected_items.append({
                    "category": category, 
                    "confidence": conf_percent
                })
                quantities[category] = quantities.get(category, 0) + 1
                
        return {
            "status": "success",
            "total_items": len(detected_items),
            "quantities": quantities,
            "items": detected_items,
            # Frontend ko base64 image bhej rahe hain
            "annotated_image": f"data:image/jpeg;base64,{img_base64}"
        }

ai_service = AIService()