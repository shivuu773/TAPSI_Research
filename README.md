# TAPSI_Project

Three separate folders:

- `Backend/`  Node.js + Express (API and OTP login by SMS and email)
- `Frontend/` React + Vite + TypeScript (dashboard and sign-in screens)
- `ML/`       Python (dataset, label rule, models, export of app data)
- `docs/`     architecture notes, API contract, prompts

All code files are empty on purpose. Code is written phase by phase.
Data files that already exist: `ML/data/processed/TAPSI_final_dataset.csv`, `ML/data/external/seed_locations.csv`,
`ML/data/external/location_overrides.csv`, and the four JSON files in `Backend/data/` and `Frontend/public/data/`.

Phases: 1 ML core, 2 Backend data API, 3 Backend OTP login, 4 Frontend dashboard, 5 Frontend sign-in, 6 Trust module (optional), 7 Paper checks.
[TAPSI_SRS_Report.pdf](https://github.com/user-attachments/files/36618452/TAPSI_SRS_Report.pdf)
