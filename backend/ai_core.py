import pandas as pd
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
import warnings
from database import get_training_data # 👈 เรียกใช้ไฟล์ database ของเราเอง

warnings.filterwarnings("ignore")

def retrain_model():
    try:
        df = get_training_data()

        if len(df) < 5 or len(df['label'].unique()) < 2: 
            return None 
            
        X = df[['voltage', 'current', 'power', 'frequency', 'pf']]
        y = df['label']
        
        knn = KNeighborsClassifier(n_neighbors=3) 
        knn.fit(X.values, y)
        print(f"[AI] 🧠 Model Retrained! ตอนนี้รู้จัก {len(df['label'].unique())} ชนิดแล้ว")
        return knn
    except Exception as e:
        print(f"[Error] ❌ เทรนโมเดลไม่ผ่าน: {e}")
        return None

def predict_appliance(model, features_dict):
    if model is None:
        return "Not Ready"
        
    X_latest = [[
        features_dict["voltage"], features_dict["current"],
        features_dict["power"], features_dict["frequency"], features_dict["pf"]
    ]]
    
    probs = model.predict_proba(X_latest)[0]
    max_prob = np.max(probs)
    
    if max_prob >= 0.70:
        return model.classes_[np.argmax(probs)], max_prob
    else:
        return "Unknown", max_prob