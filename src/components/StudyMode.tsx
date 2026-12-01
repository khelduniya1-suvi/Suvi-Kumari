import React, { useState } from 'react';
import {
  BookOpen,
  HelpCircle,
  Sparkles,
  CheckCircle2,
  XCircle,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  Award,
  Flame,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { StudyQuestion, StudyProgress } from '../types';

export const initialStudyQuestions: StudyQuestion[] = [
  // Subject 1: Quantitative Aptitude / SSC Maths
  {
    id: 'sq_math_1',
    subject: 'SSC Maths / Quantitative Aptitude',
    topic: 'Percentage & Price-Consumption',
    question: 'If the price of sugar increases by 25%, by what percentage must consumption be decreased so that the expenditure remains the same?',
    options: ['15%', '20%', '25%', '33.33%'],
    correctIndex: 1,
    hint: 'If price rises by a/b (25% = 1/4), consumption must decrease by a/(a+b) = 1/(1+4) = 1/5.',
    explanation: 'Let original price = 100, new price = 125. To keep expenditure 100, consumption must decrease by (25 / 125) × 100 = 1/5 × 100 = 20%.',
  },
  {
    id: 'sq_math_2',
    subject: 'SSC Maths / Quantitative Aptitude',
    topic: 'Successive Percentage',
    question: 'A shopkeeper offers two successive discounts of 20% and 10%. What is the equivalent single discount?',
    options: ['30%', '28%', '25%', '26%'],
    correctIndex: 1,
    hint: 'Net discount formula: D = d1 + d2 - (d1 × d2)/100.',
    explanation: 'D = 20 + 10 - (20 × 10)/100 = 30 - 2 = 28% net discount.',
  },
  {
    id: 'sq_math_3',
    subject: 'SSC Maths / Quantitative Aptitude',
    topic: 'Speed Maths & Fractions',
    question: 'What is the fraction 1/7 expressed as a percentage?',
    options: ['12.5%', '14.28%', '16.66%', '11.11%'],
    correctIndex: 1,
    hint: '1/7 = 100/7 = 14 + 2/7%.',
    explanation: '1/7 = 14.28% (or 14 2/7%). Similarly, 1/6 = 16.66% and 1/8 = 12.5%.',
  },

  // Subject 2: General Science & Technology
  {
    id: 'sq_sci_1',
    subject: 'General Science & Technology',
    topic: 'Physics & Optics',
    question: 'Which type of lens is used to correct Myopia (short-sightedness)?',
    options: ['Convex lens', 'Concave lens', 'Bifocal lens', 'Cylindrical lens'],
    correctIndex: 1,
    hint: 'Myopia causes light to focus in front of the retina. A diverging lens spreads light rays slightly.',
    explanation: 'A Concave lens (diverging lens) is used to correct Myopia. A Convex lens is used for Hypermetropia (far-sightedness).',
  },
  {
    id: 'sq_sci_2',
    subject: 'General Science & Technology',
    topic: 'Artificial Intelligence & Computing',
    question: 'What does the "T" stand for in modern AI "GPT" models?',
    options: ['Translator', 'Transformer', 'Tensor', 'Tokenizer'],
    correctIndex: 1,
    hint: 'It refers to the neural network architecture introduced by Google researchers in the paper "Attention Is All You Need" (2017).',
    explanation: 'GPT stands for "Generative Pre-trained Transformer". The Transformer architecture relies heavily on multi-head self-attention mechanisms.',
  },

  // Subject 3: Indian Polity & History
  {
    id: 'sq_pol_1',
    subject: 'Indian Polity & History',
    topic: 'Constitution of India',
    question: 'Which Article of the Indian Constitution is known as the "Heart and Soul of the Constitution" by Dr. B.R. Ambedkar?',
    options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
    correctIndex: 3,
    hint: 'This article provides the right to Constitutional Remedies (Writs in Supreme Court).',
    explanation: 'Article 32 provides the Right to Constitutional Remedies, allowing citizens to approach the Supreme Court directly for enforcement of Fundamental Rights.',
  },

  // Subject 4: English & Reasoning
  {
    id: 'sq_eng_1',
    subject: 'English Vocabulary & Reasoning',
    topic: 'Idioms & Phrases',
    question: 'What is the meaning of the idiom: "To burn the midnight oil"?',
    options: ['To waste electricity', 'To work or study late into the night', 'To be very angry', 'To start a fire'],
    correctIndex: 1,
    hint: 'It refers to scholars using oil lamps to read throughout the night.',
    explanation: '"To burn the midnight oil" means to study or work hard late into the night.',
  },
];

interface StudyModeProps {
  progress: StudyProgress;
  onUpdateProgress: (newProgress: StudyProgress) => void;
  onAskSuvi: (questionText: string) => void;
  ownerTitle?: string;
}

export const StudyMode: React.FC<StudyModeProps> = ({
  progress,
  onUpdateProgress,
  onAskSuvi,
  ownerTitle = 'Boss',
}) => {
  const subjects = [
    'All Subjects',
    'SSC Maths / Quantitative Aptitude',
    'General Science & Technology',
    'Indian Polity & History',
    'English Vocabulary & Reasoning',
  ];

  const [selectedSubject, setSelectedSubject] = useState<string>(
    progress.selectedSubject || 'All Subjects'
  );

  const filteredQuestions =
    selectedSubject === 'All Subjects'
      ? initialStudyQuestions
      : initialStudyQuestions.filter((q) => q.subject === selectedSubject);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);

  const currentQ = filteredQuestions[currentIndex] || filteredQuestions[0];

  const handleSelectOption = (idx: number) => {
    if (isAnswerSubmitted) return;
    setSelectedOption(idx);
  };

  const handleSubmitAnswer = () => {
    if (selectedOption === null || isAnswerSubmitted) return;

    setIsAnswerSubmitted(true);
    setShowExplanation(true);

    const isCorrect = selectedOption === currentQ.correctIndex;
    const newAttempted = progress.totalAttempted + 1;
    const newCorrect = isCorrect ? progress.correctCount + 1 : progress.correctCount;

    onUpdateProgress({
      ...progress,
      totalAttempted: newAttempted,
      correctCount: newCorrect,
      selectedSubject,
      lastStudiedDate: new Date().toISOString().split('T')[0],
    });
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setShowHint(false);
    setShowExplanation(false);
    setIsAnswerSubmitted(false);
    setCurrentIndex((prev) => (prev + 1) % filteredQuestions.length);
  };

  const handleAskSuviExplanation = () => {
    const prompt = `Suvi, please explain this study question in simple terms with tricks: "${currentQ.question}" (Topic: ${currentQ.topic})`;
    onAskSuvi(prompt);
  };

  return (
    <div className="space-y-5" id="suvi-study-mode-container">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-950/70 via-slate-900 to-slate-950 rounded-3xl p-4 sm:p-6 border border-emerald-500/30 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono font-semibold uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Suvi Study Mode // Interactive Preparation</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Study Session with Suvi 📚
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            SSC Maths, Science, General Awareness & Reasoning with step-by-step hints and AI explanations.
          </p>
        </div>

        {/* Progress Badges */}
        <div className="flex items-center gap-3 bg-slate-950/80 p-2.5 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold px-2">
            <Flame className="w-4 h-4 text-amber-400 animate-pulse" />
            <span>{progress.streakDays} Day Streak</span>
          </div>
          <div className="h-6 w-px bg-slate-800" />
          <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-semibold px-2">
            <Award className="w-4 h-4 text-emerald-400" />
            <span>
              {progress.totalAttempted > 0
                ? `${Math.round((progress.correctCount / progress.totalAttempted) * 100)}% Acc`
                : '100% Acc'}
            </span>
          </div>
        </div>
      </div>

      {/* Subject Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {subjects.map((subj) => (
          <button
            key={subj}
            onClick={() => {
              setSelectedSubject(subj);
              setCurrentIndex(0);
              setSelectedOption(null);
              setShowHint(false);
              setShowExplanation(false);
              setIsAnswerSubmitted(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
              selectedSubject === subj
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md font-bold'
                : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
            }`}
          >
            {subj}
          </button>
        ))}
      </div>

      {/* Question Card */}
      {currentQ ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xl space-y-5">
          {/* Question Metadata */}
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[11px] border border-emerald-500/30">
                {currentQ.subject}
              </span>
              <span className="text-slate-400 font-medium">Topic: {currentQ.topic}</span>
            </div>
            <span className="text-slate-500 font-mono text-xs">
              Q {currentIndex + 1} of {filteredQuestions.length}
            </span>
          </div>

          {/* Question Text */}
          <div className="text-base sm:text-lg font-semibold text-white leading-relaxed">
            {currentQ.question}
          </div>

          {/* Options List */}
          <div className="space-y-2.5">
            {currentQ.options.map((opt, idx) => {
              let optStyle = 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700';

              if (selectedOption === idx) {
                optStyle = 'bg-cyan-950/40 border-cyan-400 text-cyan-200 shadow-sm';
              }

              if (isAnswerSubmitted) {
                if (idx === currentQ.correctIndex) {
                  optStyle = 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-semibold shadow-emerald-950/40';
                } else if (selectedOption === idx) {
                  optStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                } else {
                  optStyle = 'bg-slate-950/40 border-slate-900 text-slate-500 opacity-60';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelectOption(idx)}
                  disabled={isAnswerSubmitted}
                  className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between text-xs sm:text-sm ${optStyle}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-slate-800 flex items-center justify-center font-mono text-xs text-slate-300 font-semibold flex-shrink-0">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </div>

                  {isAnswerSubmitted && idx === currentQ.correctIndex && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                  )}
                  {isAnswerSubmitted && selectedOption === idx && idx !== currentQ.correctIndex && (
                    <XCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowHint(!showHint)}
                className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
              </button>

              <button
                onClick={handleAskSuviExplanation}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask Suvi in Chat</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!isAnswerSubmitted ? (
                <button
                  onClick={handleSubmitAnswer}
                  disabled={selectedOption === null}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all disabled:opacity-40 disabled:pointer-events-none shadow-md"
                >
                  Check Answer
                </button>
              ) : (
                <button
                  onClick={handleNextQuestion}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-md"
                >
                  <span>Next Question</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Hint Card */}
          {showHint && (
            <div className="p-3.5 bg-amber-950/30 border border-amber-500/30 rounded-2xl text-xs text-amber-200 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-amber-300 block mb-0.5">Hint & Formula:</span>
                <span>{currentQ.hint}</span>
              </div>
            </div>
          )}

          {/* Explanation Card */}
          {showExplanation && (
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-400">
                <HelpCircle className="w-4 h-4" />
                <span>Detailed Solution & Explanation:</span>
              </div>
              <div className="text-slate-300 leading-relaxed pl-6">
                {currentQ.explanation}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-12 text-slate-400 text-xs bg-slate-900 rounded-3xl border border-slate-800">
          No questions available in this category.
        </div>
      )}
    </div>
  );
};
