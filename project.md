# Project Estimation Web Application

## Overview

A locally hosted web application for creating, managing, and reporting project cost estimates. Users can define projects, assign person-day costs, break work down by cost centre and topic, and generate polished reports with subtotals, grand totals, contingency, VAT, and project dates.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend API | Python 3.11 + FastAPI |
| Database | PostgreSQL (Docker container) |
| Frontend | Plain HTML5 / CSS3 / Vanilla JS |
| PDF Generation | WeasyPrint (server-side) |
| Containerisation | Docker + Docker Compose |

---

## Architecture

```
┌─────────────────────────────────────────────┐
│                  Browser                    │
│         HTML / CSS / Vanilla JS             │
└──────────────────┬──────────────────────────┘
                   │ HTTP (REST JSON)
┌──────────────────▼──────────────────────────┐
│            FastAPI Application              │
│  /api/projects   /api/estimates  /api/report│
└──────────────────┬──────────────────────────┘
                   │ asyncpg / SQLAlchemy
┌──────────────────▼──────────────────────────┐
│          PostgreSQL (Docker)                │
│  projects | cost_centres | topics |         │
│  estimate_items | estimates                 │
└─────────────────────────────────────────────┘
```

---

## Docker Compose Services

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: estimator
      POSTGRES_USER: estimator
      POSTGRES_PASSWORD: estimator
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  api:
    build: ./backend
    ports:
      - "8000:8000"
    depends_on:
      - db
    environment:
      DATABASE_URL: postgresql+asyncpg://estimator:estimator@db:5432/estimator

  frontend:
    image: nginx:alpine
    ports:
      - "3000:80"
    volumes:
      - ./frontend:/usr/share/nginx/html:ro

volumes:
  pgdata:
```

---

## Database Schema

### `projects`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PRIMARY KEY | |
| name | VARCHAR(255) UNIQUE NOT NULL | Project name shown in dropdown |
| created_at | TIMESTAMP | Auto-set |

### `estimates`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PRIMARY KEY | |
| project_id | FK → projects.id | |
| person_day_cost_gbp | NUMERIC(10,2) | e.g. 750.00 |
| contingency_pct | NUMERIC(5,2) | e.g. 10.00 for 10% |
| vat_pct | NUMERIC(5,2) | e.g. 20.00 for 20% |
| start_date | DATE | |
| end_date | DATE | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### `estimate_items`
| Column | Type | Notes |
|---|---|---|
| id | SERIAL PRIMARY KEY | |
| estimate_id | FK → estimates.id | |
| cost_centre | VARCHAR(100) | Enum value |
| topic | VARCHAR(100) | Enum value |
| label | VARCHAR(255) | Optional custom label for the row |
| person_days | NUMERIC(8,2) | User-entered days |
| line_cost_gbp | NUMERIC(12,2) | Computed: person_days × person_day_cost |

---

## Cost Centre & Topic Reference Data

```
Requirements & Design
  ├── Requirements Gathering
  ├── Analysis and Integration Design
  └── UI/UX Design

Development
  ├── Frontend Development
  ├── Backend Development
  ├── Database Development
  └── Integration Development

Testing & Quality Checks
  ├── Frontend Testing
  ├── Functional Testing
  ├── Process Flow Testing
  └── Performance Testing

Security
  └── Security Assessment

Infrastructure
  ├── Cloud Hosting
  ├── Domain & SSL
  └── Cloud Deployment

Documentation & Training
  ├── User Training
  └── User Manual

Support
  ├── Application Maintenance
  ├── Backup and House Keeping
  └── Bug Fixing

Miscellaneous
  └── (free-text label, user-defined)
