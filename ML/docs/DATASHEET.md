# Datasheet for the TAPSI Dataset

*Structured after Gebru et al., "Datasheets for Datasets" (2021).*

---

## 1. Motivation

- **Purpose:** Support reproducible research and interactive exploration of **TAPSI** (*Trust-Aware Predictive Safety Intelligence*), a monthly spatio-temporal risk-scoring framework for tourist destinations in India.
- **Creators:** __ *(fill author names and affiliation)*
- **Funding:** __ *(fill funding source or "None")*

---

## 2. Composition

- **Instances:** **11,628** location–month records (**323** distinct tourist places × **36** months across 2020–2022).
- **Columns:** **12** columns, **0** missing values.
- **Class balance (`Safety_Label`):** **5,814** Safe (`1`, 50.0%) and **5,814** Unsafe (`0`, 50.0%).
- **Places and duplicate names:** The dataset contains **323** distinct `(Location, Latitude, Longitude)` tuples across **321** unique `Location` strings. Two names appear twice in different cities and are disambiguated by coordinates and `data/external/location_overrides.csv`:
  1. **City Palace** — Udaipur, Rajasthan (`24.57606, 73.683567`) and Jaipur, Rajasthan (`26.92621, 75.823835`).
  2. **Wonderla Amusement Park** — Kochi, Kerala (`10.026754, 76.391777`) and Bengaluru, Karnataka (`12.834554, 77.400036`).

### Data Dictionary

| Column | Type | Unit / Range | Source |
| :--- | :--- | :--- | :--- |
| `Location` | string | Place name | Kaggle Indian tourist places list (`seed_locations.csv`) |
| `Latitude` | float | Degrees North (WGS84) | OpenStreetMap Nominatim (Photon fallback) |
| `Longitude` | float | Degrees East (WGS84) | OpenStreetMap Nominatim (Photon fallback) |
| `Year` | int | 2020, 2021, 2022 | Temporal index |
| `Month` | int | 1–12 | Temporal index |
| `Rainfall_mm` | float | Millimetres / month | NASA POWER (`PRECTOTCORR` daily aggregated) |
| `Temperature_C` | float | Degrees Celsius (°C) | NASA POWER (`T2M` daily mean) |
| `Humidity_percent` | float | Relative humidity (%) | NASA POWER (`RH2M` daily mean) |
| `Landslide_Risk` | int | Ordinal: `0` (Low), `1` (Medium), `2` (High) | NASA Global Landslide Catalog (25 km count) |
| `Crime_Rate` | float | IPC + SLL crimes per 100,000 population | NCRB *Crime in India 2022* (Table 1A, state-level) |
| `Tourist_Density` | float | Tourists per km² (state-level) | Ministry of Tourism *India Tourism Statistics* / state area |
| `Safety_Label` | int | Binary: `1` = Safe, `0` = Unsafe | Deterministic rule-based label (see Section 5) |

---

## 3. Collection Process (Per Source)

1. **NASA POWER API** (`PRECTOTCORR`, `T2M`, `T2M_MAX`, `T2M_MIN`, `RH2M`; community `AG`, daily point endpoint `https://power.larc.nasa.gov/api/temporal/daily/point`)
   - access date: __
   - licence: __
2. **NASA Global Landslide Catalog (GLC)** (`Global_Landslide_Catalog_Export_rows.csv`)
   - access date: __
   - licence: __
3. **OpenStreetMap Nominatim** (primary geocoder, `countrycodes=in`, 1.1 s rate limit; Photon fallback with India bounding box `68,6,98,37`)
   - access date: __
   - licence: __
4. **NCRB Crime in India 2022 (Table 1A)** (state-level crime rates, 2020–2022)
   - access date: __
   - licence: __
5. **Ministry of Tourism — India Tourism Statistics** (state-level domestic and foreign tourist visits, 2020–2022)
   - access date: __
   - licence: __
6. **State geographical areas** (used as denominator for `Tourist_Density`)
   - access date: __
   - licence: __
