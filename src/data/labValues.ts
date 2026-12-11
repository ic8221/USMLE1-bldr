export type LabCategory = 'serum' | 'csf' | 'blood' | 'urine';

export interface LabEntry {
  category: LabCategory;
  group: string;
  name: string;
  reference: string;
  si?: string;
}

export const LAB_CATEGORIES: { id: LabCategory; label: string; headerTitle: string }[] = [
  { id: 'serum', label: 'Serum', headerTitle: 'SERUM' },
  { id: 'csf', label: 'Cerebrospinal', headerTitle: 'CEREBROSPINAL FLUID' },
  { id: 'blood', label: 'Blood', headerTitle: 'BLOOD, PLASMA, SERUM HEMATOLOGY' },
  { id: 'urine', label: 'Urine and BMI', headerTitle: 'URINE AND BODY MASS INDEX' },
];

export const NBME_LAB_VALUES: LabEntry[] = [
  // SERUM — General Chemistry
  { category: 'serum', group: 'General Chemistry', name: 'Sodium (Na+)', reference: '136–146 mEq/L', si: '136–146 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Potassium (K+)', reference: '3.5–5.0 mEq/L', si: '3.5–5.0 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Chloride (Cl-)', reference: '95–105 mEq/L', si: '95–105 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Bicarbonate (HCO3-)', reference: '22–28 mEq/L', si: '22–28 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Urea nitrogen (BUN)', reference: '7–18 mg/dL', si: '2.5–6.4 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Creatinine', reference: '0.6–1.2 mg/dL', si: '53–106 µmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Glucose, Fasting', reference: '70–100 mg/dL', si: '3.8–5.6 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Glucose, Random (non-fasting)', reference: '< 140 mg/dL', si: '< 7.77 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Calcium', reference: '8.4–10.2 mg/dL', si: '2.1–2.6 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Magnesium (Mg2+)', reference: '1.5–2.0 mEq/L', si: '0.75–1.0 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Phosphorus (inorganic)', reference: '3.0–4.5 mg/dL', si: '1.0–1.5 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Uric acid', reference: '3.0–8.2 mg/dL', si: '0.18–0.48 mmol/L' },
  { category: 'serum', group: 'General Chemistry', name: 'Osmolality', reference: '275–295 mOsmol/kg H2O', si: '275–295 mmol/kg' },

  // SERUM — Hepatic
  { category: 'serum', group: 'Hepatic', name: 'Alanine aminotransferase (ALT)', reference: '10–40 U/L', si: '10–40 U/L' },
  { category: 'serum', group: 'Hepatic', name: 'Aspartate aminotransferase (AST)', reference: '12–38 U/L', si: '12–38 U/L' },
  { category: 'serum', group: 'Hepatic', name: 'Alkaline phosphatase', reference: '25–100 U/L', si: '25–100 U/L' },
  { category: 'serum', group: 'Hepatic', name: 'Amylase', reference: '25–125 U/L', si: '25–125 U/L' },
  { category: 'serum', group: 'Hepatic', name: 'Bilirubin, Total', reference: '0.1–1.0 mg/dL', si: '2–17 µmol/L' },
  { category: 'serum', group: 'Hepatic', name: 'Bilirubin, Direct', reference: '0.0–0.3 mg/dL', si: '0–5 µmol/L' },
  { category: 'serum', group: 'Hepatic', name: 'Proteins, Total', reference: '6.0–7.8 g/dL', si: '60–78 g/L' },
  { category: 'serum', group: 'Hepatic', name: 'Proteins, Albumin', reference: '3.5–5.5 g/dL', si: '35–55 g/L' },
  { category: 'serum', group: 'Hepatic', name: 'Proteins, Globulin', reference: '2.3–3.5 g/dL', si: '23–35 g/L' },
  { category: 'serum', group: 'Hepatic', name: 'Lipase', reference: '13–60 U/L', si: '13–60 U/L' },
  { category: 'serum', group: 'Hepatic', name: 'Lactate dehydrogenase (LDH)', reference: '45–200 U/L', si: '45–200 U/L' },

  // SERUM — Lipids & Cardiac
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Cholesterol, Total (Normal)', reference: '< 200 mg/dL', si: '< 5.2 mmol/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Cholesterol, HDL', reference: '40–60 mg/dL', si: '1.0–1.6 mmol/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Cholesterol, LDL', reference: '< 100 mg/dL', si: '< 2.6 mmol/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Triglycerides', reference: '< 150 mg/dL', si: '< 1.7 mmol/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Troponin I', reference: '< 0.04 ng/mL', si: '< 0.04 µg/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Creatine kinase (CK), Male', reference: '25–90 U/L', si: '25–90 U/L' },
  { category: 'serum', group: 'Lipids & Cardiac', name: 'Creatine kinase (CK), Female', reference: '10–70 U/L', si: '10–70 U/L' },

  // SERUM — Endocrine & Iron
  { category: 'serum', group: 'Endocrine & Iron', name: 'Thyroid-stimulating hormone (TSH)', reference: '0.5–5.0 µU/mL', si: '0.5–5.0 mU/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Free thyroxine (Free T4)', reference: '0.9–1.7 ng/dL', si: '12–22 pmol/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Cortisol (08:00 AM)', reference: '5–23 µg/dL', si: '138–635 nmol/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Parathyroid hormone (PTH)', reference: '10–60 pg/mL', si: '10–60 ng/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Ferritin, Male', reference: '20–250 ng/mL', si: '20–250 µg/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Ferritin, Female', reference: '10–120 ng/mL', si: '10–120 µg/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Iron', reference: '50–170 µg/dL', si: '9–30 µmol/L' },
  { category: 'serum', group: 'Endocrine & Iron', name: 'Total iron-binding capacity (TIBC)', reference: '250–400 µg/dL', si: '45–72 µmol/L' },

  // CEREBROSPINAL FLUID
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Opening pressure', reference: '70–180 mm H2O', si: '70–180 mm H2O' },
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Cell count (WBC)', reference: '0–5/mm³ (all mononuclear)', si: '0–5 × 10⁶/L' },
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Glucose', reference: '40–70 mg/dL', si: '2.2–3.9 mmol/L' },
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Proteins, Total', reference: '15–45 mg/dL', si: '0.15–0.45 g/L' },
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Gamma globulin', reference: '3%–12% of total protein', si: '0.03–0.12' },
  { category: 'csf', group: 'Cerebrospinal Fluid', name: 'Chloride', reference: '118–132 mEq/L', si: '118–132 mmol/L' },

  // BLOOD — Hematology & Arterial Blood Gases
  { category: 'blood', group: 'Hematologic', name: 'Hemoglobin (Hb), Male', reference: '13.5–17.5 g/dL', si: '135–175 g/L' },
  { category: 'blood', group: 'Hematologic', name: 'Hemoglobin (Hb), Female', reference: '12.0–16.0 g/dL', si: '120–160 g/L' },
  { category: 'blood', group: 'Hematologic', name: 'Hematocrit (Hct), Male', reference: '41%–53%', si: '0.41–0.53' },
  { category: 'blood', group: 'Hematologic', name: 'Hematocrit (Hct), Female', reference: '36%–46%', si: '0.36–0.46' },
  { category: 'blood', group: 'Hematologic', name: 'Mean corpuscular volume (MCV)', reference: '80–100 µm³', si: '80–100 fL' },
  { category: 'blood', group: 'Hematologic', name: 'Reticulocyte count', reference: '0.5%–1.5%', si: '0.005–0.015' },
  { category: 'blood', group: 'Hematologic', name: 'Leukocyte count (WBC)', reference: '4,500–11,000/mm³', si: '4.5–11.0 × 10⁹/L' },
  { category: 'blood', group: 'Hematologic', name: 'Segmented neutrophils', reference: '54%–62%', si: '0.54–0.62' },
  { category: 'blood', group: 'Hematologic', name: 'Lymphocytes', reference: '25%–33%', si: '0.25–0.33' },
  { category: 'blood', group: 'Hematologic', name: 'Monocytes', reference: '3%–7%', si: '0.03–0.07' },
  { category: 'blood', group: 'Hematologic', name: 'Eosinophils', reference: '1%–3%', si: '0.01–0.03' },
  { category: 'blood', group: 'Hematologic', name: 'Platelet count', reference: '150,000–400,000/mm³', si: '150–400 × 10⁹/L' },
  { category: 'blood', group: 'Hematologic', name: 'Hemoglobin A1c', reference: '< 5.7%', si: '< 39 mmol/mol' },
  { category: 'blood', group: 'Hematologic', name: 'Erythrocyte sedimentation rate (ESR)', reference: '0–20 mm/h', si: '0–20 mm/h' },
  { category: 'blood', group: 'Coagulation', name: 'Prothrombin time (PT)', reference: '11–15 sec', si: 'INR 0.9–1.1' },
  { category: 'blood', group: 'Coagulation', name: 'Partial thromboplastin time (aPTT)', reference: '25–40 sec', si: '25–40 sec' },
  { category: 'blood', group: 'Coagulation', name: 'D-dimer', reference: '< 250 ng/mL', si: '< 1.37 nmol/L' },
  { category: 'blood', group: 'Gases, Arterial (Room Air)', name: 'pH', reference: '7.35–7.45', si: '7.35–7.45' },
  { category: 'blood', group: 'Gases, Arterial (Room Air)', name: 'PCO2', reference: '33–45 mm Hg', si: '4.4–5.9 kPa' },
  { category: 'blood', group: 'Gases, Arterial (Room Air)', name: 'PO2', reference: '75–105 mm Hg', si: '10.0–14.0 kPa' },

  // URINE AND BMI
  { category: 'urine', group: 'Urinalysis', name: 'Specific gravity', reference: '1.003–1.030', si: '1.003–1.030' },
  { category: 'urine', group: 'Urinalysis', name: 'Urine pH', reference: '4.5–8.0', si: '4.5–8.0' },
  { category: 'urine', group: 'Urinalysis', name: 'Osmolality', reference: '50–1,200 mOsmol/kg H2O', si: '50–1,200 mmol/kg' },
  { category: 'urine', group: '24-Hour Urine', name: 'Protein (total)', reference: '< 150 mg/24 h', si: '< 0.15 g/24 h' },
  { category: 'urine', group: '24-Hour Urine', name: 'Calcium', reference: '100–300 mg/24 h', si: '2.5–7.5 mmol/24 h' },
  { category: 'urine', group: '24-Hour Urine', name: 'Creatinine clearance, Male', reference: '97–137 mL/min', si: '97–137 mL/min' },
  { category: 'urine', group: '24-Hour Urine', name: 'Creatinine clearance, Female', reference: '88–128 mL/min', si: '88–128 mL/min' },
  { category: 'urine', group: '24-Hour Urine', name: 'Albumin-to-creatinine ratio', reference: '< 30 mg/g creatinine', si: '< 3.4 mg/mmol' },
  { category: 'urine', group: 'Body Mass Index (BMI)', name: 'Adult Reference Range', reference: '19–25 kg/m²', si: '19–25 kg/m²' },
];
