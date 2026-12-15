import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, HelpCircle, CheckCircle2, XCircle } from 'lucide-react';
import { MathBlock } from './MathBlock';

export interface ChapterContent {
  id: string;
  presetId: string;
  badge: string;
  title: string;
  summary: string;
  intuitionNote: string;
  mathDeepDiveTex: string;
  mathCaption: string;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export const CHAPTERS: ChapterContent[] = [
  {
    id: 'ch-maxcut',
    presetId: 'party-maxcut',
    badge: 'Lesson 1 · Pairs & Graphs',
    title: 'Turning Decisions & Conflicts into Energy',
    summary:
      'A QUBO (Quadratic Unconstrained Binary Optimization) model turns yes/no choices xᵢ ∈ {0, 1} into an energy score. Lower energy means a better answer. Here, two guests connected by a line are rivals—putting them at different tables (xᵢ ≠ xⱼ) cuts the edge and lowers the energy.',
    intuitionNote:
      'Notice the magic trick: xᵢ² = xᵢ for binary 0 or 1! That lets us rewrite (xᵢ − xⱼ)² = xᵢ + xⱼ − 2xᵢxⱼ using only linear diagonal terms and quadratic off-diagonal pairs.',
    mathDeepDiveTex:
      'E(x) = -\\sum_{(i,j)\\in E} w_{ij}(x_i - x_j)^2 = \\sum_{(i,j)\\in E} w_{ij}(-x_i - x_j + 2x_i x_j)',
    mathCaption:
      'Every cut edge subtracts wᵢⱼ from the energy. Same-table rivals contribute 0 reward (and stay red in the graph).',
    quiz: {
      question:
        'In the matrix Q, why is the off-diagonal entry Qᵢⱼ = +2wᵢⱼ positive for rivals?',
      options: [
        'Because if both rivals sit at Table 1 (xᵢ = xⱼ = 1), we cancel out the −wᵢⱼ − wᵢⱼ linear bonus!',
        'Because positive off-diagonal entries always make variables equal.',
        'Because QUBO matrices cannot contain negative numbers.',
      ],
      correctIndex: 0,
      explanation:
        'Exactly! Each guest gets −wᵢⱼ if assigned to Table 1. If both go to Table 1, −wᵢⱼ − wᵢⱼ + 2wᵢⱼ = 0—canceling the reward because the rivalry edge was not cut.',
    },
  },
  {
    id: 'ch-penalty',
    presetId: 'server-cardinality',
    badge: 'Lesson 2 · Constraints Without "if"',
    title: 'Encoding Hard Rules Using Penalty Weights',
    summary:
      'QUBO stands for "Unconstrained"—there are no if-statements or hard constraints built into the hardware. Instead, we add a squared penalty P(∑xᵢ − k)² that equals 0 only when the rule is obeyed, and shoots upward whenever it is broken.',
    intuitionNote:
      'Try dragging the Penalty slider P down to 1.0 in Lens 1. When P is too small, the solver "cheats" by turning on extra servers because their rewards outweigh the tiny penalty!',
    mathDeepDiveTex:
      'E(x) = \\sum_i c_i x_i + P\\!\\left(\\sum_i x_i - k\\right)^2 = \\sum_i \\bigl(c_i + P(1-2k)\\bigr)x_i + \\sum_{i<j} 2P\\, x_i x_j + P k^2',
    mathCaption:
      'Squaring the constraint spreads penalty couplings 2P across every pair of variables—turning a global rule into pairwise QUBO terms.',
    quiz: {
      question:
        'What goes wrong if you set the penalty P unnecessarily huge (e.g., P = 10,000)?',
      options: [
        'The ground state changes to an illegal answer.',
        'Valid solutions become nearly indistinguishable in energy, hurting hardware precision and QAOA/annealer search.',
        'The QUBO matrix ceases to be quadratic.',
      ],
      correctIndex: 1,
      explanation:
        'Right! Real quantum chips have finite coupling precision and energy scales. An overly massive P squashes the subtle energy differences between good and mediocre valid solutions.',
    },
  },
  {
    id: 'ch-ising',
    presetId: 'frustrated-ising',
    badge: 'Lesson 3 · Bits to Magnets',
    title: 'Why Quantum Computers Speak Ising Spins',
    summary:
      'Quantum processors do not manipulate abstract 0s and 1s directly—they evolve physical qubits that behave like tiny quantum magnets (spins sᵢ ∈ {+1, −1}). Because xᵢ = (1 − sᵢ)/2 is a simple linear change of variables, every QUBO maps 1-to-1 onto an Ising Hamiltonian.',
    intuitionNote:
      'Toggle "Showing: Ising Spins (↑ / ↓)" in Lens 1 and switch Lens 2 to Ising mode. Check the Energy Spectrum: every single state keeps the exact same energy!',
    mathDeepDiveTex:
      'x_i = \\frac{1 - s_i}{2} \\quad \\Longrightarrow \\quad H_{\\text{Ising}}(s) = E_0 + \\sum_i h_i s_i + \\sum_{i<j} J_{ij} s_i s_j',
    mathCaption:
      'Here hᵢ acts like an external magnetic field on qubit i, and Jᵢⱼ = Qᵢⱼ / 4 is the physical interaction strength between qubits i and j.',
    quiz: {
      question:
        'In a triangle of 3 spins where every bond has Jᵢⱼ > 0 (preferring opposite spins), what happens?',
      options: [
        'All 3 bonds can be satisfied simultaneously.',
        'At least 1 bond must remain unsatisfied—this is called geometric frustration.',
        'The Ising energy becomes undefined.',
      ],
      correctIndex: 1,
      explanation:
        'Spot on! If Spin 1 is ↑ and Spin 2 is ↓, Spin 3 cannot be opposite to both at once. Real optimization problems are full of such competing frustrations.',
    },
  },
  {
    id: 'ch-quantum',
    presetId: 'party-maxcut',
    badge: 'Lesson 4 · Quantum Solvers',
    title: 'Quantum Annealing vs. QAOA Interference',
    summary:
      'Once your problem is an Ising Hamiltonian H_C, two major quantum paradigms can search for its ground state: analog Quantum Annealing (tunneling through thin barriers) and gate-based QAOA (steering wave interference with angles γ and β).',
    intuitionNote:
      'In Lens 4 below, click "Snap to Best (γ, β)" on the QAOA contour map and watch the indigo probability bars in Lens 3 surge onto the optimal ground states!',
    mathDeepDiveTex:
      '|\\psi(\\gamma, \\beta)\\rangle = \\left(\\prod_{k=1}^n e^{-i\\beta X_k}\\right) e^{-i\\gamma H_C} |+\\rangle^{\\otimes n}',
    mathCaption:
      'The cost layer e^(−iγ H_C) rotates each bitstring’s quantum phase by its energy; the mixer e^(−iβ X) interferes neighboring bitstrings so low-energy answers amplify.',
    quiz: {
      question:
        'What does setting the QAOA mixer angle β = 0 (no X rotations) do to the measurement probabilities?',
      options: [
        'It guarantees 100% probability on the ground state.',
        'All bitstrings remain at uniform 1/2ⁿ probability because phase shifts alone cannot change measurement probabilities without mixing!',
        'It freezes the quantum state to |00…0⟩.',
      ],
      correctIndex: 1,
      explanation:
        'Exactly! Changing phases e^(−iγ E(z)) without a mixer leaves |amplitude|² untouched. You need the mixer U_B(β) to turn phase differences into amplitude interference.',
    },
  },
];

interface GuidedTutorialProps {
  activeChapterId: string;
  onSelectChapter: (chapter: ChapterContent) => void;
  onOpenSandbox: () => void;
  isSandbox: boolean;
}

export function GuidedTutorial({
  activeChapterId,
  onSelectChapter,
  onOpenSandbox,
  isSandbox,
}: GuidedTutorialProps) {
  const [showMath, setShowMath] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const chapter = CHAPTERS.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const userChoice = selectedAnswers[chapter.id];

  return (
    <section className="flex flex-col gap-4">
      {/* Chapter / Mode Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {CHAPTERS.map((ch, idx) => {
          const active = !isSandbox && ch.id === chapter.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelectChapter(ch)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                active
                  ? 'bg-teal-800 text-white border-teal-900 shadow-sm'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 hover:bg-stone-50'
              }`}
            >
              {idx + 1}. {ch.badge.split('·')[1]?.trim() ?? ch.title}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenSandbox}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
            isSandbox
              ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
              : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          + Custom QUBO Sandbox
        </button>
      </div>

      {/* Editorial Narrative Card */}
      {!isSandbox ? (
        <div className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Narrative & Math */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                <BookOpen className="w-3.5 h-3.5" />
                {chapter.badge}
              </div>
              <h2 className="text-2xl font-semibold text-stone-900 leading-tight">
                {chapter.title}
              </h2>
              <p className="text-[15px] text-stone-700 leading-relaxed">{chapter.summary}</p>

              <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50/70 px-3.5 py-2.5 text-xs text-stone-800 leading-relaxed">
                <strong>Try it below:</strong> {chapter.intuitionNote}
              </div>

              {/* Collapsible Math Deep Dive */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowMath((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
                >
                  {showMath ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  {showMath ? 'Hide explicit mathematics' : 'Show explicit mathematics'}
                </button>
                {showMath && (
                  <div className="mt-2.5 rounded-lg border border-stone-200 bg-stone-50 p-3.5 flex flex-col gap-2 overflow-x-auto">
                    <MathBlock tex={chapter.mathDeepDiveTex} display className="text-sm text-stone-900" />
                    <p className="text-xs text-stone-600">{chapter.mathCaption}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Check Your Intuition Mini-Quiz */}
            <div className="lg:col-span-5 rounded-lg border border-stone-200 bg-stone-50/70 p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                <HelpCircle className="w-4 h-4 text-teal-700" />
                Check Your Intuition
              </div>
              <p className="text-xs font-medium text-stone-800 leading-relaxed">
                {chapter.quiz.question}
              </p>
              <div className="flex flex-col gap-1.5">
                {chapter.quiz.options.map((opt, idx) => {
                  const chosen = userChoice === idx;
                  const isCorrect = idx === chapter.quiz.correctIndex;
                  let style = 'bg-white border-stone-200 hover:border-stone-300 text-stone-700';
                  if (userChoice !== undefined) {
                    if (isCorrect) {
                      style = 'bg-teal-50 border-teal-500 text-teal-950 font-medium';
                    } else if (chosen) {
                      style = 'bg-rose-50 border-rose-400 text-rose-950';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setSelectedAnswers((prev) => ({ ...prev, [chapter.id]: idx }))
                      }
                      className={`text-left text-xs px-3 py-2 rounded-md border transition-colors flex items-start gap-2 ${style}`}
                    >
                      {userChoice !== undefined && isCorrect && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                      )}
                      {userChoice !== undefined && chosen && !isCorrect && (
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
              {userChoice !== undefined && (
                <p className="text-[11px] text-stone-600 leading-relaxed pt-1 border-t border-stone-200">
                  {chapter.quiz.explanation}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-800">
            Custom QUBO Sandbox
          </div>
          <h2 className="text-xl font-semibold text-stone-900">
            Design Your Own Binary Optimization Problem
          </h2>
          <p className="text-sm text-stone-700">
            Add or remove up to 6 binary variables, edit linear biases <MathBlock tex="Q_{ii}" />, and link pairs with quadratic weights <MathBlock tex="Q_{ij}" />. All four lenses—matrix, Ising conversion, full energy spectrum, and live QAOA quantum simulation—update instantaneously.
          </p>
        </div>
      )}
    </section>
  );
}
