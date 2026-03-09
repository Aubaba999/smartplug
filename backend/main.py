from fastapi import FastAPI, WebSocket
from pydantic import BaseModel 
from fastapi.responses import FileResponse
from database import setup_database, save_labeled_data ,export_csv
from ai_core import retrain_model
import mqtt_handler
import asyncio

app = FastAPI()

setup_database() 
mqtt_handler.ai_model = retrain_model() 
mqtt_handler.start_mqtt()

class LabelForm(BaseModel):
    label_name: str

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            data_to_send = mqtt_handler.latest_data
            await websocket.send_json(data_to_send)
            await asyncio.sleep(1)
    except Exception as e:
        print("Websocket Disconnected!!!!!!",e)

@app.post("/api/label/{ch}")
def label_data(ch: str, form: LabelForm):
    if ch not in mqtt_handler.latest_data:
        return {"error": "ไม่มีช่องนี้"}
    current_data = mqtt_handler.latest_data[ch]
    save_labeled_data(ch, current_data, form.label_name)
    print("🔄 กำลังอัปเดต AI...")
    mqtt_handler.ai_model = retrain_model()
    return {
        "status": "success", 
        "message": f"บันทึก '{form.label_name}' ลง {ch} เรียบร้อย! AI เรียนรู้แล้ว"
    }

@app.get("/api/excel")
def get_excel():
    file_path = export_csv()
    return FileResponse(file_path, media_type='text/csv', filename='smart_plug_data.csv')

# @app.post("/api/setlimit")
# def set_limit(limit: str):
    