7. **Kaggle Indian Tourist Places List** (`seed_locations.csv`: `Location_ID`, `Location`, `City`, `State`, `Zone`, `Place_Type`, `Review_Rating`; note `Review_Rating` is excluded from the final dataset)
   - access date: __
   - licence: __

---

## 4. Preprocessing

- **Missing-value sentinel:** NASA POWER `-999` values (any value `<= -990`) are converted to `NaN`.
- **Monthly aggregation rules:**
  - `Rainfall_mm`: mean of observed daily `PRECTOTCORR` multiplied by the number of days in the month. **Rainfall is never interpolated.**
  - `Temperature_C` and `Humidity_percent`: linear interpolation is applied only across internal gaps of **at most 3 consecutive days**, then averaged per month.
- **80% daily coverage rule:** A monthly value is retained only if at least **80%** of the days in that month have valid observations; otherwise it is set to `NaN`.
- **Landslide risk:** Events in India within a **25 km** haversine radius of each place are counted (`0` events → `0`, `1–4` → `1`, `>= 5` → `2`).
- **Row dropping (no silent imputation):** After joining weather, landslide, and state-level crime/tourism tables, any row with a missing value in any feature is dropped and logged. No missing values are imputed.

---

## 5. Label Construction

- **Composite risk score:**
  - Each continuous input is converted to its empirical percentile rank (`rank(pct=True, method="average")`) across the dataset.
  - Environmental risk: `E = (pct(Rainfall_mm) + pct(Humidity_percent) + pct(Temperature_C)) / 3`
  - Landslide component: `L = pct(Landslide_Risk)`
  - Crime component: `C = pct(Crime_Rate)`
  - Composite score: `Score = 0.50 * E + 0.375 * L + 0.125 * C`
- **Median threshold:** `Safety_Label = 1` (Safe) if `Score <= median(Score)` (median ≈ `0.4915`), else `0` (Unsafe).
- **Tourist feedback dropped:** `Review_Rating` from the seed list is intentionally excluded from the dataset and label formula because subjective online reviews do not measure physical safety.

---

## 6. Known Limitations

- **State-level crime and tourism:** `Crime_Rate` and `Tourist_Density` are reported at the state–year level and shared across all places in the same state, masking city- or site-level variation.
- **2020 pandemic distortion:** 2020 crime figures may include COVID-19 lockdown/pandemic-related legal cases and atypical tourist volumes.
- **~50 km weather grid:** NASA POWER provides gridded meteorological estimates (~0.5° × 0.625°, roughly 50 km), which smooth out micro-climates in mountainous terrain.
- **Landslide proxy and catalogue date:** The NASA Global Landslide Catalog primarily covers events up to ~2016 and suffers from reporting bias; 25 km event counts are a coarse historical proxy rather than real-time slope stability.
- **No real incident validation:** The dataset does not contain ground-truth tourist safety incidents. Any state-level comparison with historical disaster losses (2014–2019) is strictly exploratory.

---

## 7. Recommended and Discouraged Uses

- **Recommended:** Benchmarking tabular classifiers on spatio-temporal rule approximation, studying feature sensitivity and grouped cross-validation (leave-location-out / leave-state-out), and demonstrating transparent risk-scoring interfaces.
- **Discouraged:** Presenting model accuracy as evidence of real-world tourist incident prediction, or deploying the scores as a sole safety authority for emergency or travel decisions without official advisories.

---

## 8. Maintenance & Citation

- **Maintainer:** __ *(Shivam Yadav shivyadav18405@gmail.com)*
- **Repository:** __ *(https://github.com/shivuu773/TAPSI_Research)*
- **How to cite:**
```bibtex
@inproceedings{tapsi2026,
  title     = {TAPSI: Trust-Aware Predictive Safety Intelligence for Tourism},
  author    = {Shivam Yadav},
  booktitle = {TAPSI},
  year      = {2026}
}