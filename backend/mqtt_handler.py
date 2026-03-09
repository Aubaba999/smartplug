import paho.mqtt.client as mqtt
from ai_core import retrain_model, predict_appliance
from database import save_labeled_data

MQTT_BROKER = "broker.emqx.io"
MQTT_PORT = 1883

latest_data = {
    "ch1": {"voltage": 0.0, "current": 0.0, "power": 0.0, "frequency": 0.0, "pf": 0.0},
    "ch2": {"voltage": 0.0, "current": 0.0, "power": 0.0, "frequency": 0.0, "pf": 0.0},
    "ch3": {"voltage": 0.0, "current": 0.0, "power": 0.0, "frequency": 0.0, "pf": 0.0},
}

ai_model = None 

def on_message(client, userdata, msg):
    global ai_model
    topic = msg.topic
    payload = msg.payload.decode('utf-8')
    
    parts = topic.split('/')
    if len(parts) < 4: return
        
    ch = parts[2]
    sensor_type = parts[3]
    
    # โหมด 1: รับค่าเซนเซอร์ปกติ
    if sensor_type in latest_data.get(ch, {}):
        try:
            latest_data[ch][sensor_type] = float(payload)
        except ValueError:
            pass
            
        # ถ้าส่ง power มา ให้ทำนายเลย
        if sensor_type == 'power' and ai_model is not None: 
            result, confidence = predict_appliance(ai_model, latest_data[ch])
            client.publish(f"smart-plug/plug/{ch}/prediction", result)
            print(f"[Predict] 🔮 {ch}: {result} ({confidence*100:.1f}%)")

    # โหมด 2: รับ Label 
    elif sensor_type == "label":
        label_name = payload.strip()
        if not label_name: return
        
        try:
            #  เรียกใช้ฟังก์ชันจากไฟล์ database
            save_labeled_data(ch, latest_data[ch], label_name) 
            print(f"[Labeling] 📝 บันทึกข้อมูล {ch} ว่าเป็น: {label_name}")
            
            #  เทรน AI ใหม่ทันที
            ai_model = retrain_model() 
        except Exception as e:
            print(f"[Error] ❌ บันทึกไม่สำเร็จ: {e}")

def on_connect(client, userdata, flags, rc):
    print(f"[MQTT] 🌐 Connected with code {rc}")
    client.subscribe("smart-plug/plug/#")

def start_mqtt():
    client = mqtt.Client()
    client.on_connect = on_connect
    client.on_message = on_message
    
    print("⏳ กำลังเชื่อมต่อ MQTT Broker...")
    client.connect(MQTT_BROKER, MQTT_PORT, 60)
    client.loop_start()