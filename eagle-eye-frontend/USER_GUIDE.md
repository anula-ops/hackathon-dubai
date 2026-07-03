# MIJASS Command Center - User Guide

Welcome to the **MIJASS Command Center**, the UAE ICP Customs Intelligence Portal. This guide will help you understand how to use the system effectively.

---

## 🚀 Getting Started

### Launching the Application
1. Make sure the backend API is running at `http://localhost:8000`
2. Start the frontend with `pnpm dev`
3. Open your browser to `http://localhost:3000`

### Initial State
When you first load the application, it automatically fetches **live data** from the backend API. You'll see:
- Total orders processed
- Revenue recovered from duties
- Security threats detected
- Split shipment fraud cases

---

## 📊 Dashboard Overview

### Main Metrics (Top Cards)
- **Total Orders Processed**: All shipments analyzed by the system
- **Revenue Recovered (L3)**: Duty collected from taxable orders (from Level 3: Valuation Engine)
- **Security Threats (L4)**: Items flagged as prohibited (from Level 4: Protection Engine)
- **Split Shipment Rings (L1)**: Importers caught evading de minimis limits (from Level 1: Identity Engine)

### Tabs
- **Overview**: Quick summary with charts and recent orders
- **Live Feed**: Full list of all orders
- **Analytics**: Detailed charts and graphs
- **Settings**: Configuration and data upload

---

## 🎮 Simulation Mode

### Starting a Simulation
Click the **"Start Simulation"** button in the header to watch orders process in real-time:
- Orders stream in one by one
- Metrics update live as each order is processed
- A progress bar shows simulation progress
- The "SIMULATING" indicator appears

### Stopping a Simulation
Click **"Stop Simulation"** to pause the streaming. The current state is preserved.

### Resetting to Live Data
Click the **"Reset"** button to:
- Stop any running simulation
- Clear simulation data
- Reload fresh data from the API
- Return to the original "live data" state

---

## 📁 Uploading New Data

### Steps to Upload
1. Go to the **Settings** tab (or navigate to the Settings page)
2. Click on the upload area or drag and drop your file
3. Supported formats: **CSV**, **ZIP**, **PDF**
4. Wait for processing to complete
5. The dashboard automatically refreshes with new data

### Processing Orders
Click **"Process All Orders"** to run all uploaded orders through the 4 analysis engines.

---

## 🔍 The 4 Analysis Engines

### Level 1: Identity Engine (Purple)
- **Purpose**: Detect split shipment fraud
- **What it does**: Groups orders by importer to find those splitting shipments to evade de minimis threshold
- **Navigate**: Click "Identity" in the sidebar

### Level 2: Classification Engine (Blue)
- **Purpose**: AI-powered HS Code prediction
- **What it does**: Automatically classifies products using NLP to determine correct customs codes
- **Navigate**: Click "Classification" in the sidebar

### Level 3: Valuation Engine (Green)
- **Purpose**: Duty calculation and exemption processing
- **What it does**: Calculates duties based on tariff rates, applies de minimis exemptions
- **Navigate**: Click "Valuation" in the sidebar

### Level 4: Protection Engine (Red)
- **Purpose**: Security screening
- **What it does**: Scans products for prohibited/restricted items using keyword matching
- **Navigate**: Click "Protection" in the sidebar

---

## 🚨 Alerts Page

The Alerts page shows all flagged orders requiring attention:
- **Red alerts**: Prohibited items (security threats)
- **Purple alerts**: Split shipment fraud

Click on any alert to see full details in the investigation drawer.

---

## 🔎 Investigation Drawer

When you click on any order, a drawer opens showing:
- Order details (ID, importer, product)
- Classification results (HS code, confidence)
- Valuation results (value, duty, exemption status)
- Protection screening results (matched keywords, risk level)

---

## 📤 Exporting Data

From the Settings tab, you can export:
- **All Orders (CSV)**: Complete order data
- **Flagged Orders (CSV)**: Only prohibited/split shipment cases
- **Summary (JSON)**: Statistical summary of all engines

---

## ⚙️ Configuration

### De Minimis Threshold
Adjust the de minimis threshold (default: AED 1,000) using the slider in Settings. Orders below this value are exempt from duty.

---

## 💡 Tips

1. **Check the sidebar** - It shows which engine level each page corresponds to
2. **Use the search** - Filter orders by ID, importer name, or product
3. **Monitor the status** - Green "LIVE DATA" means you're seeing real API data
4. **Reset often** - After uploading new data, reset to see the latest

---

## 🔧 Troubleshooting

### Dashboard shows no data
- Check that the backend API is running at `http://localhost:8000`
- Try clicking the Reset button
- Check browser console for errors

### Simulation won't start
- Make sure data has been loaded first
- Try resetting and waiting for data to load

### Upload fails
- Ensure file format is CSV, ZIP, or PDF
- Check file size limits
- Verify the backend API is accessible

---

## 📞 Support

For technical issues, check the API documentation at `http://localhost:8000/docs`

---

*MIJASS Command Center v1.0 - UAE ICP Customs Intelligence Platform*
