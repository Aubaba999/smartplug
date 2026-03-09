import React, { useState, useEffect, useRef } from 'react';
import Paho from 'paho-mqtt';
import './App.css';

function App() {
  // --- 1. จัดการ State (ข้อมูลที่จะแสดงบนจอ) ---
  const [wsStatus, setWsStatus] = useState('🔴 Disconnected');
  const [mqttStatus, setMqttStatus] = useState('🔴 Disconnected');
  const [plugData, setPlugData] = useState({
    ch1: { predict: 'กำลังรอข้อมูล...', power_P: 0, cost: 0 },
    ch2: { predict: 'กำลังรอข้อมูล...', power_P: 0, cost: 0 },
    ch3: { predict: 'กำลังรอข้อมูล...', power_P: 0, cost: 0 }
  });

  // ใช้ useRef เก็บค่าต่างๆ เพื่อไม่ให้มันรีเฟรชค่าใหม่ตอนพิมพ์ข้อความ
  const mqttClient = useRef(null);
  const BACKEND_URL = "localhost:8000";

  // --- 2. ฟังก์ชันทำงานตอนเริ่มโหลดหน้าเว็บ (useEffect) ---
  useEffect(() => {
    // 🔌 เชื่อมต่อ WebSocket ไปหา FastAPI (เพื่อน)
    const ws = new WebSocket(`ws://${BACKEND_URL}/ws`);
    ws.onopen = () => setWsStatus('🟢 Connected');
    ws.onclose = () => setWsStatus('🔴 Disconnected');
    ws.onmessage = (event) => {
      const incomingData = JSON.parse(event.data);
      console.log("📥 Data from FastAPI:", incomingData);
      // อัปเดตข้อมูล State ทันทีที่เซิร์ฟเวอร์ยิงมา
      setPlugData(prev => ({ ...prev, ...incomingData }));
    };

    // 🌐 เชื่อมต่อ MQTT ไปหา ESP32 โดยตรง
    const clientId = "BOSS_React_" + Math.random().toString(16).substr(2, 8);
    const client = new Paho.Client("broker.emqx.io", 8084, clientId);
    
    client.onConnectionLost = (res) => setMqttStatus('🔴 Disconnected: ' + res.errorMessage);
    client.connect({
      useSSL: true,
      onSuccess: () => {
        setMqttStatus('🟢 Connected');
        mqttClient.current = client; // เก็บ Client ไว้ใช้ส่งคำสั่ง
      }
    });

    // Cleanup function ปิดการเชื่อมต่อเมื่อปิดหน้าเว็บ
    return () => {
      ws.close();
      if (client.isConnected()) client.disconnect();
    };
  }, []);

  // --- 3. ฟังก์ชันสั่งการต่างๆ ---
  const teachAI = async (ch) => {
    const labelInput = document.getElementById(`label_${ch}`).value;
    if (!labelInput) return alert("กรุณาพิมพ์ชื่อเครื่องใช้ไฟฟ้าก่อนครับ!");

    try {
      const response = await fetch(`http://${BACKEND_URL}/api/label/${ch}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label_name: labelInput })
      });
      const result = await response.json();
      alert(result.message || "สอน AI สำเร็จ!");
      document.getElementById(`label_${ch}`).value = ""; // เคลียร์ช่องพิมพ์
    } catch (error) {
      alert("เชื่อมต่อ Backend ไม่ได้ครับ");
    }
  };

  const setLimit = (ch) => {
    const limitValue = document.getElementById(`limit_${ch}`).value;
    if (!limitValue || !mqttClient.current) return alert("ใส่ตัวเลขก่อน หรือรอ MQTT เชื่อมต่อ");
    
    const msg = new Paho.Message(limitValue.toString());
    msg.destinationName = `smartplug/set_limit/ch${ch}`;
    mqttClient.current.send(msg);
    alert(`ส่งคำสั่งตั้งงบ ${limitValue} บาท ไปที่รู ${ch} แล้ว`);
  };

  const resetCost = (ch) => {
    if (!mqttClient.current) return;
    if (window.confirm(`แน่ใจหรือไม่ที่จะรีเซ็ตค่าไฟ รูที่ ${ch} ?`)) {
      const msg = new Paho.Message("reset");
      msg.destinationName = `smartplug/reset/ch${ch}`;
      mqttClient.current.send(msg);
    }
  };

  const downloadExcel = () => {
    window.open(`http://${BACKEND_URL}/api/excel`, "_blank");
  };

  // --- 4. ส่วนแสดงผล (UI) ---
  return (
    <div className="app-container">
      <h1>🧠 AI Smart Plug Dashboard</h1>
      <div className="status-bar">
        WebSocket: <span>{wsStatus}</span> | MQTT: <span>{mqttStatus}</span>
      </div>

      <div className="card-container">
        {/* === รูที่ 1 === */}
        <div className="card">
          <h2>🔌 รูที่ 1</h2>
          <div className="ai-predict">🤖 AI ทายว่า: <span>{plugData.ch1.predict}</span></div>
          <p>⚡ กำลังไฟ: {plugData.ch1.power_P} W</p>
          <p className="cost-text">💰 ค่าไฟสะสม: {plugData.ch1.cost} ฿</p>
          <hr />
          
          <div className="action-group">
            <input type="text" id="label_ch1" placeholder="ชื่ออุปกรณ์ (สอน AI)" />
            <button className="btn-ai" onClick={() => teachAI('ch1')}>🧠 สอน AI</button>
          </div>

          <div className="action-group">
            <input type="number" id="limit_ch1" placeholder="ตั้งงบ (บาท)" />
            <button className="btn-set" onClick={() => setLimit(1)}>ตั้ง Limit</button>
          </div>
          <button className="btn-reset" onClick={() => resetCost(1)}>🔄 รีเซ็ตค่าไฟ รู 1</button>
        </div>

        {/* === รูที่ 2 === */}
        <div className="card">
          <h2>🔌 รูที่ 2</h2>
          <div className="ai-predict">🤖 AI ทายว่า: <span>{plugData.ch2.predict}</span></div>
          <p>⚡ กำลังไฟ: {plugData.ch2.power_P} W</p>
          <p className="cost-text">💰 ค่าไฟสะสม: {plugData.ch2.cost} ฿</p>
          <hr />
          
          <div className="action-group">
            <input type="text" id="label_ch2" placeholder="ชื่ออุปกรณ์ (สอน AI)" />
            <button className="btn-ai" onClick={() => teachAI('ch2')}>🧠 สอน AI</button>
          </div>

          <div className="action-group">
            <input type="number" id="limit_ch2" placeholder="ตั้งงบ (บาท)" />
            <button className="btn-set" onClick={() => setLimit(2)}>ตั้ง Limit</button>
          </div>
          <button className="btn-reset" onClick={() => resetCost(2)}>🔄 รีเซ็ตค่าไฟ รู 2</button>
        </div>
        
        {/* === รูที่ 3 === */}
        <div className="card">
          <h2>🔌 รูที่ 3</h2>
          <div className="ai-predict">🤖 AI ทายว่า: <span>{plugData.ch3.predict}</span></div>
          <p>⚡ กำลังไฟ: {plugData.ch3.power_P} W</p>
          <p className="cost-text">💰 ค่าไฟสะสม: {plugData.ch3.cost} ฿</p>
          <hr />
          <div className="action-group">
            <input type="text" id="label_ch3" placeholder="ชื่ออุปกรณ์ (สอน AI)" />
            <button className="btn-ai" onClick={() => teachAI('ch3')}>🧠 สอน AI</button>
          </div>
          <div className="action-group">
            <input type="number" id="limit_ch3" placeholder="ตั้งงบ (บาท)" />
            <button className="btn-set" onClick={() => setLimit(3)}>ตั้ง Limit</button>
          </div>
          <button className="btn-reset" onClick={() => resetCost(3)}>🔄 รีเซ็ตค่าไฟ รู 3</button>
        </div>

      </div>

      <button className="btn-excel" onClick={downloadExcel}>📊 โหลด Report (Excel CSV)</button>
    </div>
  );
}

export default App;