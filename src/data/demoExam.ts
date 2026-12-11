import { LoadedExam, Question } from '../types/exam';

export const DEMO_EXAM_ID = 'nbme_demo';

export const DEMO_QUESTIONS: Question[] = [
  {
    id: 'nbme_demo_s1_q01',
    exam_id: DEMO_EXAM_ID,
    page: 1,
    section_number: 1,
    item_number: 1,
    discipline: 'Pharmacology',
    system: 'Endocrine & Metabolic',
    topic: 'Diabetic Ketoacidosis & Insulin-Electrolyte Therapy',
    stem: `A 24-year-old woman is brought to the emergency department because of a 12-hour history of worsening nausea, diffuse abdominal pain, and deep, rapid breathing. She has type 1 diabetes mellitus and ran out of her basal insulin 2 days ago. Temperature is 37.2°C (99.0°F), pulse is 118/min, respirations are 28/min, and blood pressure is 96/58 mm Hg. Physical examination shows dry mucous membranes and fruity-smelling breath. Laboratory studies show:

| Laboratory Test | Patient Value | Reference Range |
| --- | --- | --- |
| Serum Na+ | 131 mEq/L | 136–146 mEq/L |
| Serum K+ | 5.6 mEq/L | 3.5–5.0 mEq/L |
| Serum Cl- | 96 mEq/L | 95–105 mEq/L |
| Serum HCO3- | 11 mEq/L | 22–28 mEq/L |
| Serum Glucose | 492 mg/dL | 70–99 mg/dL |
| Arterial pH | 7.21 | 7.35–7.45 |
| Arterial PCO2 | 25 mm Hg | 33–45 mm Hg |

Intravenous 0.9% saline and an intravenous insulin infusion are initiated. Which of the following best describes this patient's total body potassium stores prior to initiating therapy, and the most appropriate next step regarding potassium management?`,
    choices: [
      { letter: 'A', text: 'Increased total body potassium; administer intravenous calcium gluconate and sodium polystyrene sulfonate' },
      { letter: 'B', text: 'Normal total body potassium; hold potassium supplementation until serum K+ falls below 3.0 mEq/L' },
      { letter: 'C', text: 'Depleted total body potassium; monitor closely and add KCl once serum K+ falls below 5.2 mEq/L with adequate urine output' },
      { letter: 'D', text: 'Depleted total body potassium; immediately bolus 40 mEq intravenous KCl prior to starting insulin' },
      { letter: 'E', text: 'Increased total body potassium; initiate emergent hemodialysis for refractory hyperkalemia' },
    ],
    correct_answer: 'C',
    explanation: `This patient presents with **diabetic ketoacidosis (DKA)** characterized by hyperglycemia, high anion gap metabolic acidosis (anion gap = 131 - [96 + 11] = 24 mEq/L), Kussmaul respirations, and volume depletion.

Although the presenting serum potassium concentration is elevated (5.6 mEq/L), patients with DKA almost universally have **depleted total body potassium stores**. Insulin deficiency and extracellular hyperosmolarity drive potassium out of cells into the extracellular compartment, while osmotic diuresis causes substantial urinary potassium wasting.

Once intravenous insulin and fluid resuscitation are initiated, potassium shifts rapidly back into cells via insulin-stimulated Na+/K+-ATPase activation and correction of acidosis. Therefore, potassium supplementation should be withheld initially while serum K+ is >5.2 mEq/L, and added promptly to intravenous fluids once serum K+ drops below 5.2 mEq/L and adequate renal function/urine output is confirmed.

| Serum K+ Level in DKA | Recommended Management |
| --- | --- |
| > 5.2 mEq/L | Start insulin; do not add K+ yet; recheck serum K+ every 2 hours |
| 3.3–5.2 mEq/L | Start insulin and add 20–30 mEq KCl per liter of IV fluid |
| < 3.3 mEq/L | Hold insulin; aggressively replete IV KCl until K+ >= 3.3 mEq/L |

**Choices A and E** are incorrect because total body potassium is depleted rather than elevated, and potassium-lowering agents or dialysis would precipitate life-threatening hypokalemia once insulin takes effect. **Choice B** is incorrect because waiting until K+ falls below 3.0 mEq/L risks severe hypokalemia and ventricular arrhythmias. **Choice D** is incorrect because administering potassium while serum K+ is 5.6 mEq/L risks acute cardiac toxicity.`,
    educational_objective:
      'Patients with diabetic ketoacidosis have markedly depleted total body potassium stores despite normal or elevated presenting serum potassium levels due to transcellular shifts. Insulin therapy drives potassium intracellularly, requiring serial monitoring and timely IV potassium replacement once serum K+ falls below 5.2 mEq/L.',
  },
  {
    id: 'nbme_demo_s1_q02',
    exam_id: DEMO_EXAM_ID,
    page: 2,
    section_number: 1,
    item_number: 2,
    discipline: 'Pathology',
    system: 'Musculoskeletal & Rheumatology',
    topic: 'Crystal-Induced Arthropathies',
    stem: `A 60-year-old man comes to the physician because of a 3-day history of severe pain, warmth, and swelling in his right hand and first metatarsophalangeal joint. He has had four similar episodes over the past 5 years that resolved within 10 days. Medical history is significant for hypertension treated with hydrochlorothiazide and stage 3 chronic kidney disease. Temperature is 37.8°C (100.0°F), pulse is 88/min, and blood pressure is 144/86 mm Hg. Examination shows firm, nontender subcutaneous nodules over the extensor surface of the elbows and marked erythema and tenderness over the second metacarpophalangeal joint of the right hand. A radiograph of the right hand and a compensated polarized light photomicrograph of aspirated synovial fluid are shown above.

Which of the following is the primary chemical constituent of the crystals shown in the synovial fluid?`,
    choices: [
      { letter: 'A', text: 'Calcium apatite' },
      { letter: 'B', text: 'Calcium oxalate' },
      { letter: 'C', text: 'Calcium pyrophosphate dihydrate' },
      { letter: 'D', text: 'Cholesterol monohydrate' },
      { letter: 'E', text: 'Cystine' },
      { letter: 'F', text: 'Monosodium urate' },
    ],
    correct_answer: 'F',
    explanation: `This patient has **chronic tophaceous gout**, exacerbated by thiazide diuretic therapy (hydrochlorothiazide decreases renal uric acid excretion) and chronic kidney disease.

The hand radiograph demonstrates classic juxta-articular **punched-out lytic erosions with overhanging sclerotic edges** (Martel's sign) and adjacent soft-tissue swelling. Compensated polarized light microscopy of the synovial fluid confirms the diagnosis by revealing **needle-shaped, strongly negatively birefringent** crystals (appearing yellow when oriented parallel to the slow axis of the red compensator and blue when perpendicular) phagocytosed within neutrophils. These are pathognomonic for **monosodium urate** crystals.

| Arthropathy | Crystal Shape | Polarized Light Birefringence |
| --- | --- | --- |
| Gout (Monosodium urate) | Needle-shaped | Strongly negatively birefringent (yellow parallel) |
| Pseudogout (CPPD) | Rhomboid-shaped | Weakly positively birefringent (blue parallel) |
| Basic calcium phosphate | Submicroscopic clumps | Non-birefringent (requires Alizarin red stain) |

**Choice C (Calcium pyrophosphate dihydrate)** causes pseudogout, which presents with rhomboid-shaped, weakly positively birefringent crystals and linear chondrocalcinosis on radiographs. **Choices A, B, D, and E** do not produce needle-shaped negatively birefringent intracellular crystals or subcutaneous tophi.`,
    educational_objective:
      'Gouty arthritis is caused by deposition of needle-shaped, negatively birefringent monosodium urate crystals within joints and soft tissues (tophi). Radiographs in chronic gout classically show juxta-articular punched-out erosions with overhanging sclerotic edges.',
    images: [
      {
        file: '/src/assets/images/demo_gout_hand_xray_1796943788873.jpg',
        label: 'Right hand radiograph (AP view)',
      },
      {
        file: '/src/assets/images/demo_urate_crystals_micrograph_1796943787237.jpg',
        label: 'Synovial fluid polarized photomicrograph',
      },
    ],
  },
  {
    id: 'nbme_demo_s1_q03',
    exam_id: DEMO_EXAM_ID,
    page: 3,
    section_number: 1,
    item_number: 3,
    discipline: 'Physiology',
    system: 'Pulmonary & Critical Care',
    topic: 'Pleural Fluid Starling Dynamics & Light Criteria',
    stem: `A 58-year-old man comes to the emergency department because of a 5-day history of progressive dyspnea on exertion, dry cough, and right-sided pleuritic chest pain. He was diagnosed with community-acquired pneumonia 10 days ago and completed a partial course of oral azithromycin. Temperature is 38.3°C (100.9°F), pulse is 102/min, respirations are 22/min, and blood pressure is 128/76 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 93%. Physical examination reveals dullness to percussion, decreased tactile fremitus, and diminished breath sounds over the right lower lung field. A posterior-anterior chest radiograph is shown above. Diagnostic thoracentesis yields cloudy straw-colored fluid with the following characteristics:

| Parameter | Pleural Fluid | Concurrent Serum |
| --- | --- | --- |
| Total Protein | 4.6 g/dL | 6.8 g/dL |
| Lactate Dehydrogenase (LDH) | 410 U/L | 240 U/L (ULN: 220 U/L) |
| Glucose | 48 mg/dL | 106 mg/dL |
| pH | 7.18 | — |
| WBC Count | 18,400/mm³ (86% PMNs) | — |

Based on these findings, which of the following is the primary pathophysiologic mechanism responsible for this patient's pleural fluid accumulation?`,
    choices: [
      { letter: 'A', text: 'Decreased plasma oncotic pressure from hypoalbuminemia' },
      { letter: 'B', text: 'Elevated pulmonary capillary hydrostatic pressure' },
      { letter: 'C', text: 'Increased pleural capillary permeability secondary to local inflammation' },
      { letter: 'D', text: 'Impaired thoracic duct lymphatic drainage into the left subclavian vein' },
      { letter: 'E', text: 'Transdiaphragmatic movement of ascitic fluid through diaphragmatic defects' },
    ],
    correct_answer: 'C',
    explanation: `The chest radiograph reveals a moderate right-sided pleural effusion with blunting of the right costophrenic angle and a classic upward-concave meniscus sign. Applying **Light's criteria** classifies this fluid as an **exudate** because all three thresholds are exceeded:

- Pleural fluid protein / serum protein = 4.6 / 6.8 = **0.68** (exudate if > 0.5)
- Pleural fluid LDH / serum LDH = 410 / 240 = **1.71** (exudate if > 0.6)
- Pleural fluid LDH = **410 U/L** (> two-thirds of the serum upper limit of normal, 147 U/L)

Furthermore, the low pleural fluid pH (< 7.20), low glucose (< 60 mg/dL), and neutrophilic predominance in the setting of recent pneumonia indicate a **complicated parapneumonic effusion**, which arises from **increased capillary permeability** of the inflamed pleura allowing protein-rich fluid and leukocytes to leak into the pleural space.

**Choices A, B, and E** describe mechanisms of **transudative** pleural effusions (nephrotic syndrome/cirrhosis, heart failure, and hepatic hydrothorax), which have low protein ratios (< 0.5) and low LDH. **Choice D** describes a chylothorax, which classically yields milky-white fluid with markedly elevated triglycerides (> 110 mg/dL) and lymphocytic predominance.`,
    educational_objective:
      'Exudative pleural effusions (defined by Light’s criteria: pleural/serum protein > 0.5, pleural/serum LDH > 0.6, or pleural LDH > 2/3 upper limit of normal) result from increased capillary permeability due to local inflammation or malignancy. Complicated parapneumonic effusions additionally demonstrate pH < 7.20 and glucose < 60 mg/dL and require tube thoracostomy drainage.',
    images: [
      {
        file: '/src/assets/images/demo_chest_xray_effusion_1796943788508.jpg',
        label: 'Chest radiograph (PA view)',
      },
    ],
  },
];

export const DEMO_EXAM: LoadedExam = {
  exam_id: DEMO_EXAM_ID,
  title: 'NBME Clinical Sciences Demo Exam',
  source: 'demo',
  questions: DEMO_QUESTIONS,
  sections: [1],
};