```

---

## API Endpoints

### Projects
| Method | Path | Description |
|---|---|---|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create a new project |

### Estimates
| Method | Path | Description |
|---|---|---|
| GET | `/api/estimates?project_id={id}` | Get estimate for a project |
| POST | `/api/estimates` | Create / replace estimate |
| PUT | `/api/estimates/{id}` | Update estimate header fields |

### Estimate Items
| Method | Path | Description |
|---|---|---|
| GET | `/api/estimates/{id}/items` | List all line items |
| POST | `/api/estimates/{id}/items` | Add a line item |
| PUT | `/api/estimates/{id}/items/{item_id}` | Update a line item |
| DELETE | `/api/estimates/{id}/items/{item_id}` | Remove a line item |

### Reports
| Method | Path | Description |
|---|---|---|
| GET | `/api/estimates/{id}/report/html` | On-screen HTML report |
| GET | `/api/estimates/{id}/report/pdf` | Downloadable PDF report |
| GET | `/api/estimates/{id}/report/print` | Print-ready HTML page |

---

## Frontend Pages & Components

### Single Page Application (`index.html`)

#### Header Section
- App title: **Project Estimator**

#### Form Panel

**1. Project Selection**
- Dropdown: lists all saved projects (populated via `GET /api/projects`)
- `+ New Project` button: opens inline input to type a name and save

**2. Estimate Header**
- Person Day Cost (£): numeric input
- Start Date: date picker
- End Date: date picker
- Contingency (%): numeric input (default 0)
- VAT (%): numeric input (default 20)

**3. Cost Centre & Topic Entry**
- Cost Centre dropdown (8 options)
- Topic dropdown (dynamically filtered by cost centre selection)
- Optional custom label text field (e.g. "Sprint 1 – Frontend")
- Person Days input (numeric, decimal allowed)
- `+ Add Row` button: appends the entry to the items table below

**4. Estimate Items Table**
Columns: `Cost Centre | Topic | Label | Days | Line Cost (£) | ✕`
- Rows are grouped visually by cost centre
- Each row shows computed line cost = days × person day cost
- `✕` button removes the row

**5. Report Generation Bar**
- `Generate Report` button → renders on-screen summary
- `Download PDF` button → triggers PDF download
- `Print` button → opens print-ready view

---

## Report Structure & Calculation Hierarchy

```
PROJECT NAME: XYZ Tech Support
Person Day Rate: £750/day
Period: 01 Jun 2025 – 31 Dec 2025
─────────────────────────────────────────────────────
COST CENTRE: Requirements & Design
  Requirements Gathering          10 days    £  7,500
  Analysis and Integration Design 15 days    £ 11,250
  UI/UX Design                    12 days    £  9,000
                          Subtotal 37 days   £ 27,750
─────────────────────────────────────────────────────
COST CENTRE: Development
  Frontend Development            20 days    £ 15,000
  Backend Development             25 days    £ 18,750
                          Subtotal 45 days   £ 33,750
─────────────────────────────────────────────────────
  ...
─────────────────────────────────────────────────────
TOTAL PERSON DAYS                 82 days
BASE TOTAL                                   £ 61,500
CONTINGENCY (10%)                            £  6,150
SUBTOTAL AFTER CONTINGENCY                   £ 67,650
VAT (20%)                                    £ 13,530
GRAND TOTAL                                  £ 81,180
─────────────────────────────────────────────────────
```

---

## Calculation Rules

| Field | Formula |
|---|---|
| Line Cost | `person_days × person_day_cost_gbp` |
| Cost Centre Subtotal | `SUM(line_cost)` for all items in that cost centre |
| Base Total | `SUM(all line costs)` |
| Contingency Amount | `base_total × (contingency_pct / 100)` |
| Subtotal after Contingency | `base_total + contingency_amount` |
| VAT Amount | `subtotal_after_contingency × (vat_pct / 100)` |
| Grand Total | `subtotal_after_contingency + vat_amount` |

---

## File / Folder Structure

```
project-estimator/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt          # fastapi, uvicorn, asyncpg, sqlalchemy, weasyprint
│   ├── main.py                   # FastAPI app entry point
│   ├── database.py               # Async engine + session
│   ├── models.py                 # SQLAlchemy ORM models
│   ├── schemas.py                # Pydantic request/response schemas
│   ├── routers/
│   │   ├── projects.py
│   │   ├── estimates.py
│   │   ├── items.py
│   │   └── reports.py
│   └── templates/
│       └── report.html           # Jinja2 template for HTML/PDF report
├── frontend/
│   ├── index.html                # Main SPA
│   ├── style.css
│   └── app.js                    # API calls, DOM logic, calculations
└── README.md
```

---

## Key Implementation Notes

1. **Multiple rows per topic**: Users can add the same topic more than once with different labels (e.g. two "Frontend Development" rows for Sprint 1 and Sprint 2). Each row is a separate `estimate_items` record.
2. **Cascade delete**: Deleting a project removes its estimates and all estimate items.
3. **Live recalculation**: Line costs, subtotals, and grand total recalculate in the browser on every input change before saving.
4. **PDF generation**: WeasyPrint renders the same Jinja2 report template server-side into a PDF binary, returned as `application/pdf`.
5. **Print view**: A `/report/print` endpoint returns a print-optimised HTML page (CSS `@media print` hides nav, adds page breaks between cost centres).
6. **Miscellaneous cost centre**: When selected, the Topic dropdown is hidden and the Label field becomes a required free-text input.
7. **VAT default**: VAT defaults to 20% (UK standard rate) but is editable.
8. **Contingency default**: Defaults to 0%; user sets as needed per project.

---

## Local Development Setup

```bash
# 1. Clone / create project folder
mkdir project-estimator && cd project-estimator

# 2. Start Postgres (uses your existing Docker)
docker compose up -d db

# 3. Run migrations (auto on startup via SQLAlchemy create_all)
docker compose up -d api

# 4. Serve frontend
docker compose up -d frontend

# App available at:
#   Frontend → http://localhost:3000
#   API docs  → http://localhost:8000/docs
```

---

## Out of Scope (v1)

- User authentication / multi-user support
- Estimate versioning / history
- Export to Excel
- Email report delivery
- Currency other than GBP
