# PROJECT CONTEXT: AQUATRACE (DOST-ALIGNED FULL-STACK POC)

## 1. Project Identity & Academic Metadata
- **Project Title:** AquaTrace: A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental
- **Program Alignment:** DOST-PCAARRD (Marine & Aquaculture Products) & DOST-PCIEERD (Food Processing & AI/ICT Solutions for MSMEs)
- **Proponent:** Rieny P. Hulleza (BSIS-4A, Carlos Hilado Memorial State University - Talisay Campus)
- **Target Geographic Scope:** Northern Negros Occidental Coastal Corridor — E.B. Magalona, Silay City, Victorias City, and Cadiz City.
- **Target Commodities:** Blue Swimming Crab (*Portunus pelagicus*), Oyster (*Crassostrea iredalei*), Milkfish (*Chanos chanos*), Tilapia (*Oreochromis* spp.), and Shrimp/Prawn (*Penaeus* spp.).
- **Forecast Availability:** All five products support catch logging and custody tracking. Forecast profiles are currently configured only for blue swimming crab and oyster; the other products are excluded until profiles are defined.

## 2. Institutional Cooperatives & Processing MSMEs
### Cooperatives
1. **E.B. Magalona Coastal Fisherfolk Assoc.** (Tomongtong Mangrove Eco-Park Port, E.B. Magalona)
2. **Silay Bay Crabbers Coop** (Mambulac Fish Port, Silay City)
3. **Victorias Oyster & Marine Producers** (Daan Banwa Port, Victorias City)
4. **Cadiz Reef Artisanal Coop** (Banquerohan Fish Port, Cadiz City)

### Processing MSMEs
1. **Negros Blue Crab Exports Inc.** (E.B. Magalona / Victorias Corridor)
2. **Silay Cold-Chain Seafoods** (Silay City)
3. **Victorias Marine Cannery** (Victorias City)
4. **Cadiz Fresh-Chill Processors** (Cadiz City)

## 3. Scientific & Mathematical Model (DOST Form No. 2B)
$$\hat{Y} = \alpha \cdot (\text{WMA}_{\text{catch}}) \cdot \beta \cdot (T_i \cdot L_p) \cdot \gamma \cdot (W_s)$$
Where:
- $\text{WMA}_{\text{catch}}$ = Weighted Moving Average of last 7 days of cooperative catch volume (kg), weighted more heavily toward the most recent 3 days ([0.05, 0.05, 0.10, 0.10, 0.20, 0.25, 0.25]).
- $T_i$ = Tidal Range Index (`0.85` Neap Tide, `1.00` Moderate Tide, `1.22` Spring Tide).
- $L_p$ = Lunar Phase Coefficient (`1.18` New/Full Moon peak crab movement, `0.95` Quarter Moon).
- $W_s$ = PAGASA Coastal Weather Severity (`1.05` Calm/Fair, `0.80` Moderate Habagat/Amihan, `0.00` Gale/Storm Warning Override).
- $\alpha, \beta, \gamma$ = Configured commodity forecast settings (Crab: $\alpha=1.0, \beta=1.05, \gamma=1.0$; Oyster: $\alpha=1.0, \beta=0.92, \gamma=1.0$). No forecast coefficients are configured for milkfish, tilapia, or shrimp.

### Cold-Chain Readiness & Ice-Slurry Formulas
- Required Ice Slurry (kg): $\text{Projected Catch (kg)} \times 1.5$ (Crab) or $\times 1.0$ (Oyster). Other catalog products currently use a $1.0$ catch-weight ratio for batch ice estimates; confirm the receiving plant's handling procedure before operational use.
- Standard 50L Insulated Cold Boxes: $\lceil \text{Projected Catch (kg)} / 25 \rceil$.
- Dispatch Lead-Time Alert: Logs a simulated SMS + dashboard alert to partnered MSMEs when projected volume exceeds 150 kg; it does not transmit messages through an SMS carrier.
