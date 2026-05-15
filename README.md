# Ahmad Pharmacy - POS & Inventory Management System

A comprehensive Pharmacy Point of Sale (POS) and Inventory Management system built with a hybrid backend architecture (Flask/Python) and a modernized frontend interface.

## 🚀 Features

- **Point of Sale (POS) Interface:** Fast, responsive, and keyboard-driven billing system designed for high-traffic pharmacy environments.
- **Inventory Management (GRN):** Track stock levels, manage new stock entries (Goods Receipt Notes), and handle multiple batches per product.
- **Hybrid Database Architecture:** 
  - **SQLite:** For fast, local POS transactions and temporary storage.
  - **MySQL (Legacy Support):** For robust, long-term historical data and analytics.
- **Analytics & Reporting:** View dashboard statistics, daily sales, and expense tracking.
- **Authentication:** Secure user login and session management with CSRF protection.
- **API Endpoints:** RESTful API support for React/modern frontends.

## 🛠️ Technology Stack

- **Backend:** Python, Flask, Flask-WTF
- **Database:** SQLite (Local/POS), MySQL (Historical)
- **Frontend:** HTML, CSS, JavaScript (Vanilla & React support), Jinja2 Templates
- **Security:** CSRF Protection, secure password hashing

## 📁 Project Structure

- `app.py` - Main application entry point and Flask factory.
- `config.py` - Application configuration and environment variables.
- `pos_api/` - Modern SQLite-backed API for the new frontend (POS and GRN).
- `routes/` - Legacy Jinja2 based web routes (Dashboard, Auth, Sales).
- `services/` - Core business logic and database interactions.
- `database/` - MySQL schema, models, and connection handlers.
- `pharmacy-pos-frontend/` - Modern React frontend application (if applicable).
- `static/` & `templates/` - Legacy UI assets.

## ⚙️ Installation & Setup

### Prerequisites

- Python 3.8+
- MySQL Server (Optional, if using legacy features)
- Virtual Environment (recommended)

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd "Ahmad Pharmacy"
```

### 2. Setup Virtual Environment

```bash
python -m venv venv
# On Windows
venv\Scripts\activate
# On macOS/Linux
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Environment Variables

Create a `.env` file in the root directory (refer to `config.py` for variables):

```env
SECRET_KEY=your_secure_secret_key
FLASK_ENV=development
DB_HOST=localhost
DB_USER=root
DB_PASS=yourpassword
DB_NAME=pharmacy
```

### 5. Initialize Database

The SQLite POS database will automatically initialize on startup. For MySQL:

```bash
python migrate.py
```

### 6. Run the Application

```bash
python app.py
```

The application will be available at `http://localhost:5000`.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome. Feel free to check the issues page if you want to contribute.

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.
