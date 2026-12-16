import {
  AnalyticsBlockRecord,
  AnalyticsItemRecord,
  CompletedAttemptRecord,
  ExamSessionState,
  LoadedExam,
  Question,
} from '../types/exam';
import { isUnscoredBlock } from './examEngine';
import {
  normalizeDiscipline,
  normalizeSystem,
  normalizeTaskType,
} from './scoreModel';

export type AnalyticsDimension = 'discipline' | 'system';
export type AnalyticsScope = 'completed_blocks' | 'all_answered';
export type CategoryStatus = 'strong' | 'borderline' | 'weak';

export interface QuestionClassification {
  discipline: string;
  system: string;
}

const DISCIPLINE_KEYWORDS: { discipline: string; patterns: RegExp[] }[] = [
  {
    discipline: 'Pharmacology',
    patterns: [
      /\b(mechanism of action|adverse effect|side effect|pharmacokinet|half-life|cytochrome|cyp450|inhibitor|antagonist|agonist|blocker|diuretic|statin|antibiotic|antiretroviral|chemotherap|therapeutic|regimen|infusion|administer|medication|drug|toxicity|overdose|antidote|potassium management|insulin therapy|thiazide|ace inhibitor|beta-blocker|warfarin|heparin)\b/gi,
    ],
  },
  {
    discipline: 'Pathology',
    patterns: [
      /\b(biopsy|histolog|microscop|photomicrograph|neoplasm|carcinoma|sarcoma|adenoma|lymphoma|leukemia|necrosis|infarct|granuloma|amyloid|fibrosis|metaplasia|dysplasia|birefringent|crystals|tophi|erosions|hyperplasia|atrophy|ischemia|thrombus|embolus|atherosclero|vasculitis|glomeruloneph|cirrhosis|pathognomonic)\b/gi,
    ],
  },
  {
    discipline: 'Physiology',
    patterns: [
      /\b(starling|hydrostatic|oncotic|permeability|pressure|compliance|resistance|cardiac output|stroke volume|preload|afterload|ventilation|perfusion|a-a gradient|acid-base|anion gap|osmolarity|clearance|gfr|renin|aldosterone|action potential|depolarization|receptor|feedback|homeostasis|light's criteria|transudate|exudate|pathophysiologic mechanism)\b/gi,
    ],
  },
  {
    discipline: 'Microbiology',
    patterns: [
      /\b(gram-positive|gram-negative|bacteria|virus|fungal|parasite|spirochete|staphylococcus|streptococcus|pseudomonas|escherichia|mycobacterium|candida|aspergillus|hiv|hepatitis|herpes|pneumonia|meningitis|sepsis|endocarditis|culture|catalase|coagulase|oxidase|virulence|exotoxin|endotoxin)\b/gi,
    ],
  },
  {
    discipline: 'Immunology',
    patterns: [
      /\b(antibody|immunoglobulin|igg|igm|ige|iga|complement|cytokine|interleukin|t-cell|b-cell|macrophage|neutrophil|hypersensitivity|autoimmune|anaphylaxis|transplant|rejection|mhc|hla|immunodeficiency|vaccine|lupus|rheumatoid)\b/gi,
    ],
  },
  {
    discipline: 'Biochemistry & Genetics',
    patterns: [
      /\b(enzyme|mutation|autosomal|x-linked|chromosome|codon|transcription|translation|dna|rna|atp|glycolysis|gluconeogenesis|krebs|urea cycle|lipid|amino acid|vitamin|deficiency|cofactor|mitochondri|lysosomal|collagen|karyotype)\b/gi,
    ],
  },
  {
    discipline: 'Anatomy & Embryology',
    patterns: [
      /\b(nerve|artery|vein|plexus|foramen|ligament|muscle|innervation|dermatome|branchial|pharyngeal|neural crest|mesoderm|endoderm|ectoderm|aortic arch|tract|lesion|cranial nerve|herniation)\b/gi,
    ],
  },
  {
    discipline: 'Behavioral & Biostatistics',
    patterns: [
      /\b(sensitivity|specificity|predictive value|odds ratio|relative risk|p-value|confidence interval|cohort|case-control|randomized|bias|confounding|informed consent|confidentiality|autonomy|capacity|ethics|screening|prevalence|incidence)\b/gi,
    ],
  },
];

const SYSTEM_KEYWORDS: { system: string; patterns: RegExp[] }[] = [
  {
    system: 'Cardiovascular',
    patterns: [
      /\b(heart|cardiac|myocardial|coronary|aortic|mitral|tricuspid|murmur|ecg|ekg|arrhythmia|hypertension|pericard|endocard|angina|valvular|ejection fraction|jugular venous)\b/gi,
    ],
  },
  {
    system: 'Pulmonary & Critical Care',
    patterns: [
      /\b(lung|pulmonary|pleural|thoracentesis|pneumonia|asthma|copd|dyspnea|bronch|alveol|pneumothorax|effusion|chest radiograph|respirat|hypoxemia|trachea|emphysema)\b/gi,
    ],
  },
  {
    system: 'Endocrine & Metabolic',
    patterns: [
      /\b(diabetes|ketoacidosis|insulin|thyroid|tsh|cortisol|adrenal|pituitary|parathyroid|calcium|glucose|hba1c|cushing|addison|pheochromocytoma|acromegaly|hormone)\b/gi,
    ],
  },
  {
    system: 'Renal & Urinary',
    patterns: [
      /\b(kidney|renal|glomerul|nephrot|nephrit|creatinine|bun|urinalysis|electrolyte|sodium|potassium|acidosis|alkalosis|tubular|bladder|ureter|dialysis|diuretic)\b/gi,
    ],
  },
  {
    system: 'Gastrointestinal',
    patterns: [
      /\b(liver|hepatic|biliary|pancrea|gastric|esophag|intestin|colon|bowel|cirrhosis|bilirubin|ast|alt|amylase|lipase|ulcer|crohn|colitis|jaundice|ascites)\b/gi,
    ],
  },
  {
    system: 'Musculoskeletal & Rheumatology',
    patterns: [
      /\b(joint|arthritis|gout|urate|synovial|bone|fracture|osteopor|muscle|tendon|cartilage|rheumatoid|lupus|vasculitis|metacarpophalangeal|metatarsophalangeal|tophi|myopathy)\b/gi,
    ],
  },
  {
    system: 'Hematology & Oncology',
    patterns: [
      /\b(anemia|hemoglobin|platelet|coagulation|leukemia|lymphoma|myeloma|hemolysis|thrombocytopenia|neutropenia|mcv|reticulocyte|ferritin|warfarin|heparin|bleeding|malignancy)\b/gi,
    ],
  },
  {
    system: 'Neurology & Psychiatry',
    patterns: [
      /\b(brain|cerebral|stroke|seizure|meningitis|csf|cranial nerve|neuropath|spinal cord|dementia|parkinson|multiple sclerosis|headache|depression|schizophrenia|bipolar|anxiety|delirium)\b/gi,
    ],
  },
  {
    system: 'Reproductive',
    patterns: [
      /\b(pregnan|fetal|placenta|ovarian|uterine|cervical|breast|testicular|prostate|menstrual|estrogen|progesterone|preeclampsia|contraception)\b/gi,
    ],
  },
];

function scorePatterns(text: string, patterns: RegExp[]): number {
  let score = 0;
  for (const pattern of patterns) {
    const matches = text.match(pattern);
    if (matches) score += matches.length;
  }
  return score;
}

/**
 * Determines canonical USMLE Discipline and Organ System for any question.
 * Uses explicit JSON metadata when present, and falls back to deterministic
 * clinical keyword scoring for local nbme_bank/ JSON files without category fields.
 */
export function classifyQuestion(question: Question): QuestionClassification {
  const explicitDisciplineRaw =
    question.tags?.discipline ||
    question.discipline ||
    question.category ||
    question.subject;
  const explicitSystemRaw = question.tags?.system || question.system;

  const corpus = [
    question.educational_objective || '',
    question.topic || '',
    question.stem || '',
    question.explanation || '',
  ].join(' ');

  let discipline: string;
  if (explicitDisciplineRaw && explicitDisciplineRaw.trim().length > 0) {
    discipline = normalizeDiscipline(explicitDisciplineRaw);
  } else {
    let bestDiscipline = 'Pathology';
    let bestScore = 0;
    for (const bucket of DISCIPLINE_KEYWORDS) {
      const s = scorePatterns(corpus, bucket.patterns);
      if (s > bestScore) {
        bestScore = s;
        bestDiscipline = bucket.discipline;
      }
    }
    discipline = normalizeDiscipline(bestScore > 0 ? bestDiscipline : '');
  }

  let system: string;
  if (explicitSystemRaw && explicitSystemRaw.trim().length > 0) {
    system = normalizeSystem(explicitSystemRaw);
  } else {
    let bestSystem = 'General Principles';
    let bestScore = 0;
    for (const bucket of SYSTEM_KEYWORDS) {
      const s = scorePatterns(corpus, bucket.patterns);
      if (s > bestScore) {
        bestScore = s;
        bestSystem = bucket.system;
      }
    }
    system = normalizeSystem(bestScore > 0 ? bestSystem : '');
  }

  return { discipline, system };
}

/** True once the whole exam is over (not during a mid-exam review of completed blocks). */
export function isExamFinished(session: ExamSessionState): boolean {
  return (
    session.phase === 'summary' ||
    (session.phase === 'review' && !session.midReview)
  );
}

function buildStemPreview(stem: string): string {
  const singleLine = stem
    .replace(/\|[^\n]*\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (singleLine.length <= 130) return singleLine;
  return `${singleLine.slice(0, 127).trimEnd()}...`;
}

/**
 * Converts a live ExamSessionState + LoadedExam into a self-contained CompletedAttemptRecord
 * suitable for localStorage persistence and cross-exam performance analytics.
 */
export function buildAttemptSnapshot(
  exam: LoadedExam,
  session: ExamSessionState
): CompletedAttemptRecord {
  const qMap = new Map(exam.questions.map((q) => [q.id, q]));
  const items: AnalyticsItemRecord[] = [];
  const blocks: AnalyticsBlockRecord[] = [];

  for (const blk of session.blocks) {
    let answered = 0;
    let correct = 0;
    let incorrect = 0;
    // Blocks never started (exam ended early) are left out of scoring rather
    // than counted as all-wrong, so the report reflects what was attempted.
    const isBlockCompleted =
      blk.status === 'completed' ||
      (isExamFinished(session) && !isUnscoredBlock(blk, session.answers));

    blk.questionIds.forEach((qid, itemIdx) => {
      const q = qMap.get(qid);
      if (!q) return;
      const { discipline, system } = classifyQuestion(q);
      const userAnswer = session.answers[qid];
      const isAnswered = Boolean(userAnswer);
      const isCorrect =
        isAnswered &&
        userAnswer.toUpperCase() === q.correct_answer.toUpperCase();

      if (isAnswered) {
        answered++;
        if (isCorrect) correct++;
        else incorrect++;
      }

      items.push({
        questionId: q.id,
        blockIndex: blk.blockIndex,
        itemIndex: itemIdx,
        sectionNumber: q.section_number,
        itemNumber: q.item_number,
        discipline,
        system,
        topic: q.tags?.topic || q.topic,
        userAnswer,
        correctAnswer: q.correct_answer,
        isAnswered,
        isCorrect,
        blockCompleted: isBlockCompleted,
        stemPreview: buildStemPreview(q.stem),
        educationalObjective: q.educational_objective || '',
        taskType: normalizeTaskType(q.tags?.task_type),
        testedConcept: q.tags?.tested_concept,
        ankingSearch: q.tags?.anking_search,
        videoUrl: q.tags?.video?.url,
        videoTitle: q.tags?.video?.title,
        secondsSpent: session.questionSeconds?.[qid],
        firstAnswer: session.firstAnswers?.[qid],
      });
    });

    blocks.push({
      blockIndex: blk.blockIndex,
      status: isBlockCompleted ? 'completed' : blk.status,
      totalQuestions: blk.questionIds.length,
      answered,
      correct,
      incorrect,
      elapsedSeconds: blk.elapsedSeconds,
      overtimeSeconds: blk.overtimeSeconds,
      completedAt: blk.completedAt,
    });
  }

  return {
    attemptId: `${exam.exam_id}:${session.startedAt}`,
    examId: exam.exam_id,
    examTitle: exam.title,
    startedAt: session.startedAt,
    updatedAt: session.updatedAt,
    completedAt: session.completedAt,
    examMode: session.config.examMode,
    blocks,
    items,
  };
}

export interface CategoryExamBreakdown {
  examId: string;
  examTitle: string;
  correct: number;
  incorrect: number;
  total: number;
  accuracy: number;
}

export interface CategoryBlockBreakdown {
  attemptId: string;
  examId: string;
  examTitle: string;
  blockIndex: number;
  correct: number;
  incorrect: number;
  total: number;
  accuracy: number;
}

export interface CategoryPerformance {
  name: string;
  correct: number;
  incorrect: number;
  unanswered: number;
  evaluated: number; // items included in accuracy denominator
  accuracy: number; // 0-100
  status: CategoryStatus;
  examBreakdown: CategoryExamBreakdown[];
  blockBreakdown: CategoryBlockBreakdown[];
}

export interface BlockPerformancePoint {
  attemptId: string;
  examId: string;
  examTitle: string;
  blockIndex: number;
  label: string;
  accuracy: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  totalQuestions: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  completed: boolean;
  weakestCategory: string | null;
  timestamp: number;
}

export interface ExamPerformanceRow {
  examId: string;
  examTitle: string;
  attemptsCount: number;
  completedBlocks: number;
  totalBlocks: number;
  correct: number;
  incorrect: number;
  evaluated: number;
  accuracy: number;
  totalOvertimeSeconds: number;
  weakestCategory: string | null;
}

export interface WeakAreaDiagnostic {
  category: string;
  accuracy: number;
  incorrectCount: number;
  evaluatedCount: number;
  missRate: number;
  affectedExams: { examId: string; examTitle: string; misses: number }[];
  affectedBlocks: {
    examId: string;
    examTitle: string;
    blockIndex: number;
    misses: number;
    total: number;
  }[];
  priority: 'high' | 'moderate';
}

export interface MissedQuestionDetail {
  attemptId: string;
  examId: string;
  examTitle: string;
  blockIndex: number;
  itemIndex: number;
  sectionNumber: number;
  itemNumber: number;
  questionId: string;
  discipline: string;
  system: string;
  topic?: string;
  userAnswer?: string;
  correctAnswer: string;
  stemPreview: string;
  educationalObjective: string;
  canReviewInPortal: boolean;
}

export interface AnalyticsDashboardData {
  availableExams: { examId: string; examTitle: string }[];
  kpis: {
    overallAccuracy: number;
    totalEvaluated: number;
    totalCorrect: number;
    totalIncorrect: number;
    totalUnanswered: number;
    completedBlocksCount: number;
    examsEvaluatedCount: number;
    avgSecondsPerItem: number;
    totalOvertimeSeconds: number;
  };
  categoryBreakdown: CategoryPerformance[];
  blockSeries: BlockPerformancePoint[];
  examBreakdown: ExamPerformanceRow[];
  weakAreas: WeakAreaDiagnostic[];
  missedItems: MissedQuestionDetail[];
}

export interface AnalyticsFilterOptions {
  examId: string | 'all';
  dimension: AnalyticsDimension;
  scope: AnalyticsScope;
}

export function getCategoryStatus(accuracy: number): CategoryStatus {
  if (accuracy >= 75) return 'strong';
  if (accuracy >= 60) return 'borderline';
  return 'weak';
}

/**
 * Pure analytics aggregator combining live ExamSessionStates (for loaded exams)
 * and persisted CompletedAttemptRecords (from previous attempts or previously loaded local exams).
 */
export function computeAnalyticsDashboard(
  loadedExams: LoadedExam[],
  activeSessions: ExamSessionState[],
  persistedHistory: CompletedAttemptRecord[],
  filter: AnalyticsFilterOptions
): AnalyticsDashboardData {
  const examMap = new Map(loadedExams.map((e) => [e.exam_id, e]));
  const activeSessionByExam = new Map(activeSessions.map((s) => [s.examId, s]));

  // Merge persisted history + live sessions deduplicated by attemptId (live session wins on match)
  const mergedMap = new Map<string, CompletedAttemptRecord>();
  for (const rec of persistedHistory) {
    mergedMap.set(rec.attemptId, rec);
  }
  for (const sess of activeSessions) {
    const exam = examMap.get(sess.examId);
    if (!exam) continue;
    const snap = buildAttemptSnapshot(exam, sess);
    mergedMap.set(snap.attemptId, snap);
  }

  const allAttempts = Array.from(mergedMap.values()).sort(
    (a, b) => a.startedAt - b.startedAt
  );

  // Build available exam filter list from all attempts that have at least 1 answered or completed block
  const availableExamMap = new Map<string, string>();
  for (const attempt of allAttempts) {
    const hasData =
      attempt.items.some((i) => i.isAnswered || i.blockCompleted) ||
      attempt.blocks.some((b) => b.status === 'completed');
    if (hasData) {
      availableExamMap.set(attempt.examId, attempt.examTitle);
    }
  }
  const availableExams = Array.from(availableExamMap.entries()).map(
    ([examId, examTitle]) => ({ examId, examTitle })
  );

  const scopedAttempts =
    filter.examId === 'all'
      ? allAttempts
      : allAttempts.filter((a) => a.examId === filter.examId);

  let totalEvaluated = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalUnanswered = 0;
  let completedBlocksCount = 0;
  let totalElapsedSeconds = 0;
  let totalTimedItems = 0;
  let totalOvertimeSeconds = 0;

  const examsWithEvaluatedItems = new Set<string>();

  type CatAccum = {
    name: string;
    correct: number;
    incorrect: number;
    unanswered: number;
    evaluated: number;
    byExam: Map<string, CategoryExamBreakdown>;
    byBlock: Map<string, CategoryBlockBreakdown>;
  };
  const categoryMap = new Map<string, CatAccum>();

  const blockSeries: BlockPerformancePoint[] = [];
  const examAccumMap = new Map<
    string,
    {
      examId: string;
      examTitle: string;
      attemptIds: Set<string>;
      completedBlocks: number;
      totalBlocks: number;
      correct: number;
      incorrect: number;
      evaluated: number;
      totalOvertimeSeconds: number;
      categoryMisses: Map<string, { misses: number; evaluated: number }>;
    }
  >();

  const missedItems: MissedQuestionDetail[] = [];

  const getCategoryKey = (item: AnalyticsItemRecord) =>
    filter.dimension === 'discipline' ? item.discipline : item.system;

  for (const attempt of scopedAttempts) {
    const activeSess = activeSessionByExam.get(attempt.examId);
    const canJumpToActive =
      Boolean(examMap.has(attempt.examId)) &&
      Boolean(activeSess) &&
      activeSess!.startedAt === attempt.startedAt;

    // Track per-block stats
    for (const blk of attempt.blocks) {
      const blkItems = attempt.items.filter(
        (it) => it.blockIndex === blk.blockIndex
      );
      const isCompleted = blk.status === 'completed';

      const relevantBlockItems =
        filter.scope === 'completed_blocks'
          ? isCompleted
            ? blkItems
            : []
          : blkItems.filter((it) => it.isAnswered || isCompleted);

      if (relevantBlockItems.length === 0) continue;

      if (isCompleted) {
        completedBlocksCount++;
      }

      totalElapsedSeconds += blk.elapsedSeconds;
      totalTimedItems += relevantBlockItems.length;
      totalOvertimeSeconds += blk.overtimeSeconds;

      let blkCorrect = 0;
      let blkIncorrect = 0;
      let blkUnanswered = 0;
      const blkCatMisses = new Map<string, number>();

      // Ensure exam accumulator exists
      let examAccum = examAccumMap.get(attempt.examId);
      if (!examAccum) {
        examAccum = {
          examId: attempt.examId,
          examTitle: attempt.examTitle,
          attemptIds: new Set(),
          completedBlocks: 0,
          totalBlocks: 0,
          correct: 0,
          incorrect: 0,
          evaluated: 0,
          totalOvertimeSeconds: 0,
          categoryMisses: new Map(),
        };
        examAccumMap.set(attempt.examId, examAccum);
      }
      examAccum.attemptIds.add(attempt.attemptId);
      examAccum.totalBlocks += 1;
      if (isCompleted) examAccum.completedBlocks += 1;
      examAccum.totalOvertimeSeconds += blk.overtimeSeconds;

      for (const item of relevantBlockItems) {
        const catName = getCategoryKey(item);
        const isCorrect = item.isCorrect;
        const isUnanswered = !item.isAnswered;
        const isMiss = !isCorrect; // incorrect or unanswered in completed block

        totalEvaluated++;
        examsWithEvaluatedItems.add(attempt.examId);

        if (isCorrect) {
          totalCorrect++;
          blkCorrect++;
          examAccum.correct++;
        } else if (isUnanswered) {
          totalUnanswered++;
          totalIncorrect++; // counts against score as missed item
          blkUnanswered++;
          blkIncorrect++;
          examAccum.incorrect++;
        } else {
          totalIncorrect++;
          blkIncorrect++;
          examAccum.incorrect++;
        }
        examAccum.evaluated++;

        // Update category accumulator
        let cat = categoryMap.get(catName);
        if (!cat) {
          cat = {
            name: catName,
            correct: 0,
            incorrect: 0,
            unanswered: 0,
            evaluated: 0,
            byExam: new Map(),
            byBlock: new Map(),
          };
          categoryMap.set(catName, cat);
        }

        cat.evaluated++;
        if (isCorrect) {
          cat.correct++;
        } else {
          cat.incorrect++;
          if (isUnanswered) cat.unanswered++;
          blkCatMisses.set(catName, (blkCatMisses.get(catName) ?? 0) + 1);
        }

        // Category x Exam breakdown
        let catExam = cat.byExam.get(attempt.examId);
        if (!catExam) {
          catExam = {
            examId: attempt.examId,
            examTitle: attempt.examTitle,
            correct: 0,
            incorrect: 0,
            total: 0,
            accuracy: 0,
          };
          cat.byExam.set(attempt.examId, catExam);
        }
        catExam.total++;
        if (isCorrect) catExam.correct++;
        else catExam.incorrect++;
        catExam.accuracy = Math.round((catExam.correct / catExam.total) * 100);

        // Category x Block breakdown
        const blockKey = `${attempt.attemptId}#b${blk.blockIndex}`;
        let catBlk = cat.byBlock.get(blockKey);
        if (!catBlk) {
          catBlk = {
            attemptId: attempt.attemptId,
            examId: attempt.examId,
            examTitle: attempt.examTitle,
            blockIndex: blk.blockIndex,
            correct: 0,
            incorrect: 0,
            total: 0,
            accuracy: 0,
          };
          cat.byBlock.set(blockKey, catBlk);
        }
        catBlk.total++;
        if (isCorrect) catBlk.correct++;
        else catBlk.incorrect++;
        catBlk.accuracy = Math.round((catBlk.correct / catBlk.total) * 100);

        // Track exam's category misses
        const prevExamCat = examAccum.categoryMisses.get(catName) ?? {
          misses: 0,
          evaluated: 0,
        };
        examAccum.categoryMisses.set(catName, {
          misses: prevExamCat.misses + (isMiss ? 1 : 0),
          evaluated: prevExamCat.evaluated + 1,
        });

        // Record missed question for drill-down
        if (isMiss) {
          missedItems.push({
            attemptId: attempt.attemptId,
            examId: attempt.examId,
            examTitle: attempt.examTitle,
            blockIndex: item.blockIndex,
            itemIndex: item.itemIndex,
            sectionNumber: item.sectionNumber,
            itemNumber: item.itemNumber,
            questionId: item.questionId,
            discipline: item.discipline,
            system: item.system,
            topic: item.topic,
            userAnswer: item.userAnswer,
            correctAnswer: item.correctAnswer,
            stemPreview: item.stemPreview,
            educationalObjective: item.educationalObjective,
            canReviewInPortal: canJumpToActive && isCompleted,
          });
        }
      }

      // Weakest category inside this block
      let weakestBlockCat: string | null = null;
      let maxBlkMisses = 0;
      for (const [cName, mCount] of blkCatMisses.entries()) {
        if (mCount > maxBlkMisses) {
          maxBlkMisses = mCount;
          weakestBlockCat = cName;
        }
      }

      const blkTotalEval = relevantBlockItems.length;
      blockSeries.push({
        attemptId: attempt.attemptId,
        examId: attempt.examId,
        examTitle: attempt.examTitle,
        blockIndex: blk.blockIndex,
        label: `${attempt.examTitle.replace(/^NBME\s+/i, '')} · B${blk.blockIndex + 1}`,
        accuracy:
          blkTotalEval > 0 ? Math.round((blkCorrect / blkTotalEval) * 100) : 0,
        correct: blkCorrect,
        incorrect: blkIncorrect,
        unanswered: blkUnanswered,
        totalQuestions: blkTotalEval,
        elapsedSeconds: blk.elapsedSeconds,
        overtimeSeconds: blk.overtimeSeconds,
        completed: isCompleted,
        weakestCategory: weakestBlockCat,
        timestamp: blk.completedAt ?? attempt.updatedAt,
      });
    }
  }

  // Finalize category breakdown (sorted ascending by accuracy so weakest show clearly, then by total)
  const categoryBreakdown: CategoryPerformance[] = Array.from(
    categoryMap.values()
  )
    .map((c) => {
      const accuracy =
        c.evaluated > 0 ? Math.round((c.correct / c.evaluated) * 100) : 0;
      return {
        name: c.name,
        correct: c.correct,
        incorrect: c.incorrect,
        unanswered: c.unanswered,
        evaluated: c.evaluated,
        accuracy,
        status: getCategoryStatus(accuracy),
        examBreakdown: Array.from(c.byExam.values()).sort(
          (a, b) => a.accuracy - b.accuracy || b.incorrect - a.incorrect
        ),
        blockBreakdown: Array.from(c.byBlock.values()).sort(
          (a, b) => a.accuracy - b.accuracy || b.incorrect - a.incorrect
        ),
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.incorrect - a.incorrect);

  // Build Weak Areas diagnostic list (categories with >= 1 incorrect answer and accuracy < 80%, prioritized by accuracy then miss count)
  const weakAreas: WeakAreaDiagnostic[] = categoryBreakdown
    .filter((c) => c.incorrect > 0)
    .map((c) => {
      const missRate =
        c.evaluated > 0 ? Math.round((c.incorrect / c.evaluated) * 100) : 0;
      const affectedExams = c.examBreakdown
        .filter((e) => e.incorrect > 0)
        .map((e) => ({
          examId: e.examId,
          examTitle: e.examTitle,
          misses: e.incorrect,
        }));
      const affectedBlocks = c.blockBreakdown
        .filter((b) => b.incorrect > 0)
        .map((b) => ({
          examId: b.examId,
          examTitle: b.examTitle,
          blockIndex: b.blockIndex,
          misses: b.incorrect,
          total: b.total,
        }));

      return {
        category: c.name,
        accuracy: c.accuracy,
        incorrectCount: c.incorrect,
        evaluatedCount: c.evaluated,
        missRate,
        affectedExams,
        affectedBlocks,
        priority: c.accuracy < 60 ? ('high' as const) : ('moderate' as const),
      };
    })
    .sort(
      (a, b) =>
        a.accuracy - b.accuracy || b.incorrectCount - a.incorrectCount
    );

  // Finalize per-exam breakdown table
  const examBreakdown: ExamPerformanceRow[] = Array.from(
    examAccumMap.values()
  )
    .map((ex) => {
      let weakestCat: string | null = null;
      let highestMissRatio = 0;
      let highestMissCount = 0;
      for (const [cName, stats] of ex.categoryMisses.entries()) {
        if (stats.misses <= 0) continue;
        const ratio = stats.misses / Math.max(1, stats.evaluated);
        if (
          ratio > highestMissRatio ||
          (ratio === highestMissRatio && stats.misses > highestMissCount)
        ) {
          highestMissRatio = ratio;
          highestMissCount = stats.misses;
          weakestCat = cName;
        }
      }
      return {
        examId: ex.examId,
        examTitle: ex.examTitle,
        attemptsCount: ex.attemptIds.size,
        completedBlocks: ex.completedBlocks,
        totalBlocks: ex.totalBlocks,
        correct: ex.correct,
        incorrect: ex.incorrect,
        evaluated: ex.evaluated,
        accuracy:
          ex.evaluated > 0 ? Math.round((ex.correct / ex.evaluated) * 100) : 0,
        totalOvertimeSeconds: ex.totalOvertimeSeconds,
        weakestCategory: weakestCat,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy);

  const overallAccuracy =
    totalEvaluated > 0 ? Math.round((totalCorrect / totalEvaluated) * 100) : 0;
  const avgSecondsPerItem =
    totalTimedItems > 0 ? Math.round(totalElapsedSeconds / totalTimedItems) : 0;

  return {
    availableExams,
    kpis: {
      overallAccuracy,
      totalEvaluated,
      totalCorrect,
      totalIncorrect,
      totalUnanswered,
      completedBlocksCount,
      examsEvaluatedCount: examsWithEvaluatedItems.size,
      avgSecondsPerItem,
      totalOvertimeSeconds,
    },
    categoryBreakdown,
    blockSeries: blockSeries.sort((a, b) => a.timestamp - b.timestamp),
    examBreakdown,
    weakAreas,
    missedItems,
  };
}
