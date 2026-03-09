import sqlite3
import pandas as pd

DB_FILE = 'appliance_data.db'

def setup_database():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS appliances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ch TEXT,
            voltage REAL,
            current REAL,
            power REAL,
            frequency REAL,
            pf REAL,
            label TEXT
        )
    ''')
    conn.commit()
    conn.close()

# ดึงข้อมูลไปให้ AI เทรน
def get_training_data():
    conn = sqlite3.connect(DB_FILE)
    df = pd.read_sql_query("SELECT * FROM appliances", conn)
    conn.close()
    return df

# เซฟข้อมูลเวลาส่ง Label ใหม่เข้ามา
def save_labeled_data(ch, data, label_name):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO appliances (ch, voltage, current, power, frequency, pf, label)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (
        ch, 
        data["voltage"], data["current"], 
        data["power"], data["frequency"], 
        data["pf"], label_name
    ))
    conn.commit()
    conn.close()

def export_csv():
    conn = sqlite3.connect(DB_FILE)
    df = pd.read_sql_query("SELECT * FROM appliances",conn)
    filepath = 'output.csv'
    df.to_csv(filepath, index=False)
    conn.close()
    
    return filepath

